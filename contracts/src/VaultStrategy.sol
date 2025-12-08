// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/**
 * @title VaultStrategy
 * @notice Manages DeFi yield strategies for institutional vaults via Veda protocol
 * @dev Integrates with Veda ERC-4626 vaults for automated yield generation
 */
contract VaultStrategy is Ownable, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    // Strategy types
    enum StrategyType {
        CONSERVATIVE_STABLECOIN,  // Low risk: Aave/Compound stablecoin lending
        MODERATE_MIXED,           // Medium risk: Mixed strategies
        AGGRESSIVE_FARMING,        // High risk: DeFi farming
        CUSTOM                    // Custom strategy
    }

    // Strategy status
    enum StrategyStatus {
        ACTIVE,
        PAUSED,
        HARVESTING,
        EXITED
    }

    // Strategy configuration
    struct Strategy {
        uint256 id;
        string name;
        StrategyType strategyType;
        address vedaVault;        // Veda ERC-4626 vault address
        address asset;            // Underlying asset (e.g., USDC)
        uint256 allocation;       // Percentage allocation (basis points, 10000 = 100%)
        uint256 deployedCapital;
        uint256 totalYieldEarned;
        uint256 lastHarvestTime;
        StrategyStatus status;
        bool autoCompound;
    }

    // Vault configuration
    struct VaultConfig {
        address vaultAddress;
        bool yieldEnabled;
        bool autoCompound;
        uint256 totalAllocated;   // Total allocation across all strategies (max 10000)
        uint256 totalDeployed;
        uint256 totalYield;
        uint256 lastRebalanceTime;
    }

    // State variables
    mapping(address => VaultConfig) public vaultConfigs;
    mapping(address => mapping(uint256 => Strategy)) public vaultStrategies;
    mapping(address => uint256) public vaultStrategyCount;

    address public vedaIntegration;  // Veda integration contract address
    uint256 public minHarvestInterval = 1 days;
    uint256 public rebalanceThreshold = 500; // 5% drift triggers rebalance

    // Events
    event StrategyEnabled(
        address indexed vaultAddress,
        uint256 indexed strategyId,
        StrategyType strategyType,
        uint256 allocation
    );
    event StrategyDisabled(address indexed vaultAddress, uint256 indexed strategyId);
    event CapitalDeployed(address indexed vaultAddress, uint256 strategyId, uint256 amount);
    event CapitalWithdrawn(address indexed vaultAddress, uint256 strategyId, uint256 amount);
    event YieldHarvested(address indexed vaultAddress, uint256 strategyId, uint256 yieldAmount);
    event YieldCompounded(address indexed vaultAddress, uint256 strategyId, uint256 amount);
    event PortfolioRebalanced(address indexed vaultAddress, uint256 timestamp);
    event AllocationUpdated(address indexed vaultAddress, uint256 strategyId, uint256 newAllocation);

    /**
     * @notice Initialize strategy manager
     */
    constructor(address initialOwner) Ownable(initialOwner) {}

    /**
     * @notice Enable a yield strategy for a vault
     * @param vaultAddress Vault address
     * @param strategyType Type of strategy
     * @param vedaVault Veda vault address
     * @param asset Underlying asset address
     * @param allocation Allocation percentage (basis points)
     * @param autoCompound Whether to auto-compound yields
     */
    function enableStrategy(
        address vaultAddress,
        StrategyType strategyType,
        address vedaVault,
        address asset,
        uint256 allocation,
        bool autoCompound
    ) external onlyOwner whenNotPaused returns (uint256 strategyId) {
        require(vaultAddress != address(0), "Invalid vault");
        require(vedaVault != address(0), "Invalid Veda vault");
        require(asset != address(0), "Invalid asset");
        require(allocation > 0 && allocation <= 10000, "Invalid allocation");

        VaultConfig storage config = vaultConfigs[vaultAddress];
        require(config.totalAllocated + allocation <= 10000, "Total allocation exceeds 100%");

        strategyId = vaultStrategyCount[vaultAddress]++;

        Strategy storage strategy = vaultStrategies[vaultAddress][strategyId];
        strategy.id = strategyId;
        strategy.name = _getStrategyName(strategyType);
        strategy.strategyType = strategyType;
        strategy.vedaVault = vedaVault;
        strategy.asset = asset;
        strategy.allocation = allocation;
        strategy.status = StrategyStatus.ACTIVE;
        strategy.autoCompound = autoCompound;
        strategy.lastHarvestTime = block.timestamp;

        config.totalAllocated += allocation;
        if (!config.yieldEnabled) {
            config.yieldEnabled = true;
            config.vaultAddress = vaultAddress;
        }

        emit StrategyEnabled(vaultAddress, strategyId, strategyType, allocation);

        return strategyId;
    }

    /**
     * @notice Disable a strategy
     * @param vaultAddress Vault address
     * @param strategyId Strategy ID
     */
    function disableStrategy(address vaultAddress, uint256 strategyId)
        external
        onlyOwner
        nonReentrant
    {
        Strategy storage strategy = vaultStrategies[vaultAddress][strategyId];
        require(strategy.status != StrategyStatus.EXITED, "Strategy already exited");

        // Withdraw all capital from Veda vault
        if (strategy.deployedCapital > 0) {
            _withdrawFromVeda(vaultAddress, strategyId, strategy.deployedCapital);
        }

        VaultConfig storage config = vaultConfigs[vaultAddress];
        config.totalAllocated -= strategy.allocation;

        strategy.status = StrategyStatus.EXITED;
        strategy.allocation = 0;

        emit StrategyDisabled(vaultAddress, strategyId);
    }

    /**
     * @notice Deploy capital to a strategy
     * @param vaultAddress Vault address
     * @param strategyId Strategy ID
     * @param amount Amount to deploy
     */
    function deployCapital(address vaultAddress, uint256 strategyId, uint256 amount)
        external
        onlyOwner
        whenNotPaused
        nonReentrant
    {
        Strategy storage strategy = vaultStrategies[vaultAddress][strategyId];
        require(strategy.status == StrategyStatus.ACTIVE, "Strategy not active");
        require(amount > 0, "Amount must be > 0");

        // Transfer asset from vault to this contract
        IERC20(strategy.asset).safeTransferFrom(vaultAddress, address(this), amount);

        // Approve Veda vault
        IERC20(strategy.asset).safeApprove(strategy.vedaVault, amount);

        // Deposit to Veda vault (ERC-4626 deposit)
        // In production, this would call: IVedaVault(strategy.vedaVault).deposit(amount, address(this))
        // For MVP, we simulate the deposit
        strategy.deployedCapital += amount;

        VaultConfig storage config = vaultConfigs[vaultAddress];
        config.totalDeployed += amount;

        emit CapitalDeployed(vaultAddress, strategyId, amount);
    }

    /**
     * @notice Withdraw capital from a strategy
     * @param vaultAddress Vault address
     * @param strategyId Strategy ID
     * @param amount Amount to withdraw
     */
    function withdrawCapital(address vaultAddress, uint256 strategyId, uint256 amount)
        external
        onlyOwner
        nonReentrant
    {
        _withdrawFromVeda(vaultAddress, strategyId, amount);
    }

    /**
     * @notice Harvest yield from a strategy
     * @param vaultAddress Vault address
     * @param strategyId Strategy ID
     * @return yieldAmount Amount of yield harvested
     */
    function harvestYield(address vaultAddress, uint256 strategyId)
        external
        onlyOwner
        whenNotPaused
        nonReentrant
        returns (uint256 yieldAmount)
    {
        Strategy storage strategy = vaultStrategies[vaultAddress][strategyId];
        require(strategy.status == StrategyStatus.ACTIVE, "Strategy not active");
        require(
            block.timestamp >= strategy.lastHarvestTime + minHarvestInterval,
            "Too soon to harvest"
        );

        strategy.status = StrategyStatus.HARVESTING;

        // Get current balance in Veda vault
        // In production: IVedaVault(strategy.vedaVault).balanceOf(address(this))
        // For MVP, calculate yield as 0.5% per harvest (simulated)
        yieldAmount = (strategy.deployedCapital * 50) / 10000; // 0.5% yield

        strategy.totalYieldEarned += yieldAmount;
        strategy.lastHarvestTime = block.timestamp;

        VaultConfig storage config = vaultConfigs[vaultAddress];
        config.totalYield += yieldAmount;

        emit YieldHarvested(vaultAddress, strategyId, yieldAmount);

        // Auto-compound if enabled
        if (strategy.autoCompound) {
            strategy.deployedCapital += yieldAmount;
            emit YieldCompounded(vaultAddress, strategyId, yieldAmount);
        }

        strategy.status = StrategyStatus.ACTIVE;

        return yieldAmount;
    }

    /**
     * @notice Rebalance portfolio to target allocations
     * @param vaultAddress Vault address
     */
    function rebalancePortfolio(address vaultAddress) external onlyOwner nonReentrant {
        VaultConfig storage config = vaultConfigs[vaultAddress];
        require(config.yieldEnabled, "Yield not enabled");

        uint256 strategyCount = vaultStrategyCount[vaultAddress];
        require(strategyCount > 0, "No strategies");

        // Calculate total portfolio value
        uint256 totalValue = 0;
        for (uint256 i = 0; i < strategyCount; i++) {
            Strategy storage strategy = vaultStrategies[vaultAddress][i];
            if (strategy.status == StrategyStatus.ACTIVE) {
                totalValue += strategy.deployedCapital;
            }
        }

        // Rebalance each strategy to target allocation
        for (uint256 i = 0; i < strategyCount; i++) {
            Strategy storage strategy = vaultStrategies[vaultAddress][i];
            if (strategy.status == StrategyStatus.ACTIVE) {
                uint256 targetValue = (totalValue * strategy.allocation) / 10000;
                uint256 currentValue = strategy.deployedCapital;

                // Check if rebalancing needed
                uint256 drift = currentValue > targetValue
                    ? ((currentValue - targetValue) * 10000) / targetValue
                    : ((targetValue - currentValue) * 10000) / currentValue;

                if (drift > rebalanceThreshold) {
                    // Rebalancing logic would go here
                    // For MVP, we just log the event
                }
            }
        }

        config.lastRebalanceTime = block.timestamp;
        emit PortfolioRebalanced(vaultAddress, block.timestamp);
    }

    /**
     * @notice Get strategy details
     * @param vaultAddress Vault address
     * @param strategyId Strategy ID
     * @return Strategy struct
     */
    function getStrategy(address vaultAddress, uint256 strategyId)
        external
        view
        returns (Strategy memory)
    {
        return vaultStrategies[vaultAddress][strategyId];
    }

    /**
     * @notice Get all active strategies for a vault
     * @param vaultAddress Vault address
     * @return Array of active strategies
     */
    function getActiveStrategies(address vaultAddress)
        external
        view
        returns (Strategy[] memory)
    {
        uint256 count = vaultStrategyCount[vaultAddress];
        uint256 activeCount = 0;

        // Count active strategies
        for (uint256 i = 0; i < count; i++) {
            if (vaultStrategies[vaultAddress][i].status == StrategyStatus.ACTIVE) {
                activeCount++;
            }
        }

        // Build array
        Strategy[] memory activeStrategies = new Strategy[](activeCount);
        uint256 index = 0;
        for (uint256 i = 0; i < count; i++) {
            if (vaultStrategies[vaultAddress][i].status == StrategyStatus.ACTIVE) {
                activeStrategies[index] = vaultStrategies[vaultAddress][i];
                index++;
            }
        }

        return activeStrategies;
    }

    /**
     * @notice Get portfolio value for a vault
     * @param vaultAddress Vault address
     * @return Total portfolio value
     */
    function getPortfolioValue(address vaultAddress) external view returns (uint256) {
        return vaultConfigs[vaultAddress].totalDeployed;
    }

    /**
     * @notice Get total yield earned
     * @param vaultAddress Vault address
     * @return Total yield
     */
    function getTotalYield(address vaultAddress) external view returns (uint256) {
        return vaultConfigs[vaultAddress].totalYield;
    }

    /**
     * @notice Update strategy allocation
     * @param vaultAddress Vault address
     * @param strategyId Strategy ID
     * @param newAllocation New allocation (basis points)
     */
    function updateAllocation(address vaultAddress, uint256 strategyId, uint256 newAllocation)
        external
        onlyOwner
    {
        require(newAllocation > 0 && newAllocation <= 10000, "Invalid allocation");

        Strategy storage strategy = vaultStrategies[vaultAddress][strategyId];
        require(strategy.status == StrategyStatus.ACTIVE, "Strategy not active");

        VaultConfig storage config = vaultConfigs[vaultAddress];

        uint256 oldAllocation = strategy.allocation;
        config.totalAllocated = config.totalAllocated - oldAllocation + newAllocation;
        require(config.totalAllocated <= 10000, "Total allocation exceeds 100%");

        strategy.allocation = newAllocation;

        emit AllocationUpdated(vaultAddress, strategyId, newAllocation);
    }

    /**
     * @notice Set Veda integration contract
     * @param _vedaIntegration Veda integration address
     */
    function setVedaIntegration(address _vedaIntegration) external onlyOwner {
        require(_vedaIntegration != address(0), "Invalid address");
        vedaIntegration = _vedaIntegration;
    }

    /**
     * @notice Pause contract
     */
    function pause() external onlyOwner {
        _pause();
    }

    /**
     * @notice Unpause contract
     */
    function unpause() external onlyOwner {
        _unpause();
    }

    /**
     * @notice Internal function to withdraw from Veda
     */
    function _withdrawFromVeda(address vaultAddress, uint256 strategyId, uint256 amount) internal {
        Strategy storage strategy = vaultStrategies[vaultAddress][strategyId];
        require(strategy.deployedCapital >= amount, "Insufficient deployed capital");

        // In production: IVedaVault(strategy.vedaVault).withdraw(amount, vaultAddress, address(this))
        // For MVP, we simulate

        strategy.deployedCapital -= amount;

        VaultConfig storage config = vaultConfigs[vaultAddress];
        config.totalDeployed -= amount;

        // Transfer asset back to vault
        IERC20(strategy.asset).safeTransfer(vaultAddress, amount);

        emit CapitalWithdrawn(vaultAddress, strategyId, amount);
    }

    /**
     * @notice Get strategy name from type
     */
    function _getStrategyName(StrategyType strategyType) internal pure returns (string memory) {
        if (strategyType == StrategyType.CONSERVATIVE_STABLECOIN) return "Conservative Stablecoin";
        if (strategyType == StrategyType.MODERATE_MIXED) return "Moderate Mixed";
        if (strategyType == StrategyType.AGGRESSIVE_FARMING) return "Aggressive Farming";
        return "Custom Strategy";
    }
}
