// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title CollateralToken
 * @notice ERC-20 representation of domain NFT value for DeFi use
 * @dev Minted when NFTs deposited, burned when withdrawn. Used as collateral in Veda vaults.
 */
contract CollateralToken is ERC20, ERC20Burnable, Ownable {
    // Vault that this collateral token represents
    address public institutionalVault;

    // Mapping of authorized minters (vaults and strategy contracts)
    mapping(address => bool) public authorizedMinters;

    // Total NFT value backing this token (in USD, 18 decimals)
    uint256 public totalBackingValue;

    // Events
    event MinterAuthorized(address indexed minter, bool authorized);
    event BackingValueUpdated(uint256 newValue, uint256 timestamp);
    event CollateralMinted(address indexed to, uint256 amount, string reason);
    event CollateralBurned(address indexed from, uint256 amount, string reason);

    modifier onlyAuthorizedMinter() {
        require(authorizedMinters[msg.sender] || msg.sender == owner(), "Not authorized to mint");
        _;
    }

    /**
     * @notice Initialize collateral token
     * @param initialOwner Owner address
     * @param _institutionalVault Vault address this token represents
     * @param name Token name
     * @param symbol Token symbol
     */
    constructor(
        address initialOwner,
        address _institutionalVault,
        string memory name,
        string memory symbol
    ) ERC20(name, symbol) Ownable(initialOwner) {
        require(_institutionalVault != address(0), "Invalid vault");
        institutionalVault = _institutionalVault;
        authorizedMinters[_institutionalVault] = true;
    }

    /**
     * @notice Mint collateral tokens
     * @dev Called when NFTs are deposited to vault and valued
     * @param to Recipient address
     * @param amount Amount to mint (18 decimals)
     * @param reason Reason for minting (e.g., "NFT deposit")
     */
    function mintCollateral(address to, uint256 amount, string memory reason)
        external
        onlyAuthorizedMinter
    {
        require(to != address(0), "Invalid recipient");
        require(amount > 0, "Amount must be > 0");

        _mint(to, amount);
        totalBackingValue += amount;

        emit CollateralMinted(to, amount, reason);
        emit BackingValueUpdated(totalBackingValue, block.timestamp);
    }

    /**
     * @notice Burn collateral tokens
     * @dev Called when NFTs are withdrawn from vault
     * @param from Address to burn from
     * @param amount Amount to burn
     * @param reason Reason for burning (e.g., "NFT withdrawal")
     */
    function burnCollateral(address from, uint256 amount, string memory reason)
        external
        onlyAuthorizedMinter
    {
        require(from != address(0), "Invalid address");
        require(amount > 0, "Amount must be > 0");
        require(balanceOf(from) >= amount, "Insufficient balance");

        _burn(from, amount);
        totalBackingValue -= amount;

        emit CollateralBurned(from, amount, reason);
        emit BackingValueUpdated(totalBackingValue, block.timestamp);
    }

    /**
     * @notice Authorize/deauthorize a minter
     * @param minter Minter address
     * @param authorized Authorization status
     */
    function setMinterAuthorization(address minter, bool authorized) external onlyOwner {
        require(minter != address(0), "Invalid minter");
        authorizedMinters[minter] = authorized;
        emit MinterAuthorized(minter, authorized);
    }

    /**
     * @notice Update total backing value (for revaluation)
     * @param newValue New total backing value
     */
    function updateBackingValue(uint256 newValue) external onlyOwner {
        totalBackingValue = newValue;
        emit BackingValueUpdated(newValue, block.timestamp);
    }

    /**
     * @notice Get backing value per token
     * @return Value per token (18 decimals)
     */
    function getBackingValuePerToken() external view returns (uint256) {
        uint256 supply = totalSupply();
        if (supply == 0) return 0;
        return (totalBackingValue * 1e18) / supply;
    }

    /**
     * @notice Check if token is fully backed
     * @return True if total supply <= backing value
     */
    function isFullyBacked() external view returns (bool) {
        return totalSupply() <= totalBackingValue;
    }
}
