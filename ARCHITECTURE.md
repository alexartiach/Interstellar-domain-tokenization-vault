# Interstellar Institutional Vaults - Phase 1 Architecture

## System Overview

Phase 1 focuses on **Secure & Store** - providing institutional-grade custody for tokenized domains with RBAC and multi-signature approval mechanisms.

## Technology Stack

### Smart Contracts (Blockchain Layer)
- **Language**: Solidity ^0.8.20
- **Framework**: Hardhat
- **Network**: EVM-compatible (Ethereum, Polygon, Arbitrum)
- **Standards**:
  - ERC-721 for domain NFTs
  - ERC-1155 for fractional tokens (future)
  - Custom vault contracts with MPC integration

### Backend (API Layer)
- **Runtime**: Node.js 18+
- **Framework**: Express.js with TypeScript
- **Database**: PostgreSQL (vault metadata, user roles, audit logs)
- **Cache**: Redis (session management, rate limiting)
- **MPC Integration**: Fireblocks SDK
- **Authentication**: JWT + OAuth2

### Frontend (UI Layer)
- **Framework**: Next.js 14 (React 18)
- **Styling**: Tailwind CSS + shadcn/ui
- **Web3**: ethers.js v6 / viem
- **State Management**: Zustand + React Query
- **Charts**: Recharts (for Phase 2 yield tracking)

## Architecture Components

### 1. Smart Contract Layer

#### InstitutionalVault.sol
Core vault contract that holds domain NFTs with institutional features:
- **RBAC**: Admin, Trader, Viewer roles
- **Multi-sig**: Configurable approval thresholds (e.g., 2-of-3)
- **Asset Management**: Deposit/withdraw domain tokens
- **Audit Trail**: On-chain event logging
- **Emergency Functions**: Pause/unpause, emergency withdrawal

#### VaultFactory.sol
Factory pattern for creating institutional vaults:
- Deploy new vault instances
- Registry of all vaults
- Vault metadata storage
- Access control for vault creation (KYC/KYB gated)

#### DomainToken.sol (Placeholder)
Represents tokenized domains:
- ERC-721 implementation
- Metadata: domain name, registrar info, expiration
- Transfer restrictions (only to/from approved vaults)

### 2. Backend API Layer

#### Core Services

**VaultService**
- Create institutional vaults
- Manage vault metadata
- Query vault holdings and history

**FireblocksService**
- Initialize Fireblocks workspace
- Create MPC wallets for each vault
- Sign transactions via MPC
- Webhook handler for transaction confirmations

**RBACService**
- Role assignment and verification
- Permission matrix enforcement
- Multi-sig proposal and approval workflow

**AuditService**
- Log all vault operations
- Generate compliance reports
- Export audit trails

#### API Endpoints

```
POST   /api/v1/vaults              - Create new institutional vault
GET    /api/v1/vaults              - List user's vaults
GET    /api/v1/vaults/:id          - Get vault details
POST   /api/v1/vaults/:id/deposit  - Initiate deposit to vault
POST   /api/v1/vaults/:id/withdraw - Propose withdrawal (requires approval)
GET    /api/v1/vaults/:id/holdings - List vault holdings

POST   /api/v1/vaults/:id/members  - Add vault member with role
PUT    /api/v1/vaults/:id/members/:userId - Update member role
DELETE /api/v1/vaults/:id/members/:userId - Remove member

POST   /api/v1/proposals           - Create multi-sig proposal
GET    /api/v1/proposals           - List pending proposals
POST   /api/v1/proposals/:id/approve - Approve proposal
POST   /api/v1/proposals/:id/execute - Execute approved proposal

GET    /api/v1/audit/:vaultId      - Get audit logs
```

### 3. Frontend UI Layer

#### Pages/Routes

- `/vaults` - Vault dashboard (list all vaults user has access to)
- `/vaults/create` - Create new institutional vault wizard
- `/vaults/[id]` - Vault detail page (holdings, activity, members)
- `/vaults/[id]/deposit` - Deposit domain tokens
- `/vaults/[id]/withdraw` - Withdraw flow with multi-sig
- `/proposals` - Pending approvals dashboard
- `/audit` - Compliance and audit reports

#### Key Components

**VaultCard** - Display vault summary (TVL, members, status)
**DepositModal** - Select domains to deposit into vault
**WithdrawFlow** - Multi-step withdrawal with approval tracking
**MemberManager** - RBAC interface (add/remove/modify roles)
**ProposalQueue** - List of pending multi-sig approvals
**AuditTable** - Searchable/filterable audit log viewer

### 4. Security Architecture

#### Multi-Signature Flow
```
1. User proposes action (e.g., withdraw domain X)
2. Backend creates proposal in database
3. Smart contract emits ProposalCreated event
4. Other vault members receive notification
5. Members approve via Fireblocks MPC signing
6. When threshold met (e.g., 2-of-3), proposal executable
7. Backend calls smart contract to execute
8. Fireblocks signs and broadcasts transaction
```

#### Role-Based Permissions

| Action | Admin | Trader | Viewer |
|--------|-------|--------|--------|
| View holdings | ✓ | ✓ | ✓ |
| Deposit domains | ✓ | ✓ | ✗ |
| Propose withdrawal | ✓ | ✓ | ✗ |
| Approve proposals | ✓ | ✓ | ✗ |
| Add/remove members | ✓ | ✗ | ✗ |
| Change vault settings | ✓ | ✗ | ✗ |
| Emergency pause | ✓ | ✗ | ✗ |

### 5. Fireblocks Integration

#### Setup Flow
1. Organization onboarding → Create Fireblocks workspace
2. Vault creation → Generate dedicated MPC wallet
3. Multi-party computation → Distributed key generation
4. Transaction signing → Threshold signature scheme (TSS)
5. No single point of failure → Keys never exist in full

#### Key Features Used
- **MPC Wallets**: One per institutional vault
- **Transaction Authorization Policies (TAP)**: Enforce business rules
- **Webhooks**: Real-time transaction status updates
- **Co-Signer**: Additional security layer for high-value transactions

## Database Schema

### Tables

**vaults**
```sql
id                UUID PRIMARY KEY
name              VARCHAR(255)
description       TEXT
fireblocks_vault_id VARCHAR(255) UNIQUE
contract_address  VARCHAR(42) UNIQUE
approval_threshold INT (e.g., 2)
total_signers     INT (e.g., 3)
status            ENUM(active, paused, closed)
created_at        TIMESTAMP
updated_at        TIMESTAMP
```

**vault_members**
```sql
id         UUID PRIMARY KEY
vault_id   UUID REFERENCES vaults(id)
user_id    UUID REFERENCES users(id)
role       ENUM(admin, trader, viewer)
added_at   TIMESTAMP
added_by   UUID REFERENCES users(id)
```

**proposals**
```sql
id              UUID PRIMARY KEY
vault_id        UUID REFERENCES vaults(id)
proposal_type   ENUM(withdrawal, transfer, settings_change)
proposed_by     UUID REFERENCES users(id)
data            JSONB (action-specific data)
approvals_count INT DEFAULT 0
status          ENUM(pending, approved, executed, rejected)
created_at      TIMESTAMP
executed_at     TIMESTAMP
```

**proposal_approvals**
```sql
id           UUID PRIMARY KEY
proposal_id  UUID REFERENCES proposals(id)
user_id      UUID REFERENCES users(id)
signature    TEXT (Fireblocks signature)
approved_at  TIMESTAMP
```

**audit_logs**
```sql
id          UUID PRIMARY KEY
vault_id    UUID REFERENCES vaults(id)
user_id     UUID REFERENCES users(id)
action      VARCHAR(100)
details     JSONB
tx_hash     VARCHAR(66)
timestamp   TIMESTAMP
```

## Deployment Architecture

### Development
- Local blockchain: Hardhat Network
- Backend: localhost:3000
- Frontend: localhost:3001
- Fireblocks: Sandbox environment

### Staging
- Blockchain: Polygon Mumbai (testnet)
- Backend: AWS ECS (containerized)
- Frontend: Vercel
- Database: AWS RDS PostgreSQL
- Fireblocks: Sandbox

### Production
- Blockchain: Ethereum Mainnet + Polygon
- Backend: AWS ECS with auto-scaling
- Frontend: Vercel Edge Network
- Database: AWS RDS PostgreSQL Multi-AZ
- Cache: AWS ElastiCache Redis
- Fireblocks: Production environment
- Monitoring: DataDog + Sentry

## Security Considerations

1. **Smart Contract Security**
   - OpenZeppelin contracts as base
   - Reentrancy guards
   - Access control modifiers
   - Pausable functionality
   - Comprehensive test coverage (>90%)

2. **API Security**
   - Rate limiting (Redis)
   - JWT token validation
   - Request signing verification
   - CORS policies
   - Input sanitization

3. **Fireblocks Security**
   - Hardware Security Module (HSM) backed
   - API key rotation
   - IP whitelisting
   - Webhook signature verification
   - Co-signer for high-value txs

4. **Data Security**
   - Encryption at rest (PostgreSQL TDE)
   - Encryption in transit (TLS 1.3)
   - Secret management (AWS Secrets Manager)
   - Regular backups
   - Audit logging

## Phase 2 Preview (Yield & DeFi)

The architecture is designed to support Phase 2 additions:

- **Vault Strategies**: Smart contracts that deploy capital to Mizu
- **Yield Tracking**: Backend services to calculate APY
- **Portfolio Dashboard**: Frontend charts showing performance
- **Rebalancing Engine**: Automated strategy execution
- **Tax Reporting**: Integration with TaxBit or similar

Phase 1 provides the foundation - secure custody and governance - upon which automated yield strategies will be built.

## Success Metrics (Phase 1)

- **Technical**:
  - Smart contract audit completion
  - 99.9% API uptime
  - <500ms average API response time
  - Zero security incidents

- **Business** (per PRD):
  - TVL in institutional vaults
  - % of tokenization choosing vault option
  - Number of active institutional vaults
  - Average vault size (AUM)

## Next Steps

1. Initialize project structure
2. Implement smart contracts with comprehensive tests
3. Build backend API with Fireblocks integration
4. Create frontend UI/UX
5. Integration testing
6. Security audit preparation
7. Testnet deployment
8. Beta launch with select institutional partners
