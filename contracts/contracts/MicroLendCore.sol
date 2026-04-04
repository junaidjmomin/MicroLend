// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

interface IMicroLendSBT {
    function mintOrUpdate(address borrower) external;
}

contract MicroLendCore is Ownable, ReentrancyGuard {
    // ──────────────────────────────────────────────
    // Structs
    // ──────────────────────────────────────────────

    struct BorrowerProfile {
        bool isVerified;
        uint8 creditTier; // 0-3
        uint256 completedLoans;
        uint256 defaults;
        uint256 maxLoanCap; // in wei
        uint256 stakePercent; // e.g. 10 means 10%
        uint256 registeredAt;
        uint256 consecutiveOnTimePayments;
    }

    struct LoanRequest {
        address borrower;
        uint256 amount;
        uint256 tenureMonths;
        uint256 interestRateBps;
        string purpose;
        uint256 stakeAmount;
        bool isActive;
        uint256 createdAt;
    }

    struct ActiveLoan {
        address borrower;
        address lender;
        uint256 principal;
        uint256 remainingPrincipal;
        uint256 interestRateBps;
        uint256 tenureMonths;
        uint256 monthlyEMI;
        uint256 totalRepaid;
        uint256 nextDueDate;
        uint256 startDate;
        bool isActive;
        bool isDefaulted;
        uint256 installmentsPaid;
        uint256 installmentsMissed;
        uint256 stakeAmount;
    }

    // ──────────────────────────────────────────────
    // State
    // ──────────────────────────────────────────────

    mapping(address => BorrowerProfile) public borrowerProfiles;

    mapping(uint256 => LoanRequest) public loanRequests;
    uint256 public requestCount;

    mapping(uint256 => ActiveLoan) public activeLoans;
    uint256 public loanCount;

    address public sbtContract;

    // ──────────────────────────────────────────────
    // Events
    // ──────────────────────────────────────────────

    event BorrowerRegistered(address indexed wallet, bytes32 identityHash);
    event LoanRequested(uint256 indexed requestId, address indexed borrower, uint256 amount, uint256 tenureMonths);
    event LoanFunded(uint256 indexed loanId, uint256 indexed requestId, address indexed lender, address borrower, uint256 principal);
    event EMIRepaid(uint256 indexed loanId, address indexed borrower, uint256 amount, uint256 installmentsPaid);
    event LumpSumRepaid(uint256 indexed loanId, address indexed borrower, uint256 amount, uint256 newRemainingPrincipal);
    event LoanCompleted(uint256 indexed loanId, address indexed borrower, address indexed lender);
    event DefaultMarked(uint256 indexed loanId, address indexed borrower, uint256 installmentsMissed);
    event StakeSlashed(uint256 indexed loanId, address indexed borrower, uint256 slashedAmount);
    event TierUpdated(address indexed borrower, uint8 oldTier, uint8 newTier);
    event StreakUpdated(address indexed borrower, uint256 newStreak, uint8 streakLevel);

    // ──────────────────────────────────────────────
    // Constructor
    // ──────────────────────────────────────────────

    constructor() Ownable(msg.sender) {}

    // ──────────────────────────────────────────────
    // SBT Configuration
    // ──────────────────────────────────────────────

    function setSBTContract(address _sbt) external onlyOwner {
        sbtContract = _sbt;
    }

    // ──────────────────────────────────────────────
    // Borrower Registry
    // ──────────────────────────────────────────────

    function registerBorrower(address wallet, bytes32 identityHash) external onlyOwner {
        require(!borrowerProfiles[wallet].isVerified, "Already registered");

        borrowerProfiles[wallet] = BorrowerProfile({
            isVerified: true,
            creditTier: 0,
            completedLoans: 0,
            defaults: 0,
            maxLoanCap: 0,
            stakePercent: 0,
            registeredAt: block.timestamp,
            consecutiveOnTimePayments: 0
        });

        emit BorrowerRegistered(wallet, identityHash);
    }

    function setBorrowerProfile(
        address wallet,
        uint256 maxLoanCap,
        uint256 stakePercent
    ) external onlyOwner {
        require(borrowerProfiles[wallet].isVerified, "Not registered");
        require(stakePercent <= 100, "Stake percent exceeds 100");

        borrowerProfiles[wallet].maxLoanCap = maxLoanCap;
        borrowerProfiles[wallet].stakePercent = stakePercent;
    }

    function getBorrowerProfile(address borrower) external view returns (BorrowerProfile memory) {
        return borrowerProfiles[borrower];
    }

    function getCreditTier(address borrower) external view returns (uint8) {
        return borrowerProfiles[borrower].creditTier;
    }

    function getConsecutiveOnTimePayments(address borrower) external view returns (uint256) {
        return borrowerProfiles[borrower].consecutiveOnTimePayments;
    }

    /// @notice Returns streak level 0-4: Tier 0 (0-2), Tier 1 (3-5), Tier 2 (6-11), Tier 3 (12-23), Tier 4 (24+)
    function getStreakLevel(address borrower) external view returns (uint8) {
        return _streakToLevel(borrowerProfiles[borrower].consecutiveOnTimePayments);
    }

    // ──────────────────────────────────────────────
    // Loan Requests
    // ──────────────────────────────────────────────

    function createLoanRequest(
        uint256 amount,
        uint256 tenureMonths,
        uint256 interestRateBps,
        string calldata purpose
    ) external payable {
        BorrowerProfile storage profile = borrowerProfiles[msg.sender];

        require(profile.isVerified, "Borrower not verified");
        require(amount > 0, "Amount must be > 0");
        require(tenureMonths > 0, "Tenure must be > 0");
        require(interestRateBps <= 2000, "Interest rate exceeds 20%");
        require(amount <= profile.maxLoanCap, "Amount exceeds loan cap");

        uint256 requiredStake = (amount * profile.stakePercent) / 100;
        require(msg.value == requiredStake, "Incorrect stake amount");

        uint256 requestId = requestCount;
        requestCount++;

        loanRequests[requestId] = LoanRequest({
            borrower: msg.sender,
            amount: amount,
            tenureMonths: tenureMonths,
            interestRateBps: interestRateBps,
            purpose: purpose,
            stakeAmount: msg.value,
            isActive: true,
            createdAt: block.timestamp
        });

        emit LoanRequested(requestId, msg.sender, amount, tenureMonths);
    }

    // ──────────────────────────────────────────────
    // Loan Funding
    // ──────────────────────────────────────────────

    function fundLoan(uint256 requestId) external payable nonReentrant {
        LoanRequest storage request = loanRequests[requestId];

        require(request.isActive, "Request not active");
        require(msg.value == request.amount, "Must send exact loan amount");
        require(msg.sender != request.borrower, "Cannot fund own loan");

        request.isActive = false;

        uint256 loanId = loanCount;
        loanCount++;

        uint256 emi = _calculateEMI(
            request.amount,
            request.amount,
            request.interestRateBps,
            request.tenureMonths
        );

        activeLoans[loanId] = ActiveLoan({
            borrower: request.borrower,
            lender: msg.sender,
            principal: request.amount,
            remainingPrincipal: request.amount,
            interestRateBps: request.interestRateBps,
            tenureMonths: request.tenureMonths,
            monthlyEMI: emi,
            totalRepaid: 0,
            nextDueDate: block.timestamp + 30 days,
            startDate: block.timestamp,
            isActive: true,
            isDefaulted: false,
            installmentsPaid: 0,
            installmentsMissed: 0,
            stakeAmount: request.stakeAmount
        });

        // Transfer loan amount to borrower
        (bool sent, ) = payable(request.borrower).call{value: msg.value}("");
        require(sent, "Transfer to borrower failed");

        emit LoanFunded(loanId, requestId, msg.sender, request.borrower, request.amount);
    }

    // ──────────────────────────────────────────────
    // Repayment
    // ──────────────────────────────────────────────

    function repayEMI(uint256 loanId) external payable nonReentrant {
        ActiveLoan storage loan = activeLoans[loanId];

        require(loan.isActive, "Loan not active");
        require(!loan.isDefaulted, "Loan is defaulted");
        require(msg.sender == loan.borrower, "Only borrower can repay");

        // Recalculate current EMI based on remaining principal and remaining months
        uint256 remainingMonths = loan.tenureMonths - loan.installmentsPaid;
        require(remainingMonths > 0, "No installments remaining");

        uint256 currentEMI = _calculateEMI(
            loan.principal,
            loan.remainingPrincipal,
            loan.interestRateBps,
            remainingMonths
        );
        require(msg.value == currentEMI, "Incorrect EMI amount");

        // Calculate interest and principal portions
        uint256 monthlyInterest = (loan.remainingPrincipal * loan.interestRateBps) / 10000 / 12;
        uint256 principalPortion = currentEMI - monthlyInterest;

        if (principalPortion > loan.remainingPrincipal) {
            principalPortion = loan.remainingPrincipal;
        }

        loan.remainingPrincipal -= principalPortion;
        loan.totalRepaid += msg.value;
        loan.installmentsPaid++;

        // ── Streak tracking ──
        BorrowerProfile storage profile = borrowerProfiles[msg.sender];
        if (block.timestamp <= loan.nextDueDate) {
            // On-time payment: increment streak
            profile.consecutiveOnTimePayments++;
        } else {
            // Late payment: reset streak
            profile.consecutiveOnTimePayments = 0;
        }
        uint8 newStreakLevel = _streakToLevel(profile.consecutiveOnTimePayments);
        emit StreakUpdated(msg.sender, profile.consecutiveOnTimePayments, newStreakLevel);

        loan.nextDueDate = block.timestamp + 30 days;

        // Update stored EMI for reference
        if (loan.installmentsPaid < loan.tenureMonths && loan.remainingPrincipal > 0) {
            uint256 newRemainingMonths = loan.tenureMonths - loan.installmentsPaid;
            loan.monthlyEMI = _calculateEMI(
                loan.principal,
                loan.remainingPrincipal,
                loan.interestRateBps,
                newRemainingMonths
            );
        }

        // Transfer to lender
        (bool sent, ) = payable(loan.lender).call{value: msg.value}("");
        require(sent, "Transfer to lender failed");

        emit EMIRepaid(loanId, msg.sender, msg.value, loan.installmentsPaid);

        // Check if loan is fully repaid
        if (loan.remainingPrincipal == 0 || loan.installmentsPaid >= loan.tenureMonths) {
            _completeLoan(loanId);
        }
    }

    function repayLumpSum(uint256 loanId) external payable nonReentrant {
        ActiveLoan storage loan = activeLoans[loanId];

        require(loan.isActive, "Loan not active");
        require(!loan.isDefaulted, "Loan is defaulted");
        require(msg.sender == loan.borrower, "Only borrower can repay");
        require(msg.value > 0, "Must send some value");

        uint256 payment = msg.value;

        // Apply payment: first cover interest, rest goes to principal
        uint256 monthlyInterest = (loan.remainingPrincipal * loan.interestRateBps) / 10000 / 12;

        uint256 principalPayment;
        if (payment > monthlyInterest) {
            principalPayment = payment - monthlyInterest;
        }

        if (principalPayment > loan.remainingPrincipal) {
            principalPayment = loan.remainingPrincipal;
        }

        loan.remainingPrincipal -= principalPayment;
        loan.totalRepaid += payment;

        // Recalculate EMI based on new remaining principal
        uint256 remainingMonths = loan.tenureMonths - loan.installmentsPaid;
        if (remainingMonths > 0 && loan.remainingPrincipal > 0) {
            loan.monthlyEMI = _calculateEMI(
                loan.principal,
                loan.remainingPrincipal,
                loan.interestRateBps,
                remainingMonths
            );
        }

        // Transfer to lender
        (bool sent, ) = payable(loan.lender).call{value: payment}("");
        require(sent, "Transfer to lender failed");

        emit LumpSumRepaid(loanId, msg.sender, payment, loan.remainingPrincipal);

        // Check if loan is fully repaid
        if (loan.remainingPrincipal == 0) {
            _completeLoan(loanId);
        }
    }

    // ──────────────────────────────────────────────
    // Default
    // ──────────────────────────────────────────────

    function markDefault(uint256 loanId) external nonReentrant {
        ActiveLoan storage loan = activeLoans[loanId];

        require(loan.isActive, "Loan not active");
        require(!loan.isDefaulted, "Already defaulted");
        require(msg.sender == loan.lender, "Only lender can mark default");
        require(block.timestamp > loan.nextDueDate, "Not past due date");

        loan.installmentsMissed++;

        // Slash stake proportional to missed installments
        uint256 slashAmount = (loan.stakeAmount * loan.installmentsMissed) / loan.tenureMonths;

        // Cap slash at remaining stake
        if (slashAmount > loan.stakeAmount) {
            slashAmount = loan.stakeAmount;
        }

        emit DefaultMarked(loanId, loan.borrower, loan.installmentsMissed);

        if (slashAmount > 0) {
            loan.stakeAmount -= slashAmount;

            (bool sent, ) = payable(loan.lender).call{value: slashAmount}("");
            require(sent, "Slash transfer failed");

            emit StakeSlashed(loanId, loan.borrower, slashAmount);
        }

        // If all installments missed, fully default
        if (loan.installmentsMissed >= loan.tenureMonths) {
            loan.isDefaulted = true;
            loan.isActive = false;

            BorrowerProfile storage profile = borrowerProfiles[loan.borrower];
            profile.defaults++;
            // Reset streak on default
            profile.consecutiveOnTimePayments = 0;

            uint8 oldTier = profile.creditTier;
            if (profile.creditTier > 1) {
                profile.creditTier--;
            }

            emit TierUpdated(loan.borrower, oldTier, profile.creditTier);

            // Return any remaining stake to borrower
            if (loan.stakeAmount > 0) {
                uint256 remaining = loan.stakeAmount;
                loan.stakeAmount = 0;
                (bool sent2, ) = payable(loan.borrower).call{value: remaining}("");
                require(sent2, "Remaining stake return failed");
            }
        } else {
            // Advance due date for next installment check
            loan.nextDueDate = loan.nextDueDate + 30 days;
        }
    }

    // ──────────────────────────────────────────────
    // Internal helpers
    // ──────────────────────────────────────────────

    function _completeLoan(uint256 loanId) internal {
        ActiveLoan storage loan = activeLoans[loanId];
        loan.isActive = false;

        BorrowerProfile storage profile = borrowerProfiles[loan.borrower];
        profile.completedLoans++;

        // Release stake back to borrower
        if (loan.stakeAmount > 0) {
            uint256 stake = loan.stakeAmount;
            loan.stakeAmount = 0;
            (bool sent, ) = payable(loan.borrower).call{value: stake}("");
            require(sent, "Stake return failed");
        }

        // Upgrade tier if threshold met
        uint8 oldTier = profile.creditTier;
        uint8 newTier = oldTier;

        if (profile.completedLoans >= 5 && oldTier < 3) {
            newTier = 3;
        } else if (profile.completedLoans >= 3 && oldTier < 2) {
            newTier = 2;
        } else if (profile.completedLoans >= 1 && oldTier < 1) {
            newTier = 1;
        }

        if (newTier != oldTier) {
            profile.creditTier = newTier;
            emit TierUpdated(loan.borrower, oldTier, newTier);
        }

        emit LoanCompleted(loanId, loan.borrower, loan.lender);

        // Mint or update SBT if contract is set
        if (sbtContract != address(0)) {
            try IMicroLendSBT(sbtContract).mintOrUpdate(loan.borrower) {} catch {}
        }
    }

    function _streakToLevel(uint256 streak) internal pure returns (uint8) {
        if (streak >= 24) return 4;
        if (streak >= 12) return 3;
        if (streak >= 6) return 2;
        if (streak >= 3) return 1;
        return 0;
    }

    /// @dev EMI = (remainingPrincipal / remainingMonths) + (remainingPrincipal * rateBps / 10000 / 12)
    function _calculateEMI(
        uint256 /* originalPrincipal */,
        uint256 remainingPrincipal,
        uint256 interestRateBps,
        uint256 remainingMonths
    ) internal pure returns (uint256) {
        require(remainingMonths > 0, "No months remaining");
        uint256 principalPortion = remainingPrincipal / remainingMonths;
        uint256 interestPortion = (remainingPrincipal * interestRateBps) / 10000 / 12;
        return principalPortion + interestPortion;
    }
}
