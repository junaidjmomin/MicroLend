# Request Flows

## Statement Assessment

```mermaid
sequenceDiagram
    actor Borrower
    participant UI as Browser UI
    participant Identity as Anon Aadhaar SDK
    participant API as Express API
    participant Local as CSV parser / fallback
    participant Groq as Optional Groq API
    participant DB as SQLite + upload directory
    participant Chain as Owner signer / MicroLendCore

    Borrower->>UI: Connect wallet, start onboarding
    UI->>Identity: Generate browser-side proof (or test bypass)
    Note over UI,API: API does not independently validate proof or wallet ownership
    Borrower->>UI: Select CSV and requested amount
    UI->>API: POST /api/statement/upload (CSV + wallet)
    Note over UI,API: Current UI omits requested amount; API defaults to INR 10,000
    API->>DB: Retain uploaded CSV
    API->>Local: Compute statement metrics
    alt GROQ_API_KEY configured
        API->>Groq: Metrics + requested amount
        Groq-->>API: JSON assessment
        Note over API,Local: Provider errors use fallback; model JSON is not schema-validated
    else No key
        API->>Local: Rule-based assessment (no network)
        Local-->>API: Risk band, cap, stake and explanation
    end
    API->>DB: Store analysis and borrower flags
    API-->>UI: Metrics + assessment
    opt ENABLE_CHAIN_WRITES=true
        Note over API,Chain: Background task; HTTP success does not imply chain confirmation
        API->>Chain: registerBorrower if needed, then setBorrowerProfile
        Chain-->>API: Transaction receipts
        API->>DB: Store wei cap on success
    end
    UI->>API: POST /api/borrower/register on user confirmation
```

## Lending And Repayment

```mermaid
sequenceDiagram
    actor Borrower
    actor Lender
    participant UI as Browser / wallet
    participant Core as MicroLendCore
    participant SBT as MicroLendSBT

    Note over Borrower,Core: Requires owner-set verification, cap and stake percentage
    Borrower->>UI: Request amount, term, rate and purpose
    UI->>Core: createLoanRequest + exact stake (wallet signature)
    Core-->>UI: LoanRequested event / receipt
    Lender->>UI: Browse requests read from contracts
    UI->>Core: fundLoan + exact principal (wallet signature)
    Core->>Borrower: Transfer principal
    Core-->>UI: LoanFunded event / receipt
    Borrower->>UI: Choose EMI or lump-sum payment
    UI->>Core: repayEMI or repayLumpSum + ETH (wallet signature)
    Core->>Lender: Transfer repayment
    alt Loan completed
        Core->>Borrower: Return remaining stake
        Core->>Core: Increment completion / tier counters
        Core->>SBT: Attempt mintOrUpdate
        Note over Core,SBT: SBT failure is caught; loan completion can still succeed
    else Past due and lender calls markDefault
        Lender->>Core: markDefault (wallet signature)
        Core->>Lender: Slash stake according to contract rules
    end
```

These are code paths, not evidence of executed transactions. Portfolio verification must use the in-process Hardhat tests only. The frontend does not provide a complete SQLite synchronization flow for these wallet transactions.
