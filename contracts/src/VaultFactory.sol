// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./InstitutionalVault.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/Pausable.sol";

/**
 * @title VaultFactory
 * @notice Factory contract for creating and managing institutional vaults
 * @dev Implements KYC/KYB gating and vault registry
 */
contract VaultFactory is Ownable, Pausable {
    // Vault registry
    struct VaultInfo {
        address vaultAddress;
        string name;
        address creator;
        address fireblocks;
        uint256 createdAt;
        bool active;
    }

    // State variables
    mapping(address => VaultInfo) public vaults;  // vault address => info
    mapping(address => address[]) public userVaults;  // user => vault addresses
    mapping(address => bool) public kycVerified;  // KYC/KYB verification status

    address[] public allVaults;
    address public fireblocksOperator;  // Authorized Fireblocks operator

    uint256 public vaultCreationFee;  // Fee in wei
    uint256 public minApprovalThreshold;  // Minimum threshold allowed
    uint256 public maxApprovalThreshold;  // Maximum threshold allowed

    // Events
    event VaultCreated(
        address indexed vaultAddress,
        address indexed creator,
        string name,
        uint256 threshold,
        uint256 signers
    );
    event VaultDeactivated(address indexed vaultAddress, address indexed deactivatedBy);
    event KYCStatusUpdated(address indexed user, bool status, address indexed updatedBy);
    event FireblocksOperatorUpdated(address indexed oldOperator, address indexed newOperator);
    event VaultCreationFeeUpdated(uint256 oldFee, uint256 newFee);

    // Modifiers
    modifier onlyKYCVerified() {
        require(kycVerified[msg.sender], "KYC verification required");
        _;
    }

    modifier validThreshold(uint256 threshold, uint256 signers) {
        require(threshold >= minApprovalThreshold, "Threshold too low");
        require(threshold <= maxApprovalThreshold, "Threshold too high");
        require(threshold <= signers, "Threshold exceeds signers");
        _;
    }

    /**
     * @notice Initialize factory
     * @param initialOwner Owner address
     * @param _fireblocksOperator Fireblocks operator address
     */
    constructor(address initialOwner, address _fireblocksOperator) Ownable(initialOwner) {
        require(_fireblocksOperator != address(0), "Invalid operator");

        fireblocksOperator = _fireblocksOperator;
        vaultCreationFee = 0.1 ether;  // Default fee
        minApprovalThreshold = 1;
        maxApprovalThreshold = 10;
    }

    /**
     * @notice Create a new institutional vault
     * @param name Vault name
     * @param description Vault description
     * @param fireblocks Fireblocks MPC wallet address
     * @param threshold Approval threshold
     * @param totalSigners Total number of signers
     * @return vaultAddress Address of created vault
     */
    function createVault(
        string memory name,
        string memory description,
        address fireblocks,
        uint256 threshold,
        uint256 totalSigners
    )
        external
        payable
        onlyKYCVerified
        whenNotPaused
        validThreshold(threshold, totalSigners)
        returns (address vaultAddress)
    {
        require(msg.value >= vaultCreationFee, "Insufficient creation fee");
        require(bytes(name).length > 0, "Name required");
        require(fireblocks != address(0), "Invalid Fireblocks address");

        // Deploy new vault
        InstitutionalVault vault = new InstitutionalVault(
            name,
            description,
            fireblocks,
            threshold,
            totalSigners,
            msg.sender  // Creator becomes first admin
        );

        vaultAddress = address(vault);

        // Store vault info
        vaults[vaultAddress] = VaultInfo({
            vaultAddress: vaultAddress,
            name: name,
            creator: msg.sender,
            fireblocks: fireblocks,
            createdAt: block.timestamp,
            active: true
        });

        // Add to registries
        allVaults.push(vaultAddress);
        userVaults[msg.sender].push(vaultAddress);

        // Refund excess payment
        if (msg.value > vaultCreationFee) {
            payable(msg.sender).transfer(msg.value - vaultCreationFee);
        }

        emit VaultCreated(vaultAddress, msg.sender, name, threshold, totalSigners);

        return vaultAddress;
    }

    /**
     * @notice Deactivate a vault (doesn't destroy, just marks inactive)
     * @param vaultAddress Address of vault to deactivate
     */
    function deactivateVault(address vaultAddress) external {
        require(vaults[vaultAddress].vaultAddress != address(0), "Vault does not exist");
        require(vaults[vaultAddress].creator == msg.sender || msg.sender == owner(), "Unauthorized");
        require(vaults[vaultAddress].active, "Vault already inactive");

        vaults[vaultAddress].active = false;

        emit VaultDeactivated(vaultAddress, msg.sender);
    }

    /**
     * @notice Update KYC/KYB verification status
     * @param user User address
     * @param status Verification status
     */
    function updateKYCStatus(address user, bool status) external onlyOwner {
        require(user != address(0), "Invalid user address");
        kycVerified[user] = status;
        emit KYCStatusUpdated(user, status, msg.sender);
    }

    /**
     * @notice Batch update KYC/KYB verification
     * @param users Array of user addresses
     * @param statuses Array of verification statuses
     */
    function batchUpdateKYCStatus(address[] calldata users, bool[] calldata statuses) external onlyOwner {
        require(users.length == statuses.length, "Length mismatch");

        for (uint256 i = 0; i < users.length; i++) {
            require(users[i] != address(0), "Invalid user address");
            kycVerified[users[i]] = statuses[i];
            emit KYCStatusUpdated(users[i], statuses[i], msg.sender);
        }
    }

    /**
     * @notice Update Fireblocks operator
     * @param newOperator New operator address
     */
    function updateFireblocksOperator(address newOperator) external onlyOwner {
        require(newOperator != address(0), "Invalid operator");
        address oldOperator = fireblocksOperator;
        fireblocksOperator = newOperator;
        emit FireblocksOperatorUpdated(oldOperator, newOperator);
    }

    /**
     * @notice Update vault creation fee
     * @param newFee New fee in wei
     */
    function updateVaultCreationFee(uint256 newFee) external onlyOwner {
        uint256 oldFee = vaultCreationFee;
        vaultCreationFee = newFee;
        emit VaultCreationFeeUpdated(oldFee, newFee);
    }

    /**
     * @notice Update threshold limits
     * @param newMin New minimum threshold
     * @param newMax New maximum threshold
     */
    function updateThresholdLimits(uint256 newMin, uint256 newMax) external onlyOwner {
        require(newMin > 0 && newMin <= newMax, "Invalid limits");
        minApprovalThreshold = newMin;
        maxApprovalThreshold = newMax;
    }

    /**
     * @notice Pause vault creation
     */
    function pause() external onlyOwner {
        _pause();
    }

    /**
     * @notice Unpause vault creation
     */
    function unpause() external onlyOwner {
        _unpause();
    }

    /**
     * @notice Withdraw accumulated fees
     * @param to Destination address
     */
    function withdrawFees(address payable to) external onlyOwner {
        require(to != address(0), "Invalid destination");
        uint256 balance = address(this).balance;
        require(balance > 0, "No funds to withdraw");
        to.transfer(balance);
    }

    /**
     * @notice Get all vaults created by a user
     * @param user User address
     * @return Array of vault addresses
     */
    function getUserVaults(address user) external view returns (address[] memory) {
        return userVaults[user];
    }

    /**
     * @notice Get all active vaults
     * @return activeVaults Array of active vault addresses
     */
    function getActiveVaults() external view returns (address[] memory activeVaults) {
        uint256 activeCount = 0;

        // Count active vaults
        for (uint256 i = 0; i < allVaults.length; i++) {
            if (vaults[allVaults[i]].active) {
                activeCount++;
            }
        }

        // Build active vaults array
        activeVaults = new address[](activeCount);
        uint256 index = 0;
        for (uint256 i = 0; i < allVaults.length; i++) {
            if (vaults[allVaults[i]].active) {
                activeVaults[index] = allVaults[i];
                index++;
            }
        }

        return activeVaults;
    }

    /**
     * @notice Get total number of vaults
     * @return Total vault count
     */
    function getTotalVaults() external view returns (uint256) {
        return allVaults.length;
    }

    /**
     * @notice Get vault info
     * @param vaultAddress Vault address
     * @return Vault information
     */
    function getVaultInfo(address vaultAddress) external view returns (VaultInfo memory) {
        require(vaults[vaultAddress].vaultAddress != address(0), "Vault does not exist");
        return vaults[vaultAddress];
    }

    /**
     * @notice Check if address is a valid vault created by this factory
     * @param vaultAddress Address to check
     * @return True if valid vault
     */
    function isVault(address vaultAddress) external view returns (bool) {
        return vaults[vaultAddress].vaultAddress != address(0);
    }
}
