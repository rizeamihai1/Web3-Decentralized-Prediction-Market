# 🏆 Decentralized Prediction Market (Polymarket Clone)

A high-performance decentralized prediction market platform built on **Ethereum**, allowing users to trade on the outcomes of real-world events using market-driven odds.

## 📸 Interface Preview

### 1. Market Explorer & Betting Engine

![Market View](./1.png)
_The main dashboard featuring category filters (Politics, Crypto, Sports) and the betting interface. Users can place bets using pre-defined multipliers or custom amounts._

### 2. Live Activity & Market Dynamics

![Live Activity](./2.png)
_Real-time updates using the **Observer Pattern**. As soon as a bet is placed (see "Recent Activity" feed), the market liquidity and odds bar update instantly without page refreshes._

### 3. Oracle Management System

![Oracle Panel](./oracle.png)
_A robust governance panel where trusted addresses (Oracles) are authorized to resolve events. This ensures the integrity of the platform by linking blockchain outcomes to real-world data._

---

## 🎯 Project Overview

This project implements a complete prediction market system with:

-   **Smart Contracts**: Solidity-based contracts for betting, token management, and mathematical calculations.
-   **Testing Suite**: Comprehensive suite with 71 test cases covering 100% of features.
-   **Deployment Scripts**: Automated deployment to Ethereum networks (Local/Testnet).
-   **Security**: Implementation of ReentrancyGuard, Ownable patterns, and secure fund handling.

---

## 🛠 Tech Stack

| Layer               | Technologies                            |
| :------------------ | :-------------------------------------- |
| **Smart Contracts** | Solidity 0.8.20, Hardhat, OpenZeppelin  |
| **Frontend**        | React.js, Ethers.js, Tailwind CSS       |
| **Tools**           | MetaMask, Hardhat Network, Gas Reporter |

---

## 📊 Smart Contract Logic (`BettingMath.sol`)

The platform uses a sophisticated share-calculation formula to ensure market-driven pricing:

$$shares = \frac{betAmount \times (totalPool + betAmount)}{outcomePool + betAmount}$$

**Key Benefits**:

-   Betting on less popular outcomes yields more shares (better odds).
-   Market-driven pricing mechanism via pure, gas-efficient functions.

---

## 📁 Project Structure

````text
Proiect/
├── contracts/
│   ├── PredictionMarket.sol       # Main prediction market logic
│   ├── BettingToken.sol            # ERC20 token (PMT)
│   └── BettingMath.sol             # Mathematical library for odds
├── scripts/
│   └── deploy.js                   # Deployment script
├── test/                           # 71 comprehensive tests
├── hardhat.config.js               # Hardhat configuration
└── frontend/                       # React Web3 Application

## 🚀 Quick Start

### Prerequisites

-   Node.js (v14+ recommended)
-   npm or yarn

### Installation

1. Clone the repository:

```bash
cd Proiect
````

2. Install dependencies:

```bash
npm install
```

### Compile Contracts

```bash
npx hardhat compile
```

### Run Tests

```bash
# Run all tests
npx hardhat test

# Run tests with gas reporting
REPORT_GAS=true npx hardhat test

# Run specific test file
npx hardhat test test/PredictionMarket.test.js
```

**Expected Output**: 71 passing tests in ~4 seconds

### Deploy Contracts

#### Deploy to Hardhat Local Network

```bash
# Start local Hardhat node (in one terminal)
npx hardhat node

# Deploy contracts (in another terminal)
npx hardhat run scripts/deploy.js --network localhost
```

#### Deploy to Hardhat Default Network (In-Memory)

```bash
npx hardhat run scripts/deploy.js
```

Deployment creates a `deployment-info.json` file with contract addresses and details.

### Deploy Frontend

Navigate to the frontend folder, install dependencies, and start the app:

```bash
cd frontend
npm install
npm start
```

The application will open at `http://localhost:3000`.

## 📜 Smart Contracts

### 1. PredictionMarket.sol

The main contract managing betting events and user interactions.

**Key Functions**:

-   `createBettingEvent()`: Create new prediction events
-   `addLiquidity()`: Add funds to the pool
-   `placeBet()`: Place YES/NO bets
-   `resolveBettingEvent()`: Oracle resolves the outcome
-   `claimWinnings()`: Winners claim their payouts
-   `getBetDetails()`: View user's bet positions

**Features**:

-   Dynamic odds based on pool sizes
-   Oracle-based outcome resolution
-   Reentrancy protection
-   ETH receiving capability

### 2. BettingToken.sol

ERC20 token used as the platform currency.

**Features**:

-   Token Name: "Polymarket Clone Token"
-   Symbol: PMT
-   Initial Supply: 1,000,000 PMT
-   Faucet function for testing (`mint()`)

### 3. BettingMath.sol

Pure function library for odds calculation.

**Formula**:

```solidity
shares = (betAmount × (totalPool + betAmount)) / (outcomePool + betAmount)
```

**Benefits**:

-   Betting on less popular outcome → More shares → Better odds
-   Market-driven pricing mechanism
-   Pure functions (gas-efficient)

## 🧪 Testing

### Test Coverage

| Contract         | Tests  | Coverage                 |
| ---------------- | ------ | ------------------------ |
| PredictionMarket | 46     | All core functionality   |
| BettingToken     | 19     | ERC20 standard + minting |
| BettingMath      | 6      | Mathematical properties  |
| **Total**        | **71** | **100% of features**     |

### Test Categories

**PredictionMarket Tests**:

-   Deployment & Initialization
-   Event Creation & Management
-   Liquidity Management
-   Betting Mechanics
-   Event Resolution
-   Winnings Claims
-   ETH Handling
-   View Functions
-   Integration Tests

**BettingToken Tests**:

-   ERC20 standard compliance
-   Minting functionality
-   Transfer mechanics
-   Approval system

**BettingMath Tests**:

-   Pure function behavior
-   Edge cases (empty pools, large amounts)
-   Mathematical properties
-   Deterministic behavior

### Run Tests

```bash
# All tests
npx hardhat test

# With gas reporting
REPORT_GAS=true npx hardhat test

# Verbose output
npx hardhat test --verbose

# Single file
npx hardhat test test/BettingToken.test.js
```

## 🔧 Configuration

### Hardhat Config (`hardhat.config.js`)

-   **Solidity**: 0.8.20 with optimizer enabled
-   **Networks**:
    -   Hardhat (default)
    -   Localhost (http://127.0.0.1:8545)
    -   Sepolia (commented out - add your keys)
-   **Gas Reporter**: Enabled, outputs to `gas-report.txt`

### Modify for Testnet Deployment

Edit `hardhat.config.js` and uncomment the Sepolia section:

```javascript
sepolia: {
  url: `https://sepolia.infura.io/v3/YOUR_INFURA_KEY`,
  accounts: ["YOUR_PRIVATE_KEY"]
}
```

Then deploy:

```bash
npx hardhat run scripts/deploy.js --network sepolia
```

## 💡 Usage Example

### 1. Setup

```javascript
// Deploy contracts
const BettingToken = await ethers.getContractFactory("BettingToken");
const token = await BettingToken.deploy();

const PredictionMarket = await ethers.getContractFactory("PredictionMarket");
const market = await PredictionMarket.deploy(token.address);
```

### 2. Create Event

```javascript
await market.createBettingEvent(
    "Will Bitcoin reach $100k by end of 2025?",
    "https://example.com/btc.jpg",
    "Crypto",
    7 * 24 * 60 * 60, // 7 days
    oracleAddress,
);
```

### 3. Add Liquidity

```javascript
await token.mint(user.address, ethers.parseUnits("10000", 18));
await token.approve(market.address, ethers.MaxUint256);
await market.addLiquidity(eventId, ethers.parseUnits("1000", 18));
```

### 4. Place Bet

```javascript
await market.placeBet(eventId, true, ethers.parseUnits("100", 18)); // Bet YES
```

### 5. Resolve & Claim

```javascript
// After event ends
await market.resolveBettingEvent(eventId, 1); // 1 = YES

// Winners claim
await market.claimWinnings(eventId);
```

## 🔐 Security Features

-   **ReentrancyGuard**: Protection against reentrancy attacks
-   **Ownable**: Access control for administrative functions
-   **Checks-Effects-Interactions**: Secure state update pattern
-   **Input Validation**: All parameters validated
-   **Event Emission**: All state changes emit events

## 📊 Gas Optimization

-   Optimizer enabled (200 runs)
-   Library pattern for reusable logic
-   Efficient data structures (mappings)
-   Gas reporting available via `REPORT_GAS=true npx hardhat test`

## 🎓 Academic Requirements Met

This project fulfills the requirements for the Blockchain Smart Contracts course:

**Part 1 - Smart Contracts**:

-   All mandatory requirements implemented
-   All optional requirements for bonus points implemented
-   Comprehensive test suite
-   Production-ready deployment scripts

**Part 2 - Web3 Application**:

-   Frontend web application needed
-   Web3 library integration required
-   Event handling and transaction management needed

## 🤝 Contributing

This is an academic project. For improvements or suggestions, please follow standard Solidity development best practices.

## 📄 License

MIT License - Academic Project
