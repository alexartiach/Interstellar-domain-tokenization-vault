import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";
import { VaultFactory } from "../typechain-types";

describe("VaultFactory", function () {
  async function deployFactoryFixture() {
    const [owner, fireblocksOperator, user1, user2] = await ethers.getSigners();

    const VaultFactoryContract = await ethers.getContractFactory("VaultFactory");
    const factory = await VaultFactoryContract.deploy(owner.address, fireblocksOperator.address);

    return { factory, owner, fireblocksOperator, user1, user2 };
  }

  describe("Deployment", function () {
    it("Should set the correct owner and Fireblocks operator", async function () {
      const { factory, owner, fireblocksOperator } = await loadFixture(deployFactoryFixture);

      expect(await factory.owner()).to.equal(owner.address);
      expect(await factory.fireblocksOperator()).to.equal(fireblocksOperator.address);
    });

    it("Should set default parameters", async function () {
      const { factory } = await loadFixture(deployFactoryFixture);

      expect(await factory.vaultCreationFee()).to.equal(ethers.parseEther("0.1"));
      expect(await factory.minApprovalThreshold()).to.equal(1);
      expect(await factory.maxApprovalThreshold()).to.equal(10);
    });
  });

  describe("KYC Management", function () {
    it("Should update KYC status", async function () {
      const { factory, owner, user1 } = await loadFixture(deployFactoryFixture);

      await expect(factory.connect(owner).updateKYCStatus(user1.address, true))
        .to.emit(factory, "KYCStatusUpdated")
        .withArgs(user1.address, true, owner.address);

      expect(await factory.kycVerified(user1.address)).to.equal(true);
    });

    it("Should batch update KYC status", async function () {
      const { factory, owner, user1, user2 } = await loadFixture(deployFactoryFixture);

      const users = [user1.address, user2.address];
      const statuses = [true, false];

      await factory.connect(owner).batchUpdateKYCStatus(users, statuses);

      expect(await factory.kycVerified(user1.address)).to.equal(true);
      expect(await factory.kycVerified(user2.address)).to.equal(false);
    });

    it("Should revert batch update with mismatched arrays", async function () {
      const { factory, owner, user1, user2 } = await loadFixture(deployFactoryFixture);

      const users = [user1.address, user2.address];
      const statuses = [true];  // Mismatched length

      await expect(
        factory.connect(owner).batchUpdateKYCStatus(users, statuses)
      ).to.be.revertedWith("Length mismatch");
    });

    it("Should revert KYC update from non-owner", async function () {
      const { factory, user1, user2 } = await loadFixture(deployFactoryFixture);

      await expect(
        factory.connect(user1).updateKYCStatus(user2.address, true)
      ).to.be.revertedWithCustomError(factory, "OwnableUnauthorizedAccount");
    });
  });

  describe("Vault Creation", function () {
    async function setupKYCUser() {
      const fixture = await loadFixture(deployFactoryFixture);
      const { factory, owner, user1 } = fixture;

      // Verify user1
      await factory.connect(owner).updateKYCStatus(user1.address, true);

      return { ...fixture };
    }

    it("Should create a vault with valid parameters", async function () {
      const { factory, user1, fireblocksOperator } = await setupKYCUser();

      const fee = await factory.vaultCreationFee();

      const tx = await factory.connect(user1).createVault(
        "Test Vault",
        "A test vault",
        fireblocksOperator.address,
        2,  // threshold
        3,  // signers
        { value: fee }
      );

      const receipt = await tx.wait();
      const event = receipt?.logs.find(
        (log: any) => {
          try {
            return factory.interface.parseLog(log as any)?.name === "VaultCreated";
          } catch {
            return false;
          }
        }
      );

      expect(event).to.not.be.undefined;

      const vaultAddress = await factory.allVaults(0);
      const vaultInfo = await factory.getVaultInfo(vaultAddress);

      expect(vaultInfo.name).to.equal("Test Vault");
      expect(vaultInfo.creator).to.equal(user1.address);
      expect(vaultInfo.active).to.equal(true);
    });

    it("Should revert vault creation without KYC", async function () {
      const { factory, user1, fireblocksOperator } = await loadFixture(deployFactoryFixture);

      const fee = await factory.vaultCreationFee();

      await expect(
        factory.connect(user1).createVault(
          "Test Vault",
          "Description",
          fireblocksOperator.address,
          2,
          3,
          { value: fee }
        )
      ).to.be.revertedWith("KYC verification required");
    });

    it("Should revert with insufficient fee", async function () {
      const { factory, user1, fireblocksOperator } = await setupKYCUser();

      const insufficientFee = ethers.parseEther("0.05");

      await expect(
        factory.connect(user1).createVault(
          "Test Vault",
          "Description",
          fireblocksOperator.address,
          2,
          3,
          { value: insufficientFee }
        )
      ).to.be.revertedWith("Insufficient creation fee");
    });

    it("Should refund excess payment", async function () {
      const { factory, user1, fireblocksOperator } = await setupKYCUser();

      const fee = await factory.vaultCreationFee();
      const excessFee = fee + ethers.parseEther("0.5");

      const balanceBefore = await ethers.provider.getBalance(user1.address);

      const tx = await factory.connect(user1).createVault(
        "Test Vault",
        "Description",
        fireblocksOperator.address,
        2,
        3,
        { value: excessFee }
      );

      const receipt = await tx.wait();
      const gasUsed = receipt!.gasUsed * tx.gasPrice!;
      const balanceAfter = await ethers.provider.getBalance(user1.address);

      // Balance should be: balanceBefore - fee - gasUsed
      const expectedBalance = balanceBefore - fee - gasUsed;
      expect(balanceAfter).to.be.closeTo(expectedBalance, ethers.parseEther("0.001"));
    });

    it("Should track user vaults", async function () {
      const { factory, user1, fireblocksOperator } = await setupKYCUser();

      const fee = await factory.vaultCreationFee();

      // Create 2 vaults
      await factory.connect(user1).createVault(
        "Vault 1", "Desc 1", fireblocksOperator.address, 2, 3, { value: fee }
      );
      await factory.connect(user1).createVault(
        "Vault 2", "Desc 2", fireblocksOperator.address, 1, 2, { value: fee }
      );

      const userVaults = await factory.getUserVaults(user1.address);
      expect(userVaults.length).to.equal(2);
    });

    it("Should revert with invalid threshold", async function () {
      const { factory, user1, fireblocksOperator } = await setupKYCUser();

      const fee = await factory.vaultCreationFee();

      // Threshold higher than signers
      await expect(
        factory.connect(user1).createVault(
          "Test Vault",
          "Description",
          fireblocksOperator.address,
          5,  // threshold
          3,  // signers
          { value: fee }
        )
      ).to.be.revertedWith("Threshold exceeds signers");
    });
  });

  describe("Vault Deactivation", function () {
    async function createVault() {
      const fixture = await setupKYCUser();
      const { factory, user1, fireblocksOperator } = fixture;

      const fee = await factory.vaultCreationFee();
      await factory.connect(user1).createVault(
        "Test Vault",
        "Description",
        fireblocksOperator.address,
        2,
        3,
        { value: fee }
      );

      const vaultAddress = await factory.allVaults(0);

      return { ...fixture, vaultAddress };
    }

    async function setupKYCUser() {
      const fixture = await loadFixture(deployFactoryFixture);
      const { factory, owner, user1 } = fixture;
      await factory.connect(owner).updateKYCStatus(user1.address, true);
      return { ...fixture };
    }

    it("Should allow creator to deactivate vault", async function () {
      const { factory, user1, vaultAddress } = await createVault();

      await expect(factory.connect(user1).deactivateVault(vaultAddress))
        .to.emit(factory, "VaultDeactivated")
        .withArgs(vaultAddress, user1.address);

      const vaultInfo = await factory.getVaultInfo(vaultAddress);
      expect(vaultInfo.active).to.equal(false);
    });

    it("Should allow owner to deactivate any vault", async function () {
      const { factory, owner, vaultAddress } = await createVault();

      await factory.connect(owner).deactivateVault(vaultAddress);

      const vaultInfo = await factory.getVaultInfo(vaultAddress);
      expect(vaultInfo.active).to.equal(false);
    });

    it("Should revert deactivation by unauthorized user", async function () {
      const { factory, user2, vaultAddress } = await createVault();

      await expect(
        factory.connect(user2).deactivateVault(vaultAddress)
      ).to.be.revertedWith("Unauthorized");
    });
  });

  describe("Admin Functions", function () {
    it("Should update Fireblocks operator", async function () {
      const { factory, owner, user1 } = await loadFixture(deployFactoryFixture);

      await expect(factory.connect(owner).updateFireblocksOperator(user1.address))
        .to.emit(factory, "FireblocksOperatorUpdated");

      expect(await factory.fireblocksOperator()).to.equal(user1.address);
    });

    it("Should update vault creation fee", async function () {
      const { factory, owner } = await loadFixture(deployFactoryFixture);

      const newFee = ethers.parseEther("0.2");

      await expect(factory.connect(owner).updateVaultCreationFee(newFee))
        .to.emit(factory, "VaultCreationFeeUpdated")
        .withArgs(ethers.parseEther("0.1"), newFee);

      expect(await factory.vaultCreationFee()).to.equal(newFee);
    });

    it("Should update threshold limits", async function () {
      const { factory, owner } = await loadFixture(deployFactoryFixture);

      await factory.connect(owner).updateThresholdLimits(2, 15);

      expect(await factory.minApprovalThreshold()).to.equal(2);
      expect(await factory.maxApprovalThreshold()).to.equal(15);
    });

    it("Should pause and unpause factory", async function () {
      const { factory, owner, user1, fireblocksOperator } = await loadFixture(deployFactoryFixture);

      await factory.connect(owner).updateKYCStatus(user1.address, true);
      const fee = await factory.vaultCreationFee();

      await factory.connect(owner).pause();

      await expect(
        factory.connect(user1).createVault(
          "Test", "Desc", fireblocksOperator.address, 2, 3, { value: fee }
        )
      ).to.be.revertedWith("Pausable: paused");

      await factory.connect(owner).unpause();

      await expect(
        factory.connect(user1).createVault(
          "Test", "Desc", fireblocksOperator.address, 2, 3, { value: fee }
        )
      ).to.not.be.reverted;
    });

    it("Should withdraw fees", async function () {
      const { factory, owner, user1, fireblocksOperator } = await loadFixture(deployFactoryFixture);

      await factory.connect(owner).updateKYCStatus(user1.address, true);
      const fee = await factory.vaultCreationFee();

      // Create vault to accumulate fees
      await factory.connect(user1).createVault(
        "Test", "Desc", fireblocksOperator.address, 2, 3, { value: fee }
      );

      const balanceBefore = await ethers.provider.getBalance(owner.address);
      const factoryBalance = await ethers.provider.getBalance(factory.target);

      const tx = await factory.connect(owner).withdrawFees(owner.address);
      const receipt = await tx.wait();
      const gasUsed = receipt!.gasUsed * tx.gasPrice!;

      const balanceAfter = await ethers.provider.getBalance(owner.address);

      expect(balanceAfter).to.equal(balanceBefore + factoryBalance - gasUsed);
    });
  });

  describe("View Functions", function () {
    async function createMultipleVaults() {
      const fixture = await loadFixture(deployFactoryFixture);
      const { factory, owner, user1, user2, fireblocksOperator } = fixture;

      await factory.connect(owner).updateKYCStatus(user1.address, true);
      await factory.connect(owner).updateKYCStatus(user2.address, true);

      const fee = await factory.vaultCreationFee();

      await factory.connect(user1).createVault(
        "Vault 1", "Desc", fireblocksOperator.address, 2, 3, { value: fee }
      );
      await factory.connect(user2).createVault(
        "Vault 2", "Desc", fireblocksOperator.address, 1, 2, { value: fee }
      );

      return { ...fixture };
    }

    it("Should get total vaults count", async function () {
      const { factory } = await createMultipleVaults();

      expect(await factory.getTotalVaults()).to.equal(2);
    });

    it("Should get active vaults", async function () {
      const { factory, user1 } = await createMultipleVaults();

      const vault1 = await factory.allVaults(0);

      // Deactivate one vault
      await factory.connect(user1).deactivateVault(vault1);

      const activeVaults = await factory.getActiveVaults();
      expect(activeVaults.length).to.equal(1);
    });

    it("Should verify vault address", async function () {
      const { factory } = await createMultipleVaults();

      const vault1 = await factory.allVaults(0);
      const fakeAddress = ethers.Wallet.createRandom().address;

      expect(await factory.isVault(vault1)).to.equal(true);
      expect(await factory.isVault(fakeAddress)).to.equal(false);
    });
  });
});
