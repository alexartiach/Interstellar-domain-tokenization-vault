# Phase 2: DeFi Yield Integration - Veda Protocol

## Overview

Phase 2 extends Interstellar Institutional Vaults with **automated DeFi yield generation** through integration with Veda's institutional-grade vault infrastructure. This enables institutions to earn passive income on their tokenized domain assets without operational complexity.

## Veda Integration Architecture

### What is Veda?

Veda provides institutional DeFi infrastructure with:
- **Smart Vault Contracts**: ERC-4626 compliant yield-bearing vaults
- **Strategy Management**: Curated DeFi strategies across protocols
- **Risk Management**: Automated risk monitoring and circuit breakers
- **Yield Optimization**: Auto-compounding and rebalancing
- **Institutional Features**: Whitelisting, compliance hooks, reporting

### Integration Points

```
┌─────────────────────────────────────────────────────────────┐
│                    Interstellar Vault                        │
│  ┌──────────────┐                                           │
│  │   Domain     │                                           │
│  │   NFTs       │                                           │
│  └──────────────┘                                           │
│         │                                                    │
│         │ (Tokenize as collateral)                         │
│         ▼                                                    │
│  ┌──────────────┐         ┌───────────────────┐           │
│  │  Collateral  │────────▶│   Veda Vault      │           │
│  │   Token      │         │   (ERC-4626)      │           │
│  │  (ERC-20)    │         └───────────────────┘           │
│  └──────────────┘                │                         │
│                                   │                         │
│                                   ▼                         │
│                          ┌─────────────────┐               │
│                          │  DeFi Protocols │               │
│                          │  (Aave, Compound│               │
│                          │   Curve, etc.)  │               │
│                          └─────────────────┘               │
└─────────────────────────────────────────────────────────────┘
```

## Smart Contract Architecture

### New Contracts

#### 1. VaultStrategy.sol
Manages DeFi strategies for institutional vaults.

**Key Functions:**
- `depositToStrategy(strategyId, amount)` - Deploy capital to Veda vault
- `withdrawFromStrategy(strategyId, amount)` - Withdraw from strategy
- `claimYield()` - Harvest accumulated yield
- `getStrategyBalance()` - Get current position value
- `getStrategyAPY()` - Get current APY
- `rebalance()` - Rebalance portfolio across strategies

**Strategy Types:**
- **Conservative**: Stablecoin lending (Aave USDC)
- **Moderate**: Mixed stablecoin/ETH strategies
- **Aggressive**: DeFi blue-chip farming (Curve, Convex)

#### 2. CollateralToken.sol
ERC-20 representation of domain NFT value for DeFi use.

**Key Features:**
- Minted when NFT deposited to vault
- Backed 1:1 by vault NFT holdings
- Used as collateral in Veda vaults
- Burned when NFT withdrawn

#### 3. YieldDistributor.sol
Manages yield distribution to vault members.

**Key Features:**
- Pro-rata distribution based on holdings
- Compound or claim yield
- Tax reporting data

### Extended Contracts

#### InstitutionalVault.sol Extensions
```solidity
// New state variables
mapping(uint256 => StrategyAllocation) public strategyAllocations;
address public vedaVaultAddress;
uint256 public totalYieldEarned;
bool public autoCompound;

// New functions
function enableYieldStrategy(uint256 strategyId, uint256 percentage) external onlyAdmin;
function disableYieldStrategy(uint256 strategyId) external onlyAdmin;
function setAutoCompound(bool enabled) external onlyAdmin;
function getPortfolioValue() external view returns (uint256);
function getYieldEarned() external view returns (uint256);
```

## Backend Architecture

### New Services

#### 1. VedaService
Interfaces with Veda API/SDK.

```typescript
class VedaService {
  // Vault Management
  async createVedaVault(vaultConfig): Promise<VedaVault>
  async getVaultInfo(vedaVaultId): Promise<VaultInfo>

  // Strategy Operations
  async depositToVault(vedaVaultId, amount, token): Promise<TxHash>
  async withdrawFromVault(vedaVaultId, shares): Promise<TxHash>
  async getVaultBalance(vedaVaultId): Promise<Balance>

  // Yield Tracking
  async getYieldEarned(vedaVaultId): Promise<YieldData>
  async getAPY(vedaVaultId): Promise<number>
  async harvestYield(vedaVaultId): Promise<TxHash>

  // Portfolio Analytics
  async getPortfolioPerformance(vedaVaultId): Promise<Performance>
  async getRiskMetrics(vedaVaultId): Promise<RiskMetrics>
}
```

#### 2. StrategyService
Manages DeFi strategies for vaults.

```typescript
class StrategyService {
  // Strategy Management
  async enableStrategy(vaultId, strategyType, allocation): Promise<void>
  async disableStrategy(vaultId, strategyId): Promise<void>
  async rebalanceStrategies(vaultId): Promise<void>

  // Yield Operations
  async deployCapital(vaultId, amount): Promise<void>
  async withdrawCapital(vaultId, amount): Promise<void>
  async harvestYield(vaultId): Promise<YieldResult>

  // Analytics
  async getStrategyPerformance(vaultId): Promise<Performance[]>
  async getHistoricalYield(vaultId, period): Promise<YieldHistory>
}
```

#### 3. YieldService
Tracks and reports yield generation.

```typescript
class YieldService {
  // Yield Tracking
  async recordYieldEvent(vaultId, amount, source): Promise<void>
  async getYieldHistory(vaultId, timeframe): Promise<YieldEvent[]>
  async getTotalYieldEarned(vaultId): Promise<number>

  // Distribution
  async distributeYield(vaultId): Promise<Distribution[]>
  async claimYield(vaultId, userId): Promise<void>

  // Reporting
  async generateYieldReport(vaultId, period): Promise<Report>
  async exportTaxReport(vaultId, year): Promise<TaxReport>
}
```

### Database Schema Extensions

```prisma
model Strategy {
  id                String   @id @default(uuid())
  vaultId           String
  strategyType      StrategyType
  vedaVaultId       String   // Veda vault contract address
  allocation        Decimal  // Percentage allocation (0-100)
  status            StrategyStatus
  deployedCapital   Decimal
  currentValue      Decimal
  totalYieldEarned  Decimal
  apy               Decimal?
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  vault             Vault    @relation(fields: [vaultId], references: [id])
  yieldEvents       YieldEvent[]
}

model YieldEvent {
  id          String   @id @default(uuid())
  strategyId  String
  vaultId     String
  amount      Decimal
  source      String   // "interest", "rewards", "fees"
  txHash      String?
  timestamp   DateTime @default(now())

  strategy    Strategy @relation(fields: [strategyId], references: [id])
  vault       Vault    @relation(fields: [vaultId], references: [id])
}

model PortfolioSnapshot {
  id              String   @id @default(uuid())
  vaultId         String
  totalValue      Decimal
  deployedCapital Decimal
  totalYield      Decimal
  apy             Decimal
  timestamp       DateTime @default(now())

  vault           Vault    @relation(fields: [vaultId], references: [id])
}

enum StrategyType {
  CONSERVATIVE_STABLECOIN
  MODERATE_MIXED
  AGGRESSIVE_FARMING
  CUSTOM
}

enum StrategyStatus {
  ACTIVE
  PAUSED
  HARVESTING
  EXITED
}
```

## Frontend Architecture

### New Pages

#### 1. `/vaults/[id]/yield` - Yield Dashboard
**Components:**
- **Portfolio Value Chart**: Line chart showing total value over time
- **Yield Earned**: Total yield + APY with trend
- **Strategy Allocation**: Pie chart of capital distribution
- **Recent Yield Events**: Table of yield harvests
- **Performance Metrics**: ROI, APY, total return

#### 2. `/vaults/[id]/strategies` - Strategy Management
**Components:**
- **Available Strategies**: Grid of Veda strategy options
- **Active Strategies**: Currently deployed strategies
- **Allocation Editor**: Adjust strategy percentages
- **Risk Metrics**: Risk score, volatility, drawdown

#### 3. `/vaults/[id]/reports` - Yield Reports
**Components:**
- **Performance Report**: Detailed breakdown by strategy
- **Tax Report Generator**: Export 1099 data
- **Yield History**: Searchable/filterable table
- **Export Options**: PDF, CSV, Excel

### New Components

```typescript
// YieldOverviewCard.tsx
<YieldOverviewCard
  totalYield={12500.00}
  apy={8.5}
  period="30d"
  trend="up"
/>

// StrategyAllocationChart.tsx
<StrategyAllocationChart
  strategies={[
    { name: "Aave USDC", allocation: 60, value: 600000 },
    { name: "Curve 3Pool", allocation: 40, value: 400000 }
  ]}
/>

// PerformanceChart.tsx
<PerformanceChart
  data={historicalPerformance}
  timeframe="1M"
/>

// StrategyCard.tsx
<StrategyCard
  strategy={{
    name: "Conservative Stablecoin",
    protocol: "Aave",
    apy: 5.2,
    risk: "Low",
    tvl: 1000000000
  }}
  onSelect={handleSelect}
/>
```

## Integration Flow

### 1. Enable Yield Strategy

```typescript
// User Flow
1. Admin navigates to Vault Settings → Yield Strategies
2. Selects "Conservative Stablecoin" strategy
3. Sets allocation: 50% of vault value
4. Confirms transaction (multi-sig approval required)

// Backend Flow
1. StrategyService.enableStrategy()
2. Create Veda vault if not exists (VedaService.createVedaVault)
3. Mint CollateralTokens for NFT value
4. Deploy capital to Veda vault (VedaService.depositToVault)
5. Record strategy in database
6. Emit StrategyEnabled event
```

### 2. Harvest Yield (Automated)

```typescript
// Cron Job (daily)
1. YieldService.scanActiveStrategies()
2. For each strategy:
   - Check accumulated yield (VedaService.getYieldEarned)
   - If yield > threshold, harvest
   - Record YieldEvent
   - Compound or distribute based on settings
   - Update PortfolioSnapshot
```

### 3. View Portfolio Performance

```typescript
// User Flow
1. User visits /vaults/{id}/yield
2. Frontend fetches:
   - Current portfolio value
   - Yield history
   - Strategy performance
   - APY trends
3. Display interactive charts and metrics
```

## API Endpoints

```
# Strategy Management
POST   /api/v1/vaults/:id/strategies              - Enable strategy
DELETE /api/v1/vaults/:id/strategies/:strategyId  - Disable strategy
PUT    /api/v1/vaults/:id/strategies/:strategyId  - Update allocation
GET    /api/v1/vaults/:id/strategies              - List strategies

# Yield Operations
POST   /api/v1/vaults/:id/yield/harvest           - Harvest yield
POST   /api/v1/vaults/:id/yield/compound          - Compound yield
POST   /api/v1/vaults/:id/yield/claim             - Claim yield
GET    /api/v1/vaults/:id/yield/history           - Yield history

# Portfolio Analytics
GET    /api/v1/vaults/:id/portfolio/value         - Current value
GET    /api/v1/vaults/:id/portfolio/performance   - Performance metrics
GET    /api/v1/vaults/:id/portfolio/snapshots     - Historical snapshots

# Reporting
GET    /api/v1/vaults/:id/reports/yield           - Yield report
GET    /api/v1/vaults/:id/reports/tax             - Tax report (1099)
GET    /api/v1/vaults/:id/reports/performance     - Performance report
```

## Veda-Specific Integration

### Veda API/SDK Usage

```typescript
import { VedaClient } from '@veda/sdk';

const veda = new VedaClient({
  apiKey: process.env.VEDA_API_KEY,
  network: 'mainnet', // or 'testnet'
});

// Create institutional vault
const vault = await veda.vaults.create({
  name: 'Interstellar Institutional Vault',
  asset: 'USDC',
  strategies: ['aave-v3-usdc-lending'],
  riskProfile: 'conservative',
});

// Deposit funds
await veda.vaults.deposit({
  vaultId: vault.id,
  amount: ethers.parseUnits('1000000', 6), // 1M USDC
});

// Get performance
const performance = await veda.vaults.getPerformance({
  vaultId: vault.id,
  period: '30d',
});
```

## Key Benefits for Institutions

1. **Set-and-Forget**: Automated yield generation without manual management
2. **Institutional Security**: Veda's audited contracts + Fireblocks MPC
3. **Transparent Reporting**: Real-time performance + tax-ready exports
4. **Risk Management**: Curated strategies with institutional risk controls
5. **Liquidity**: Withdraw anytime (subject to Veda vault conditions)

## Success Metrics

- **TVL in Yield Strategies**: Total capital deployed
- **Average APY**: Weighted average yield across strategies
- **Yield Generated**: Total USD earned for institutions
- **Uptime**: Strategy availability and performance
- **User Adoption**: % of vaults with yield enabled

## Security Considerations

1. **Strategy Approval**: Multi-sig required to enable/disable strategies
2. **Capital Limits**: Max allocation per strategy (risk management)
3. **Withdrawal Delays**: Honor Veda vault lock-up periods
4. **Smart Contract Risks**: Veda contracts audited, but DeFi risks remain
5. **Oracle Dependency**: Accurate NFT valuation for collateral

## Timeline

- **Week 1**: Smart contract extensions + Veda integration
- **Week 2**: Backend services + database schema
- **Week 3**: Frontend dashboard + strategy UI
- **Week 4**: Testing, audits, documentation

## Next Steps

1. Review Veda documentation and API
2. Implement smart contracts
3. Build backend integration
4. Create frontend UI
5. End-to-end testing
6. Deploy to testnet
7. Security audit
8. Production launch

---

This architecture enables institutions to **earn 5-10% APY** on idle domain assets while maintaining the security and compliance features of Phase 1.
