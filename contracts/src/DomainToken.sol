// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Burnable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Counters.sol";

/**
 * @title DomainToken
 * @notice ERC721 token representing tokenized domain names
 * @dev Placeholder implementation for MVP - to be integrated with actual Interstellar domain protocol
 */
contract DomainToken is ERC721, ERC721URIStorage, ERC721Burnable, Ownable {
    using Counters for Counters.Counter;

    struct DomainMetadata {
        string domainName;
        string tld;  // Top-level domain (.com, .eth, etc.)
        address registrar;  // Original registrar address
        uint256 registeredAt;
        uint256 expiresAt;
        bool icannCompliant;
    }

    Counters.Counter private _tokenIdCounter;
    mapping(uint256 => DomainMetadata) public domainMetadata;
    mapping(string => uint256) public domainNameToTokenId;  // domain name => token ID
    mapping(address => bool) public authorizedMinters;

    event DomainTokenized(
        uint256 indexed tokenId,
        string domainName,
        string tld,
        address indexed owner,
        bool icannCompliant
    );
    event DomainExpired(uint256 indexed tokenId, string domainName);
    event MinterAuthorized(address indexed minter, bool authorized);

    modifier onlyAuthorizedMinter() {
        require(authorizedMinters[msg.sender] || msg.sender == owner(), "Not authorized to mint");
        _;
    }

    constructor(address initialOwner) ERC721("Interstellar Domain Token", "IDT") Ownable(initialOwner) {
        // Owner is automatically an authorized minter
        authorizedMinters[initialOwner] = true;
    }

    /**
     * @notice Mint a new domain token
     * @param to Owner address
     * @param domainName Domain name (e.g., "example.com")
     * @param tld Top-level domain
     * @param expiresAt Expiration timestamp
     * @param icannCompliant Whether domain is ICANN compliant
     * @param uri Token URI (metadata)
     * @return tokenId Minted token ID
     */
    function mintDomain(
        address to,
        string memory domainName,
        string memory tld,
        uint256 expiresAt,
        bool icannCompliant,
        string memory uri
    ) external onlyAuthorizedMinter returns (uint256 tokenId) {
        require(bytes(domainName).length > 0, "Domain name required");
        require(domainNameToTokenId[domainName] == 0, "Domain already tokenized");
        require(expiresAt > block.timestamp, "Invalid expiration");

        _tokenIdCounter.increment();
        tokenId = _tokenIdCounter.current();

        _safeMint(to, tokenId);
        _setTokenURI(tokenId, uri);

        domainMetadata[tokenId] = DomainMetadata({
            domainName: domainName,
            tld: tld,
            registrar: msg.sender,
            registeredAt: block.timestamp,
            expiresAt: expiresAt,
            icannCompliant: icannCompliant
        });

        domainNameToTokenId[domainName] = tokenId;

        emit DomainTokenized(tokenId, domainName, tld, to, icannCompliant);

        return tokenId;
    }

    /**
     * @notice Extend domain expiration
     * @param tokenId Token ID
     * @param newExpiresAt New expiration timestamp
     */
    function renewDomain(uint256 tokenId, uint256 newExpiresAt) external {
        require(_ownerOf(tokenId) == msg.sender, "Not domain owner");
        require(newExpiresAt > domainMetadata[tokenId].expiresAt, "Must extend expiration");

        domainMetadata[tokenId].expiresAt = newExpiresAt;
    }

    /**
     * @notice Authorize/deauthorize a minter
     * @param minter Minter address
     * @param authorized Authorization status
     */
    function setMinterAuthorization(address minter, bool authorized) external onlyOwner {
        require(minter != address(0), "Invalid minter address");
        authorizedMinters[minter] = authorized;
        emit MinterAuthorized(minter, authorized);
    }

    /**
     * @notice Check if domain is expired
     * @param tokenId Token ID
     * @return True if expired
     */
    function isExpired(uint256 tokenId) public view returns (bool) {
        require(_ownerOf(tokenId) != address(0), "Token does not exist");
        return block.timestamp > domainMetadata[tokenId].expiresAt;
    }

    /**
     * @notice Get domain metadata
     * @param tokenId Token ID
     * @return Domain metadata
     */
    function getDomainMetadata(uint256 tokenId) external view returns (DomainMetadata memory) {
        require(_ownerOf(tokenId) != address(0), "Token does not exist");
        return domainMetadata[tokenId];
    }

    /**
     * @notice Get token ID by domain name
     * @param domainName Domain name
     * @return Token ID (0 if not tokenized)
     */
    function getTokenIdByDomain(string memory domainName) external view returns (uint256) {
        return domainNameToTokenId[domainName];
    }

    /**
     * @notice Get total supply
     * @return Current token count
     */
    function totalSupply() external view returns (uint256) {
        return _tokenIdCounter.current();
    }

    // Override required functions
    function tokenURI(uint256 tokenId)
        public
        view
        override(ERC721, ERC721URIStorage)
        returns (string memory)
    {
        return super.tokenURI(tokenId);
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, ERC721URIStorage)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }

    function _update(address to, uint256 tokenId, address auth)
        internal
        override(ERC721)
        returns (address)
    {
        return super._update(to, tokenId, auth);
    }
}
