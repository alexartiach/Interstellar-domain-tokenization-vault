# Interstellar Institutional Vaults - MVP

> Bank-grade security for tokenized domain assets with DeFi yield capabilities

## 🎯 Project Overview

Interstellar Institutional Vaults enables family offices and asset managers to securely tokenize, custody, and earn yield on their domain portfolios through institutional-grade infrastructure.

### Phase 1: Secure & Store (MVP) ✅

This implementation provides:
- **MPC Custody**: Fireblocks-powered multi-party computation (no single point of failure)
- **RBAC**: Role-based access control (Admin, Trader, Viewer)
- **Multi-Sig**: Configurable approval workflows (e.g., 2-of-3 signatures)
- **Domain Tokenization**: ERC-721 standard for ICANN-compliant domains
- **Audit Trail**: Complete on-chain and off-chain logging

### Phase 2: Yield & DeFi (Future)
- Managed DeFi yield strategies
- Integration with Mizu for domain-specific liquidity
- Automated portfolio rebalancing
- Tax reporting and compliance tools

## 📁 Project Structure

```
├── contracts/              # Smart contracts (Solidity)
│   ├── src/
│   │   ├── InstitutionalVault.sol    # Core vault with RBAC & multi-sig
│   │   ├── VaultFactory.sol          # Vault creation & registry
│   │   └── DomainToken.sol           # ERC-721 domain NFTs
│   ├── test/              # Comprehensive test suite
│   └── scripts/           # Deployment scripts
│
├── backend/               # API server (Node.js/Express)
│   ├── src/
│   │   ├── services/      # Business logic (Vault, Fireblocks, Proposals, Analytics, Rebalancing, KYC)
│   │   ├── routes/        # API endpoints (vaults, proposals, analytics, rebalancing, kyc)
│   │   ├── middleware/    # Auth, error handling
│   │   └── config/        # Database, contracts, logger
│   └── prisma/            # Database schema
│
├── frontend/              # Web UI (Next.js 14)
│   └── src/
│       ├── app/           # Pages (vaults, yield, strategies, reports, analytics, rebalance)
│       ├── components/    # Reusable UI components
│       └── lib/           # API client, utilities
│
├── ARCHITECTURE.md        # Detailed system architecture
├── PHASE2_ARCHITECTURE.md # Phase 2: DeFi yield architecture
├── PHASE3_ARCHITECTURE.md # Phase 3: Advanced analytics & automation
└── README.md             # This file
```

## 🚀 Quick Start

### Prerequisites

- Node.js 18+
- PostgreSQL 14+
- Ethereum wallet with testnet funds
- (Optional) Fireblocks account for production

### 1. Install Dependencies

```bash
# Smart contracts
cd contracts
npm install

# Backend
cd ../backend
npm install

# Frontend
cd ../frontend
npm install
```

### 2. Environment Setup

Copy `.env.example` to `.env` and configure:

```bash
# Blockchain
RPC_URL=http://127.0.0.1:8545
PRIVATE_KEY=your_private_key

# Database
DATABASE_URL=postgresql://user:password@localhost:5432/interstellar_vaults

# Fireblocks (for production)
FIREBLOCKS_API_KEY=your_api_key
FIREBLOCKS_API_SECRET_PATH=./fireblocks-secret.key

# API
JWT_SECRET=your_jwt_secret
```

### 3. Deploy Smart Contracts

```bash
cd contracts

# Compile
npm run compile

# Run tests
npm test

# Deploy to local network
npx hardhat node  # In separate terminal
npm run deploy:local

# Deploy to testnet (Mumbai/Sepolia)
npm run deploy:testnet
```

### 4. Set Up Database

```bash
cd backend

# Generate Prisma client
npx prisma generate

# Run migrations
npx prisma migrate dev

# (Optional) Seed data
npm run db:seed
```

### 5. Start Backend API

```bash
cd backend
npm run dev

# API available at http://localhost:3000
```

### 6. Start Frontend

```bash
cd frontend
npm run dev

# UI available at http://localhost:3001
```

## 🔑 Key Features

### Smart Contract Layer

**InstitutionalVault.sol**
- Multi-signature approval mechanism (configurable thresholds)
- Role-based permissions (Admin, Trader, Viewer)
- NFT custody with deposit/withdrawal proposals
- Emergency functions (pause/unpause, emergency withdrawal)
- On-chain audit events

**VaultFactory.sol**
- Vault deployment with KYC/KYB gating
- Central registry of all vaults
- Fee management
- Fireblocks integration points

**DomainToken.sol**
- ERC-721 standard for tokenized domains
- Metadata: domain name, TLD, expiration, ICANN compliance
- Authorized minter pattern

### Backend API

**Endpoints:**
- `POST /api/v1/vaults` - Create vault
- `GET /api/v1/vaults` - List user vaults
- `GET /api/v1/vaults/:id` - Vault details
- `POST /api/v1/vaults/:id/deposit` - Deposit NFT
- `POST /api/v1/proposals/withdraw` - Create withdrawal proposal
- `POST /api/v1/proposals/:id/approve` - Approve proposal
- `GET /api/v1/proposals/pending` - Pending approvals
- `GET /api/v1/analytics/performance/:vaultId` - Portfolio performance
- `GET /api/v1/analytics/risk/:vaultId` - Risk metrics
- `POST /api/v1/rebalancing/analyze/:vaultId` - Analyze rebalancing need
- `POST /api/v1/rebalancing/propose/:vaultId` - Create rebalancing proposal
- `POST /api/v1/kyc/initiate` - Initiate KYC verification
- `GET /api/v1/kyc/status` - Check KYC status

**Services:**
- **FireblocksService**: MPC wallet management, transaction signing
- **VaultService**: Vault creation, member management, deposits
- **ProposalService**: Multi-sig workflows, approvals, execution
- **VedaService**: DeFi yield vault integration (Phase 2)
- **StrategyService**: Yield strategy management and harvesting (Phase 2)
- **AnalyticsService**: Performance metrics and risk analysis (Phase 3)
- **RebalancingService**: Automated portfolio optimization (Phase 3)
- **KYCService**: Sumsub KYC/KYB verification (Phase 3)

### Frontend UI

- **Vault Dashboard**: Overview of all vaults with holdings
- **Vault Creation Wizard**: Step-by-step vault setup
- **Vault Detail View**: Holdings, members, proposals, settings
- **Approvals Queue**: Pending multi-sig proposals across vaults
- **Yield Dashboard**: Portfolio value, APY, and yield event history (Phase 2)
- **Strategy Management**: Enable/disable yield strategies with allocation (Phase 2)
- **Reports & Analytics**: Performance, tax, and yield history reports (Phase 2)
- **Advanced Analytics**: Risk metrics, performance attribution, interactive charts (Phase 3)
- **Rebalancing Interface**: Cost-benefit analysis and automated rebalancing (Phase 3)
- **Responsive Design**: Works on desktop and mobile

## 🔐 Security Features

### Multi-Party Computation (MPC)
- Fireblocks HSM-backed key shards
- No single point of failure
- Threshold signature scheme (TSS)

### Role-Based Access Control (RBAC)

| Role | View | Deposit | Propose | Approve | Manage Members | Settings |
|------|------|---------|---------|---------|----------------|----------|
| **Viewer** | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Trader** | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| **Admin** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

### Audit Trail
- All on-chain events logged
- Off-chain audit logs in database
- Immutable transaction history
- Exportable compliance reports

## 📊 Testing

### Smart Contracts

```bash
cd contracts

# Run all tests
npm test

# With coverage
npm run coverage

# Gas reporting
REPORT_GAS=true npm test
```

Test coverage includes:
- Vault deployment and initialization
- Member management (add, remove, update roles)
- NFT deposits and holdings
- Multi-sig proposal creation
- Approval workflows and thresholds
- Emergency functions
- Access control enforcement

## 🤝 Contributing

This is an internal project for Interstellar. For bugs or feature requests, please contact the development team.

## 📄 License

MIT License

## 🎯 Roadmap

### ✅ Phase 1: Secure & Store (Completed)
- MPC custody via Fireblocks
- RBAC and multi-sig
- Domain tokenization
- Vault management UI

### ✅ Phase 2: Yield & DeFi (Completed - MVP)
- **Veda Protocol Integration**: Institutional-grade DeFi vaults
- **Yield Strategies**: Conservative, Moderate, Aggressive options
- **Automated Harvesting**: Set-and-forget yield generation
- **Portfolio Dashboard**: Real-time performance tracking
- **Smart Contracts**:
  - VaultStrategy.sol for strategy management
  - CollateralToken.sol for ERC-20 representation
- **Backend Services**:
  - Veda integration service
  - Strategy management service
  - Yield tracking and reporting
- **Features**:
  - Enable/disable strategies with allocation percentages
  - Auto-compound or manual yield claiming
  - Portfolio value and APY tracking
  - Yield event history

### ✅ Phase 3: Advanced Features (Completed - MVP)
- **Advanced Analytics**: Real-time portfolio metrics with interactive charts
- **Risk Management**: Volatility, Sharpe ratio, max drawdown, Value at Risk (VaR)
- **Automated Rebalancing**: Cost-benefit analysis and drift detection
- **Performance Attribution**: Track returns by individual strategy
- **KYC/KYB Integration**: Sumsub-powered institutional verification
- **Backend Services**:
  - AnalyticsService for performance and risk metrics
  - RebalancingService for automated portfolio optimization
  - KYCService for compliance workflows
- **Features**:
  - Interactive analytics dashboard with charts
  - Rebalancing simulation and proposal creation
  - Configurable drift thresholds and auto-rebalancing
  - KYC status tracking and webhook handling

### 🔮 Phase 4: Enterprise Features (Planned)
- Tax reporting (1099 generation)
- Multi-chain expansion (Axelar integration)
- White-label vaults
- API for programmatic access
- Mobile app
- Advanced charting with Recharts/Chart.js integration

---

**Built by Interstellar** | Bringing institutional capital to DomainFi
