import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

interface DeploymentAddresses {
  network: string;
  domainToken: string;
  vaultFactory: string;
  fireblocksOperator: string;
  deployedAt: string;
}

async function main() {
  const [deployer] = await ethers.getSigners();
  const network = await ethers.provider.getNetwork();

  console.log("Deploying contracts to network:", network.name);
  console.log("Deploying contracts with account:", deployer.address);
  console.log("Account balance:", ethers.formatEther(await ethers.provider.getBalance(deployer.address)));

  // Deploy DomainToken
  console.log("\n📄 Deploying DomainToken...");
  const DomainTokenFactory = await ethers.getContractFactory("DomainToken");
  const domainToken = await DomainTokenFactory.deploy(deployer.address);
  await domainToken.waitForDeployment();
  const domainTokenAddress = await domainToken.getAddress();
  console.log("✅ DomainToken deployed to:", domainTokenAddress);

  // For testnet/local, we'll use the deployer as Fireblocks operator
  // In production, this should be replaced with actual Fireblocks wallet
  const fireblocksOperator = process.env.FIREBLOCKS_OPERATOR_ADDRESS || deployer.address;
  console.log("\n🔐 Fireblocks Operator:", fireblocksOperator);

  // Deploy VaultFactory
  console.log("\n🏭 Deploying VaultFactory...");
  const VaultFactoryContract = await ethers.getContractFactory("VaultFactory");
  const vaultFactory = await VaultFactoryContract.deploy(
    deployer.address,  // owner
    fireblocksOperator // Fireblocks operator
  );
  await vaultFactory.waitForDeployment();
  const vaultFactoryAddress = await vaultFactory.getAddress();
  console.log("✅ VaultFactory deployed to:", vaultFactoryAddress);

  // Authorize VaultFactory as minter for DomainToken
  console.log("\n🔑 Authorizing VaultFactory as DomainToken minter...");
  const authTx = await domainToken.setMinterAuthorization(vaultFactoryAddress, true);
  await authTx.wait();
  console.log("✅ VaultFactory authorized");

  // Save deployment addresses
  const deploymentInfo: DeploymentAddresses = {
    network: network.name,
    domainToken: domainTokenAddress,
    vaultFactory: vaultFactoryAddress,
    fireblocksOperator: fireblocksOperator,
    deployedAt: new Date().toISOString(),
  };

  const deploymentsDir = path.join(__dirname, "..", "deployments");
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir, { recursive: true });
  }

  const deploymentFile = path.join(deploymentsDir, `${network.name}.json`);
  fs.writeFileSync(deploymentFile, JSON.stringify(deploymentInfo, null, 2));

  console.log("\n📝 Deployment info saved to:", deploymentFile);
  console.log("\n✅ Deployment complete!");
  console.log("\n📋 Summary:");
  console.log("   Network:", network.name);
  console.log("   DomainToken:", domainTokenAddress);
  console.log("   VaultFactory:", vaultFactoryAddress);
  console.log("   Fireblocks Operator:", fireblocksOperator);

  // If on testnet, create a sample vault for testing
  if (network.name === "localhost" || network.name === "hardhat") {
    console.log("\n🧪 Creating test vault...");

    // Update KYC status for deployer
    const kycTx = await vaultFactory.updateKYCStatus(deployer.address, true);
    await kycTx.wait();
    console.log("✅ KYC verified for deployer");

    // Create test vault
    const fee = await vaultFactory.vaultCreationFee();
    const createVaultTx = await vaultFactory.createVault(
      "Test Institutional Vault",
      "A test vault for development",
      fireblocksOperator,
      2,  // threshold
      3,  // totalSigners
      { value: fee }
    );
    const receipt = await createVaultTx.wait();

    // Get vault address from event
    const event = receipt?.logs.find((log: any) => {
      try {
        return vaultFactory.interface.parseLog(log as any)?.name === "VaultCreated";
      } catch {
        return false;
      }
    });

    if (event) {
      const parsedEvent = vaultFactory.interface.parseLog(event as any);
      const vaultAddress = parsedEvent?.args[0];
      console.log("✅ Test vault created at:", vaultAddress);

      // Mint test domains
      console.log("\n🌐 Minting test domains...");
      const oneYearFromNow = Math.floor(Date.now() / 1000) + 365 * 24 * 60 * 60;

      await domainToken.mintDomain(
        deployer.address,
        "example.com",
        "com",
        oneYearFromNow,
        true,
        "ipfs://QmTest1"
      );
      console.log("✅ Minted: example.com");

      await domainToken.mintDomain(
        deployer.address,
        "test.eth",
        "eth",
        oneYearFromNow,
        false,
        "ipfs://QmTest2"
      );
      console.log("✅ Minted: test.eth");
    }
  }

  // Verification instructions
  if (network.name !== "localhost" && network.name !== "hardhat") {
    console.log("\n📌 To verify contracts on Etherscan, run:");
    console.log(`   npx hardhat verify --network ${network.name} ${domainTokenAddress} "${deployer.address}"`);
    console.log(`   npx hardhat verify --network ${network.name} ${vaultFactoryAddress} "${deployer.address}" "${fireblocksOperator}"`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
