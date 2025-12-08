import { expect } from "chai";
import { ethers } from "hardhat";
import { time, loadFixture } from "@nomicfoundation/hardhat-network-helpers";
import { InstitutionalVault, DomainToken } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("InstitutionalVault", function () {
  async function deployVaultFixture() {
    const [owner, admin, trader1, trader2, viewer, fireblocks, user] = await ethers.getSigners();

    // Deploy DomainToken
    const DomainTokenFactory = await ethers.getContractFactory("DomainToken");
    const domainToken = await DomainTokenFactory.deploy(owner.address);

    // Deploy InstitutionalVault
    const InstitutionalVaultFactory = await ethers.getContractFactory("InstitutionalVault");
    const vault = await InstitutionalVaultFactory.deploy(
      "Test Vault",
      "A test institutional vault",
      fireblocks.address,
      2,  // threshold: 2 of 3
      3,  // totalSigners: 3 (admin counts as 1)
      admin.address
    );

    // Mint test domains
    await domainToken.mintDomain(
      owner.address,
      "example.com",
      "com",
      Math.floor(Date.now() / 1000) + 365 * 24 * 60 * 60,  // 1 year from now
      true,  // ICANN compliant
      "ipfs://test-metadata"
    );

    await domainToken.mintDomain(
      owner.address,
      "test.eth",
      "eth",
      Math.floor(Date.now() / 1000) + 365 * 24 * 60 * 60,
      false,
      "ipfs://test-metadata-2"
    );

    return { vault, domainToken, owner, admin, trader1, trader2, viewer, fireblocks, user };
  }

  describe("Deployment", function () {
    it("Should set the correct vault parameters", async function () {
      const { vault, admin, fireblocks } = await loadFixture(deployVaultFixture);

      expect(await vault.vaultName()).to.equal("Test Vault");
      expect(await vault.approvalThreshold()).to.equal(2);
      expect(await vault.totalSigners()).to.equal(3);
      expect(await vault.fireblocks()).to.equal(fireblocks.address);
    });

    it("Should set admin as first member", async function () {
      const { vault, admin } = await loadFixture(deployVaultFixture);

      const Role = { NONE: 0, VIEWER: 1, TRADER: 2, ADMIN: 3 };
      expect(await vault.memberRoles(admin.address)).to.equal(Role.ADMIN);
    });

    it("Should revert with invalid threshold", async function () {
      const [owner, admin, fireblocks] = await ethers.getSigners();
      const InstitutionalVaultFactory = await ethers.getContractFactory("InstitutionalVault");

      await expect(
        InstitutionalVaultFactory.deploy(
          "Test", "Description", fireblocks.address, 0, 3, admin.address
        )
      ).to.be.revertedWith("Invalid threshold");

      await expect(
        InstitutionalVaultFactory.deploy(
          "Test", "Description", fireblocks.address, 4, 3, admin.address
        )
      ).to.be.revertedWith("Invalid threshold");
    });
  });

  describe("Member Management", function () {
    it("Should add members with different roles", async function () {
      const { vault, admin, trader1, viewer } = await loadFixture(deployVaultFixture);

      const Role = { NONE: 0, VIEWER: 1, TRADER: 2, ADMIN: 3 };

      await vault.connect(admin).addMember(trader1.address, Role.TRADER);
      expect(await vault.memberRoles(trader1.address)).to.equal(Role.TRADER);

      await vault.connect(admin).addMember(viewer.address, Role.VIEWER);
      expect(await vault.memberRoles(viewer.address)).to.equal(Role.VIEWER);
    });

    it("Should update total signers when adding traders", async function () {
      const { vault, admin, trader1 } = await loadFixture(deployVaultFixture);

      const Role = { NONE: 0, VIEWER: 1, TRADER: 2, ADMIN: 3 };
      const initialSigners = await vault.totalSigners();

      await vault.connect(admin).addMember(trader1.address, Role.TRADER);
      expect(await vault.totalSigners()).to.equal(initialSigners + 1n);
    });

    it("Should not update signers when adding viewers", async function () {
      const { vault, admin, viewer } = await loadFixture(deployVaultFixture);

      const Role = { NONE: 0, VIEWER: 1, TRADER: 2, ADMIN: 3 };
      const initialSigners = await vault.totalSigners();

      await vault.connect(admin).addMember(viewer.address, Role.VIEWER);
      expect(await vault.totalSigners()).to.equal(initialSigners);
    });

    it("Should remove members", async function () {
      const { vault, admin, trader1 } = await loadFixture(deployVaultFixture);

      const Role = { NONE: 0, VIEWER: 1, TRADER: 2, ADMIN: 3 };

      await vault.connect(admin).addMember(trader1.address, Role.TRADER);
      await vault.connect(admin).removeMember(trader1.address);

      expect(await vault.memberRoles(trader1.address)).to.equal(Role.NONE);
    });

    it("Should update member roles", async function () {
      const { vault, admin, trader1 } = await loadFixture(deployVaultFixture);

      const Role = { NONE: 0, VIEWER: 1, TRADER: 2, ADMIN: 3 };

      await vault.connect(admin).addMember(trader1.address, Role.VIEWER);
      await vault.connect(admin).updateMemberRole(trader1.address, Role.TRADER);

      expect(await vault.memberRoles(trader1.address)).to.equal(Role.TRADER);
    });

    it("Should revert when non-admin tries to add members", async function () {
      const { vault, trader1, viewer } = await loadFixture(deployVaultFixture);

      const Role = { NONE: 0, VIEWER: 1, TRADER: 2, ADMIN: 3 };

      await expect(
        vault.connect(trader1).addMember(viewer.address, Role.VIEWER)
      ).to.be.revertedWith("Admin only");
    });
  });

  describe("NFT Deposits", function () {
    it("Should deposit NFT into vault", async function () {
      const { vault, domainToken, owner, admin } = await loadFixture(deployVaultFixture);

      const Role = { NONE: 0, VIEWER: 1, TRADER: 2, ADMIN: 3 };

      // First, add owner as trader
      await vault.connect(admin).addMember(owner.address, Role.TRADER);

      // Approve vault to transfer NFT
      await domainToken.approve(vault.target, 1);

      // Deposit NFT
      await expect(vault.connect(owner).depositNFT(domainToken.target, 1))
        .to.emit(vault, "NFTDeposited")
        .withArgs(domainToken.target, 1, owner.address);

      // Verify ownership transferred to vault
      expect(await domainToken.ownerOf(1)).to.equal(vault.target);

      // Verify vault tracking
      expect(await vault.holdings(domainToken.target, 1)).to.equal(true);
    });

    it("Should revert when non-trader/admin tries to deposit", async function () {
      const { vault, domainToken, viewer } = await loadFixture(deployVaultFixture);

      const Role = { NONE: 0, VIEWER: 1, TRADER: 2, ADMIN: 3 };

      await expect(
        vault.connect(viewer).depositNFT(domainToken.target, 1)
      ).to.be.revertedWith("Trader or Admin only");
    });
  });

  describe("Withdrawal Proposals", function () {
    async function setupVaultWithNFT() {
      const fixture = await loadFixture(deployVaultFixture);
      const { vault, domainToken, owner, admin, trader1, trader2 } = fixture;

      const Role = { NONE: 0, VIEWER: 1, TRADER: 2, ADMIN: 3 };

      // Set up members
      await vault.connect(admin).addMember(owner.address, Role.TRADER);
      await vault.connect(admin).addMember(trader1.address, Role.TRADER);
      await vault.connect(admin).addMember(trader2.address, Role.TRADER);

      // Deposit NFT
      await domainToken.approve(vault.target, 1);
      await vault.connect(owner).depositNFT(domainToken.target, 1);

      return { ...fixture };
    }

    it("Should create withdrawal proposal", async function () {
      const { vault, domainToken, owner, user } = await setupVaultWithNFT();

      await expect(
        vault.connect(owner).proposeWithdrawal(domainToken.target, 1, user.address)
      )
        .to.emit(vault, "ProposalCreated")
        .withArgs(1, 0, owner.address);  // 0 = WITHDRAWAL type

      const proposal = await vault.getProposal(1);
      expect(proposal.proposer).to.equal(owner.address);
      expect(proposal.targetAddress).to.equal(user.address);
      expect(proposal.nftContract).to.equal(domainToken.target);
      expect(proposal.tokenId).to.equal(1);
    });

    it("Should approve proposal and auto-execute when threshold met", async function () {
      const { vault, domainToken, owner, trader1, trader2, user } = await setupVaultWithNFT();

      // Create proposal
      await vault.connect(owner).proposeWithdrawal(domainToken.target, 1, user.address);

      // First approval
      await vault.connect(trader1).approveProposal(1);

      // Check not executed yet (need 2 approvals)
      let proposal = await vault.getProposal(1);
      expect(proposal.status).to.equal(0);  // PENDING

      // Second approval - should auto-execute
      await expect(vault.connect(trader2).approveProposal(1))
        .to.emit(vault, "ProposalExecuted")
        .withArgs(1, trader2.address);

      // Verify NFT transferred
      expect(await domainToken.ownerOf(1)).to.equal(user.address);

      // Verify vault no longer tracks NFT
      expect(await vault.holdings(domainToken.target, 1)).to.equal(false);
    });

    it("Should prevent double approvals", async function () {
      const { vault, domainToken, owner, trader1, user } = await setupVaultWithNFT();

      await vault.connect(owner).proposeWithdrawal(domainToken.target, 1, user.address);
      await vault.connect(trader1).approveProposal(1);

      await expect(
        vault.connect(trader1).approveProposal(1)
      ).to.be.revertedWith("Already approved");
    });

    it("Should check if address has approved proposal", async function () {
      const { vault, domainToken, owner, trader1, user } = await setupVaultWithNFT();

      await vault.connect(owner).proposeWithdrawal(domainToken.target, 1, user.address);

      expect(await vault.hasApproved(1, trader1.address)).to.equal(false);

      await vault.connect(trader1).approveProposal(1);

      expect(await vault.hasApproved(1, trader1.address)).to.equal(true);
    });
  });

  describe("Vault Settings", function () {
    it("Should update vault settings", async function () {
      const { vault, admin } = await loadFixture(deployVaultFixture);

      const newThreshold = 2;
      const newDuration = 5 * 24 * 60 * 60;  // 5 days

      await vault.connect(admin).updateSettings(newThreshold, newDuration);

      expect(await vault.approvalThreshold()).to.equal(newThreshold);
      expect(await vault.proposalDuration()).to.equal(newDuration);
    });

    it("Should revert invalid settings", async function () {
      const { vault, admin } = await loadFixture(deployVaultFixture);

      await expect(
        vault.connect(admin).updateSettings(10, 1 * 24 * 60 * 60)  // threshold > signers
      ).to.be.revertedWith("Invalid threshold");
    });
  });

  describe("Pause/Unpause", function () {
    it("Should pause and unpause vault", async function () {
      const { vault, admin, domainToken, owner } = await loadFixture(deployVaultFixture);

      const Role = { NONE: 0, VIEWER: 1, TRADER: 2, ADMIN: 3 };
      await vault.connect(admin).addMember(owner.address, Role.TRADER);

      // Pause
      await vault.connect(admin).pause();

      // Should revert deposits when paused
      await domainToken.approve(vault.target, 1);
      await expect(
        vault.connect(owner).depositNFT(domainToken.target, 1)
      ).to.be.revertedWith("Pausable: paused");

      // Unpause
      await vault.connect(admin).unpause();

      // Should work after unpause
      await expect(vault.connect(owner).depositNFT(domainToken.target, 1))
        .to.not.be.reverted;
    });
  });

  describe("Emergency Withdrawal", function () {
    it("Should allow admin emergency withdrawal when paused", async function () {
      const { vault, domainToken, owner, admin, user } = await loadFixture(deployVaultFixture);

      const Role = { NONE: 0, VIEWER: 1, TRADER: 2, ADMIN: 3 };
      await vault.connect(admin).addMember(owner.address, Role.TRADER);

      // Deposit NFT
      await domainToken.approve(vault.target, 1);
      await vault.connect(owner).depositNFT(domainToken.target, 1);

      // Pause vault
      await vault.connect(admin).pause();

      // Emergency withdraw
      await expect(
        vault.connect(admin).emergencyWithdraw(domainToken.target, 1, user.address)
      )
        .to.emit(vault, "EmergencyWithdrawal")
        .withArgs(domainToken.target, 1, user.address);

      expect(await domainToken.ownerOf(1)).to.equal(user.address);
    });

    it("Should revert emergency withdrawal when not paused", async function () {
      const { vault, domainToken, owner, admin, user } = await loadFixture(deployVaultFixture);

      const Role = { NONE: 0, VIEWER: 1, TRADER: 2, ADMIN: 3 };
      await vault.connect(admin).addMember(owner.address, Role.TRADER);

      await domainToken.approve(vault.target, 1);
      await vault.connect(owner).depositNFT(domainToken.target, 1);

      await expect(
        vault.connect(admin).emergencyWithdraw(domainToken.target, 1, user.address)
      ).to.be.revertedWith("Pausable: not paused");
    });
  });
});
