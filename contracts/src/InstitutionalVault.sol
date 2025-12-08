// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/token/ERC721/utils/ERC721Holder.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

/**
 * @title InstitutionalVault
 * @notice Institutional-grade vault for storing tokenized domain NFTs with RBAC and multi-sig
 * @dev Implements role-based access control and configurable multi-signature approval
 */
contract InstitutionalVault is ERC721Holder, ReentrancyGuard, Pausable {
    using ECDSA for bytes32;

    // Vault roles
    enum Role {
        NONE,
        VIEWER,   // Can view vault holdings
        TRADER,   // Can deposit, propose withdrawals, and approve
        ADMIN     // Can manage members, settings, and pause vault
    }

    // Proposal types
    enum ProposalType {
        WITHDRAWAL,
        TRANSFER,
        SETTINGS_CHANGE
    }

    // Proposal status
    enum ProposalStatus {
        PENDING,
        APPROVED,
        EXECUTED,
        REJECTED,
        EXPIRED
    }

    // Proposal structure
    struct Proposal {
        uint256 id;
        ProposalType proposalType;
        address proposer;
        address targetAddress;  // Withdrawal destination or transfer target
        address nftContract;    // NFT contract address
        uint256 tokenId;        // Token ID for NFT operations
        bytes data;             // Additional data for complex operations
        uint256 approvalsCount;
        uint256 createdAt;
        uint256 expiresAt;
        ProposalStatus status;
        mapping(address => bool) approvals;
    }

    // State variables
    string public vaultName;
    string public vaultDescription;
    address public fireblocks;  // Fireblocks MPC wallet address
    uint256 public approvalThreshold;  // Number of approvals required
    uint256 public totalSigners;       // Total number of eligible signers
    uint256 public proposalDuration;   // Duration for proposal validity (in seconds)
    uint256 public proposalCounter;

    mapping(address => Role) public memberRoles;
    mapping(uint256 => Proposal) public proposals;
    mapping(address => mapping(uint256 => bool)) public holdings; // nftContract => tokenId => exists

    address[] public members;
    address[] public nftContracts;  // List of NFT contracts with holdings

    // Events
    event VaultCreated(string name, address fireblocks, uint256 threshold, uint256 signers);
    event MemberAdded(address indexed member, Role role, address indexed addedBy);
    event MemberRemoved(address indexed member, address indexed removedBy);
    event MemberRoleUpdated(address indexed member, Role oldRole, Role newRole, address indexed updatedBy);
    event NFTDeposited(address indexed nftContract, uint256 indexed tokenId, address indexed depositor);
    event ProposalCreated(uint256 indexed proposalId, ProposalType proposalType, address indexed proposer);
    event ProposalApproved(uint256 indexed proposalId, address indexed approver, uint256 approvalsCount);
    event ProposalExecuted(uint256 indexed proposalId, address indexed executor);
    event ProposalRejected(uint256 indexed proposalId, address indexed rejector);
    event SettingsUpdated(uint256 newThreshold, uint256 newSigners, uint256 newDuration);
    event EmergencyWithdrawal(address indexed nftContract, uint256 indexed tokenId, address indexed to);

    // Modifiers
    modifier onlyRole(Role minRole) {
        require(uint256(memberRoles[msg.sender]) >= uint256(minRole), "Insufficient permissions");
        _;
    }

    modifier onlyAdmin() {
        require(memberRoles[msg.sender] == Role.ADMIN, "Admin only");
        _;
    }

    modifier onlyTraderOrAdmin() {
        require(
            memberRoles[msg.sender] == Role.TRADER || memberRoles[msg.sender] == Role.ADMIN,
            "Trader or Admin only"
        );
        _;
    }

    modifier validProposal(uint256 proposalId) {
        require(proposals[proposalId].id == proposalId, "Proposal does not exist");
        require(proposals[proposalId].status == ProposalStatus.PENDING, "Proposal not pending");
        require(block.timestamp <= proposals[proposalId].expiresAt, "Proposal expired");
        _;
    }

    /**
     * @notice Initialize the vault with configuration
     * @param _name Vault name
     * @param _description Vault description
     * @param _fireblocks Fireblocks MPC wallet address
     * @param _threshold Number of approvals required for proposals
     * @param _totalSigners Total number of signers
     * @param _admin Initial admin address
     */
    constructor(
        string memory _name,
        string memory _description,
        address _fireblocks,
        uint256 _threshold,
        uint256 _totalSigners,
        address _admin
    ) {
        require(_threshold > 0 && _threshold <= _totalSigners, "Invalid threshold");
        require(_admin != address(0), "Invalid admin address");
        require(_fireblocks != address(0), "Invalid Fireblocks address");

        vaultName = _name;
        vaultDescription = _description;
        fireblocks = _fireblocks;
        approvalThreshold = _threshold;
        totalSigners = _totalSigners;
        proposalDuration = 7 days;  // Default: 7 days

        // Set admin as first member
        memberRoles[_admin] = Role.ADMIN;
        members.push(_admin);

        emit VaultCreated(_name, _fireblocks, _threshold, _totalSigners);
        emit MemberAdded(_admin, Role.ADMIN, address(this));
    }

    /**
     * @notice Deposit NFT into vault
     * @param nftContract Address of NFT contract
     * @param tokenId Token ID to deposit
     */
    function depositNFT(address nftContract, uint256 tokenId) external onlyTraderOrAdmin whenNotPaused nonReentrant {
        require(nftContract != address(0), "Invalid NFT contract");
        require(!holdings[nftContract][tokenId], "NFT already in vault");

        // Transfer NFT from sender to vault
        IERC721(nftContract).safeTransferFrom(msg.sender, address(this), tokenId);

        holdings[nftContract][tokenId] = true;

        // Track NFT contract if first token from this contract
        bool contractExists = false;
        for (uint i = 0; i < nftContracts.length; i++) {
            if (nftContracts[i] == nftContract) {
                contractExists = true;
                break;
            }
        }
        if (!contractExists) {
            nftContracts.push(nftContract);
        }

        emit NFTDeposited(nftContract, tokenId, msg.sender);
    }

    /**
     * @notice Create proposal to withdraw NFT from vault
     * @param nftContract Address of NFT contract
     * @param tokenId Token ID to withdraw
     * @param to Destination address
     * @return proposalId ID of created proposal
     */
    function proposeWithdrawal(
        address nftContract,
        uint256 tokenId,
        address to
    ) external onlyTraderOrAdmin whenNotPaused returns (uint256 proposalId) {
        require(holdings[nftContract][tokenId], "NFT not in vault");
        require(to != address(0), "Invalid destination");

        proposalId = ++proposalCounter;
        Proposal storage proposal = proposals[proposalId];

        proposal.id = proposalId;
        proposal.proposalType = ProposalType.WITHDRAWAL;
        proposal.proposer = msg.sender;
        proposal.targetAddress = to;
        proposal.nftContract = nftContract;
        proposal.tokenId = tokenId;
        proposal.createdAt = block.timestamp;
        proposal.expiresAt = block.timestamp + proposalDuration;
        proposal.status = ProposalStatus.PENDING;
        proposal.approvalsCount = 0;

        emit ProposalCreated(proposalId, ProposalType.WITHDRAWAL, msg.sender);

        return proposalId;
    }

    /**
     * @notice Approve a pending proposal
     * @param proposalId ID of proposal to approve
     */
    function approveProposal(uint256 proposalId)
        external
        onlyTraderOrAdmin
        whenNotPaused
        validProposal(proposalId)
    {
        Proposal storage proposal = proposals[proposalId];
        require(!proposal.approvals[msg.sender], "Already approved");

        proposal.approvals[msg.sender] = true;
        proposal.approvalsCount++;

        emit ProposalApproved(proposalId, msg.sender, proposal.approvalsCount);

        // Auto-execute if threshold reached
        if (proposal.approvalsCount >= approvalThreshold) {
            _executeProposal(proposalId);
        }
    }

    /**
     * @notice Execute an approved proposal
     * @param proposalId ID of proposal to execute
     */
    function executeProposal(uint256 proposalId) external onlyTraderOrAdmin whenNotPaused {
        Proposal storage proposal = proposals[proposalId];
        require(proposal.status == ProposalStatus.PENDING, "Proposal not pending");
        require(proposal.approvalsCount >= approvalThreshold, "Insufficient approvals");
        require(block.timestamp <= proposal.expiresAt, "Proposal expired");

        _executeProposal(proposalId);
    }

    /**
     * @notice Internal function to execute proposal
     * @param proposalId ID of proposal
     */
    function _executeProposal(uint256 proposalId) internal nonReentrant {
        Proposal storage proposal = proposals[proposalId];
        proposal.status = ProposalStatus.EXECUTED;

        if (proposal.proposalType == ProposalType.WITHDRAWAL) {
            // Remove from holdings
            holdings[proposal.nftContract][proposal.tokenId] = false;

            // Transfer NFT to destination
            IERC721(proposal.nftContract).safeTransferFrom(
                address(this),
                proposal.targetAddress,
                proposal.tokenId
            );
        }

        emit ProposalExecuted(proposalId, msg.sender);
    }

    /**
     * @notice Add a member to the vault
     * @param member Address of member
     * @param role Role to assign
     */
    function addMember(address member, Role role) external onlyAdmin {
        require(member != address(0), "Invalid member address");
        require(memberRoles[member] == Role.NONE, "Member already exists");
        require(role != Role.NONE, "Invalid role");

        memberRoles[member] = role;
        members.push(member);

        // Update total signers if adding Trader or Admin
        if (role == Role.TRADER || role == Role.ADMIN) {
            totalSigners++;
        }

        emit MemberAdded(member, role, msg.sender);
    }

    /**
     * @notice Remove a member from the vault
     * @param member Address of member to remove
     */
    function removeMember(address member) external onlyAdmin {
        require(memberRoles[member] != Role.NONE, "Member does not exist");
        require(member != msg.sender, "Cannot remove yourself");

        Role oldRole = memberRoles[member];
        memberRoles[member] = Role.NONE;

        // Remove from members array
        for (uint i = 0; i < members.length; i++) {
            if (members[i] == member) {
                members[i] = members[members.length - 1];
                members.pop();
                break;
            }
        }

        // Update total signers if removing Trader or Admin
        if (oldRole == Role.TRADER || oldRole == Role.ADMIN) {
            totalSigners--;
            require(approvalThreshold <= totalSigners, "Threshold exceeds remaining signers");
        }

        emit MemberRemoved(member, msg.sender);
    }

    /**
     * @notice Update member role
     * @param member Address of member
     * @param newRole New role to assign
     */
    function updateMemberRole(address member, Role newRole) external onlyAdmin {
        require(memberRoles[member] != Role.NONE, "Member does not exist");
        require(newRole != Role.NONE, "Invalid role");

        Role oldRole = memberRoles[member];
        memberRoles[member] = newRole;

        // Update total signers count
        bool wasSignerOld = (oldRole == Role.TRADER || oldRole == Role.ADMIN);
        bool isSignerNew = (newRole == Role.TRADER || newRole == Role.ADMIN);

        if (wasSignerOld && !isSignerNew) {
            totalSigners--;
            require(approvalThreshold <= totalSigners, "Threshold exceeds remaining signers");
        } else if (!wasSignerOld && isSignerNew) {
            totalSigners++;
        }

        emit MemberRoleUpdated(member, oldRole, newRole, msg.sender);
    }

    /**
     * @notice Update vault settings
     * @param newThreshold New approval threshold
     * @param newDuration New proposal duration
     */
    function updateSettings(uint256 newThreshold, uint256 newDuration) external onlyAdmin {
        require(newThreshold > 0 && newThreshold <= totalSigners, "Invalid threshold");
        require(newDuration >= 1 hours && newDuration <= 30 days, "Invalid duration");

        approvalThreshold = newThreshold;
        proposalDuration = newDuration;

        emit SettingsUpdated(newThreshold, totalSigners, newDuration);
    }

    /**
     * @notice Pause vault operations
     */
    function pause() external onlyAdmin {
        _pause();
    }

    /**
     * @notice Unpause vault operations
     */
    function unpause() external onlyAdmin {
        _unpause();
    }

    /**
     * @notice Emergency withdrawal (admin only, requires pause)
     * @param nftContract NFT contract address
     * @param tokenId Token ID
     * @param to Destination address
     */
    function emergencyWithdraw(
        address nftContract,
        uint256 tokenId,
        address to
    ) external onlyAdmin whenPaused nonReentrant {
        require(holdings[nftContract][tokenId], "NFT not in vault");
        require(to != address(0), "Invalid destination");

        holdings[nftContract][tokenId] = false;
        IERC721(nftContract).safeTransferFrom(address(this), to, tokenId);

        emit EmergencyWithdrawal(nftContract, tokenId, to);
    }

    /**
     * @notice Get all members
     * @return Array of member addresses
     */
    function getMembers() external view returns (address[] memory) {
        return members;
    }

    /**
     * @notice Get all NFT contracts with holdings
     * @return Array of NFT contract addresses
     */
    function getNFTContracts() external view returns (address[] memory) {
        return nftContracts;
    }

    /**
     * @notice Check if proposal is approved by an address
     * @param proposalId Proposal ID
     * @param approver Address to check
     * @return True if approved
     */
    function hasApproved(uint256 proposalId, address approver) external view returns (bool) {
        return proposals[proposalId].approvals[approver];
    }

    /**
     * @notice Get proposal details
     * @param proposalId Proposal ID
     * @return Proposal details (excludes mapping)
     */
    function getProposal(uint256 proposalId) external view returns (
        ProposalType proposalType,
        address proposer,
        address targetAddress,
        address nftContract,
        uint256 tokenId,
        uint256 approvalsCount,
        uint256 createdAt,
        uint256 expiresAt,
        ProposalStatus status
    ) {
        Proposal storage proposal = proposals[proposalId];
        return (
            proposal.proposalType,
            proposal.proposer,
            proposal.targetAddress,
            proposal.nftContract,
            proposal.tokenId,
            proposal.approvalsCount,
            proposal.createdAt,
            proposal.expiresAt,
            proposal.status
        );
    }
}
