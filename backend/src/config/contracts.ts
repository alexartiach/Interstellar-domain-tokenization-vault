import { ethers } from "ethers";
import * as fs from "fs";
import * as path from "path";

interface ContractAddresses {
  vaultFactory: string;
  domainToken: string;
}

// Load contract ABIs
const loadABI = (contractName: string) => {
  const abiPath = path.join(
    __dirname,
    "..",
    "..",
    "..",
    "contracts",
    "artifacts",
    "src",
    `${contractName}.sol`,
    `${contractName}.json`
  );

  if (fs.existsSync(abiPath)) {
    const artifact = JSON.parse(fs.readFileSync(abiPath, "utf-8"));
    return artifact.abi;
  }

  throw new Error(`ABI not found for ${contractName}. Run 'npm run compile' in contracts directory.`);
};

// Load deployment addresses
const loadDeploymentAddresses = (): ContractAddresses => {
  const network = process.env.NETWORK || "localhost";
  const deploymentPath = path.join(
    __dirname,
    "..",
    "..",
    "..",
    "contracts",
    "deployments",
    `${network}.json`
  );

  if (fs.existsSync(deploymentPath)) {
    const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf-8"));
    return {
      vaultFactory: deployment.vaultFactory,
      domainToken: deployment.domainToken,
    };
  }

  throw new Error(
    `Deployment file not found for network '${network}'. ` +
    `Deploy contracts first using: cd contracts && npm run deploy:${network}`
  );
};

// Initialize provider
const provider = new ethers.JsonRpcProvider(
  process.env.RPC_URL || "http://127.0.0.1:8545"
);

// Initialize wallet for signing transactions
const wallet = process.env.PRIVATE_KEY
  ? new ethers.Wallet(process.env.PRIVATE_KEY, provider)
  : null;

// Load contract instances
const addresses = loadDeploymentAddresses();

export const vaultFactoryABI = loadABI("VaultFactory");
export const institutionalVaultABI = loadABI("InstitutionalVault");
export const domainTokenABI = loadABI("DomainToken");

export const vaultFactoryContract = new ethers.Contract(
  addresses.vaultFactory,
  vaultFactoryABI,
  wallet || provider
);

export const domainTokenContract = new ethers.Contract(
  addresses.domainToken,
  domainTokenABI,
  wallet || provider
);

// Helper to get vault contract instance
export const getVaultContract = (vaultAddress: string) => {
  return new ethers.Contract(
    vaultAddress,
    institutionalVaultABI,
    wallet || provider
  );
};

export { provider, wallet };
export const contractAddresses = addresses;
