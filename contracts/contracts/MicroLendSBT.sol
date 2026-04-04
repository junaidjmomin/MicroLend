// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Strings.sol";
import "@openzeppelin/contracts/utils/Base64.sol";

interface IMicroLendCore {
    struct BorrowerProfile {
        bool isVerified;
        uint8 creditTier;
        uint256 completedLoans;
        uint256 defaults;
        uint256 maxLoanCap;
        uint256 stakePercent;
        uint256 registeredAt;
        uint256 consecutiveOnTimePayments;
    }
    function getBorrowerProfile(address borrower) external view returns (BorrowerProfile memory);
    function getStreakLevel(address borrower) external view returns (uint8);
}

contract MicroLendSBT is ERC721, Ownable {
    using Strings for uint256;

    // ── State ────────────────────────────────────

    address public microLendCore;
    uint256 private _nextTokenId;

    struct CreditMetadata {
        uint8 creditTier;
        uint256 completedLoans;
        uint256 defaults;
        uint8 streakLevel;
        uint256 consecutiveOnTimePayments;
        uint256 mintedAt;
        uint256 lastUpdatedAt;
    }

    mapping(uint256 => CreditMetadata) public tokenMetadata;
    mapping(address => uint256) public borrowerTokenId;
    mapping(address => bool) public hasSBT;

    // ── Events ───────────────────────────────────

    event SBTMinted(address indexed borrower, uint256 indexed tokenId);
    event SBTUpdated(address indexed borrower, uint256 indexed tokenId);

    // ── Constructor ──────────────────────────────

    constructor(address _microLendCore) ERC721("MicroLend Credit Score", "MLCS") Ownable(msg.sender) {
        microLendCore = _microLendCore;
        _nextTokenId = 1;
    }

    // ── Soulbound: block all transfers ───────────

    function _update(address to, uint256 tokenId, address auth) internal override returns (address) {
        address from = _ownerOf(tokenId);
        // Allow minting (from == address(0)), block all transfers and burns
        require(from == address(0), "SBT: non-transferable");
        return super._update(to, tokenId, auth);
    }

    // ── Mint or Update ───────────────────────────

    function mintOrUpdate(address borrower) external {
        require(
            msg.sender == owner() || msg.sender == microLendCore,
            "Only owner or core contract"
        );

        IMicroLendCore core = IMicroLendCore(microLendCore);
        IMicroLendCore.BorrowerProfile memory profile = core.getBorrowerProfile(borrower);
        uint8 streakLevel = core.getStreakLevel(borrower);

        if (hasSBT[borrower]) {
            // Update existing token
            uint256 tokenId = borrowerTokenId[borrower];
            tokenMetadata[tokenId] = CreditMetadata({
                creditTier: profile.creditTier,
                completedLoans: profile.completedLoans,
                defaults: profile.defaults,
                streakLevel: streakLevel,
                consecutiveOnTimePayments: profile.consecutiveOnTimePayments,
                mintedAt: tokenMetadata[tokenId].mintedAt,
                lastUpdatedAt: block.timestamp
            });
            emit SBTUpdated(borrower, tokenId);
        } else {
            // Mint new token
            uint256 tokenId = _nextTokenId;
            _nextTokenId++;

            _safeMint(borrower, tokenId);

            tokenMetadata[tokenId] = CreditMetadata({
                creditTier: profile.creditTier,
                completedLoans: profile.completedLoans,
                defaults: profile.defaults,
                streakLevel: streakLevel,
                consecutiveOnTimePayments: profile.consecutiveOnTimePayments,
                mintedAt: block.timestamp,
                lastUpdatedAt: block.timestamp
            });

            borrowerTokenId[borrower] = tokenId;
            hasSBT[borrower] = true;

            emit SBTMinted(borrower, tokenId);
        }
    }

    // ── On-Chain SVG Token URI ────────────────────

    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        _requireOwned(tokenId);

        CreditMetadata memory meta = tokenMetadata[tokenId];
        address borrower = ownerOf(tokenId);

        string memory tierName = _tierName(meta.creditTier);
        string memory tierColor = _tierColor(meta.creditTier);
        string memory streakName = _streakName(meta.streakLevel);

        string memory svg = string(abi.encodePacked(
            '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500" viewBox="0 0 400 500">',
            '<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">',
            '<stop offset="0%" stop-color="#1A2340"/><stop offset="100%" stop-color="#0D1520"/></linearGradient></defs>',
            '<rect width="400" height="500" rx="20" fill="url(#bg)"/>',
            '<rect x="8" y="8" width="384" height="484" rx="16" fill="none" stroke="', tierColor, '" stroke-width="3" opacity="0.6"/>',
            // Header
            '<text x="200" y="50" text-anchor="middle" fill="#00AECC" font-family="monospace" font-weight="bold" font-size="14">MICROLEND</text>',
            '<text x="200" y="75" text-anchor="middle" fill="white" font-family="monospace" font-weight="bold" font-size="22">CREDIT SCORE</text>',
            // Tier circle
            '<circle cx="200" cy="150" r="55" fill="none" stroke="', tierColor, '" stroke-width="4"/>',
            '<text x="200" y="145" text-anchor="middle" fill="', tierColor, '" font-family="monospace" font-weight="bold" font-size="40">', Strings.toString(meta.creditTier), '</text>',
            '<text x="200" y="170" text-anchor="middle" fill="white" font-family="monospace" font-size="12">', tierName, '</text>'
        ));

        svg = string(abi.encodePacked(
            svg,
            // Stats row
            '<rect x="30" y="220" width="100" height="70" rx="10" fill="#1E2A45"/>',
            '<text x="80" y="248" text-anchor="middle" fill="#7AC943" font-family="monospace" font-weight="bold" font-size="24">', Strings.toString(meta.completedLoans), '</text>',
            '<text x="80" y="275" text-anchor="middle" fill="#5a6178" font-family="monospace" font-size="10">COMPLETED</text>',

            '<rect x="150" y="220" width="100" height="70" rx="10" fill="#1E2A45"/>',
            '<text x="200" y="248" text-anchor="middle" fill="', meta.defaults == 0 ? '#7AC943' : '#F0714A', '" font-family="monospace" font-weight="bold" font-size="24">', Strings.toString(meta.defaults), '</text>',
            '<text x="200" y="275" text-anchor="middle" fill="#5a6178" font-family="monospace" font-size="10">DEFAULTS</text>',

            '<rect x="270" y="220" width="100" height="70" rx="10" fill="#1E2A45"/>',
            '<text x="320" y="248" text-anchor="middle" fill="#00AECC" font-family="monospace" font-weight="bold" font-size="24">', Strings.toString(meta.consecutiveOnTimePayments), '</text>',
            '<text x="320" y="275" text-anchor="middle" fill="#5a6178" font-family="monospace" font-size="10">STREAK</text>'
        ));

        svg = string(abi.encodePacked(
            svg,
            // Streak level badge
            '<rect x="100" y="310" width="200" height="35" rx="17" fill="', tierColor, '" opacity="0.2"/>',
            '<text x="200" y="333" text-anchor="middle" fill="', tierColor, '" font-family="monospace" font-weight="bold" font-size="13">', streakName, '</text>',
            // Zero defaults badge
            meta.defaults == 0
                ? '<rect x="120" y="360" width="160" height="30" rx="15" fill="#7AC943" opacity="0.2"/><text x="200" y="381" text-anchor="middle" fill="#7AC943" font-family="monospace" font-weight="bold" font-size="11">ZERO DEFAULTS</text>'
                : '',
            // Wallet
            '<text x="200" y="430" text-anchor="middle" fill="#5a6178" font-family="monospace" font-size="10">', _truncateAddress(borrower), '</text>',
            // Soulbound label
            '<rect x="130" y="450" width="140" height="25" rx="12" fill="#F0714A" opacity="0.3"/>',
            '<text x="200" y="468" text-anchor="middle" fill="#F0714A" font-family="monospace" font-weight="bold" font-size="10">SOULBOUND TOKEN</text>',
            '</svg>'
        ));

        string memory json = string(abi.encodePacked(
            '{"name":"MicroLend Credit Score #', Strings.toString(tokenId),
            '","description":"Soulbound credit score NFT for MicroLend. Non-transferable proof of creditworthiness.",',
            '"image":"data:image/svg+xml;base64,', Base64.encode(bytes(svg)), '",',
            '"attributes":[',
                '{"trait_type":"Credit Tier","value":', Strings.toString(meta.creditTier), '},',
                '{"trait_type":"Completed Loans","value":', Strings.toString(meta.completedLoans), '},',
                '{"trait_type":"Defaults","value":', Strings.toString(meta.defaults), '},',
                '{"trait_type":"Streak Level","value":', Strings.toString(meta.streakLevel), '},',
                '{"trait_type":"Streak","value":', Strings.toString(meta.consecutiveOnTimePayments), '}',
            ']}'
        ));

        return string(abi.encodePacked("data:application/json;base64,", Base64.encode(bytes(json))));
    }

    // ── Internal helpers ─────────────────────────

    function _tierName(uint8 tier) internal pure returns (string memory) {
        if (tier == 0) return "NEW BORROWER";
        if (tier == 1) return "VERIFIED";
        if (tier == 2) return "TRUSTED";
        if (tier == 3) return "ESTABLISHED";
        return "UNKNOWN";
    }

    function _tierColor(uint8 tier) internal pure returns (string memory) {
        if (tier == 0) return "#9CA3AF";
        if (tier == 1) return "#00AECC";
        if (tier == 2) return "#F5C518";
        if (tier == 3) return "#7AC943";
        return "#9CA3AF";
    }

    function _streakName(uint8 level) internal pure returns (string memory) {
        if (level == 0) return "NO STREAK";
        if (level == 1) return "CONSISTENT";
        if (level == 2) return "RELIABLE";
        if (level == 3) return "DEPENDABLE";
        if (level == 4) return "EXEMPLARY";
        return "NO STREAK";
    }

    function _truncateAddress(address addr) internal pure returns (string memory) {
        bytes memory addrBytes = bytes(Strings.toHexString(uint160(addr), 20));
        bytes memory result = new bytes(13); // 0x1234...5678
        for (uint i = 0; i < 6; i++) result[i] = addrBytes[i];
        result[6] = '.';
        result[7] = '.';
        result[8] = '.';
        for (uint i = 0; i < 4; i++) result[9 + i] = addrBytes[addrBytes.length - 4 + i];
        return string(result);
    }
}
