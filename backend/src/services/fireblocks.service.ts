import { Fireblocks, BasePath } from "@fireblocks/ts-sdk";
import * as fs from "fs";
import { logger } from "../config/logger";

/**
 * Fireblocks Service
 * Handles all interactions with Fireblocks MPC infrastructure
 */
class FireblocksService {
  private fireblocks: Fireblocks | null = null;
  private initialized: boolean = false;

  constructor() {
    this.initialize();
  }

  /**
   * Initialize Fireblocks SDK
   */
  private initialize() {
    try {
      const apiKey = process.env.FIREBLOCKS_API_KEY;
      const secretKeyPath = process.env.FIREBLOCKS_API_SECRET_PATH;
      const basePath = process.env.FIREBLOCKS_BASE_URL || BasePath.Sandbox;

      if (!apiKey || !secretKeyPath) {
        logger.warn("Fireblocks credentials not configured. Running in mock mode.");
        return;
      }

      if (!fs.existsSync(secretKeyPath)) {
        throw new Error(`Fireblocks secret key not found at: ${secretKeyPath}`);
      }

      const secretKey = fs.readFileSync(secretKeyPath, "utf8");

      this.fireblocks = new Fireblocks({
        apiKey,
        basePath,
        secretKey,
      });

      this.initialized = true;
      logger.info("✅ Fireblocks SDK initialized");
    } catch (error) {
      logger.error("❌ Failed to initialize Fireblocks SDK:", error);
      throw error;
    }
  }

  /**
   * Check if Fireblocks is initialized
   */
  isInitialized(): boolean {
    return this.initialized;
  }

  /**
   * Create a new vault for institutional custody
   * @param vaultName Name of the vault
   * @returns Vault ID
   */
  async createVault(vaultName: string): Promise<string> {
    if (!this.fireblocks) {
      // Mock mode for development
      logger.warn("Fireblocks not initialized. Returning mock vault ID.");
      return `mock-vault-${Date.now()}`;
    }

    try {
      const vault = await this.fireblocks.vaults.createVaultAccount({
        createVaultAccountRequest: {
          name: vaultName,
          hiddenOnUI: false,
          autoFuel: false,
        },
      });

      logger.info(`Created Fireblocks vault: ${vault.data.id}`);
      return vault.data.id;
    } catch (error) {
      logger.error("Failed to create Fireblocks vault:", error);
      throw new Error("Failed to create custody vault");
    }
  }

  /**
   * Create a wallet within a vault
   * @param vaultId Vault ID
   * @param assetId Asset ID (e.g., "ETH", "MATIC")
   * @returns Wallet address
   */
  async createWallet(vaultId: string, assetId: string = "ETH"): Promise<string> {
    if (!this.fireblocks) {
      logger.warn("Fireblocks not initialized. Returning mock wallet address.");
      return `0x${Math.random().toString(16).substr(2, 40)}`;
    }

    try {
      const wallet = await this.fireblocks.vaults.createVaultAccountAsset({
        vaultAccountId: vaultId,
        assetId,
      });

      const address = wallet.data.address || "";
      logger.info(`Created wallet for vault ${vaultId}: ${address}`);
      return address;
    } catch (error) {
      logger.error("Failed to create wallet:", error);
      throw new Error("Failed to create wallet");
    }
  }

  /**
   * Get vault details
   * @param vaultId Vault ID
   */
  async getVault(vaultId: string) {
    if (!this.fireblocks) {
      return {
        id: vaultId,
        name: "Mock Vault",
        assets: [],
      };
    }

    try {
      const vault = await this.fireblocks.vaults.getVaultAccountById({
        vaultAccountId: vaultId,
      });
      return vault.data;
    } catch (error) {
      logger.error("Failed to get vault:", error);
      throw new Error("Failed to retrieve vault details");
    }
  }

  /**
   * Create and sign a transaction
   * @param vaultId Source vault ID
   * @param to Destination address
   * @param assetId Asset ID
   * @param amount Amount to transfer
   * @returns Transaction ID
   */
  async createTransaction(
    vaultId: string,
    to: string,
    assetId: string = "ETH",
    amount: string = "0"
  ): Promise<string> {
    if (!this.fireblocks) {
      logger.warn("Fireblocks not initialized. Returning mock transaction ID.");
      return `mock-tx-${Date.now()}`;
    }

    try {
      const transaction = await this.fireblocks.transactions.createTransaction({
        transactionRequest: {
          source: {
            type: "VAULT_ACCOUNT",
            id: vaultId,
          },
          destination: {
            type: "ONE_TIME_ADDRESS",
            oneTimeAddress: {
              address: to,
            },
          },
          assetId,
          amount,
          note: "Interstellar Vault Transaction",
        },
      });

      logger.info(`Created transaction: ${transaction.data.id}`);
      return transaction.data.id || "";
    } catch (error) {
      logger.error("Failed to create transaction:", error);
      throw new Error("Failed to create transaction");
    }
  }

  /**
   * Get transaction status
   * @param txId Transaction ID
   */
  async getTransactionStatus(txId: string) {
    if (!this.fireblocks) {
      return {
        id: txId,
        status: "COMPLETED",
      };
    }

    try {
      const tx = await this.fireblocks.transactions.getTransaction({
        txId,
      });
      return tx.data;
    } catch (error) {
      logger.error("Failed to get transaction status:", error);
      throw new Error("Failed to get transaction status");
    }
  }

  /**
   * Set transaction authorization policy (TAP)
   * @param vaultId Vault ID
   * @param policy Policy configuration
   */
  async setAuthorizationPolicy(vaultId: string, policy: any) {
    if (!this.fireblocks) {
      logger.warn("Fireblocks not initialized. Skipping policy setup.");
      return;
    }

    // TAP configuration would go here
    // This is a placeholder for future implementation
    logger.info(`Setting authorization policy for vault ${vaultId}`);
  }

  /**
   * Raw contract call (for smart contract interactions)
   * @param vaultId Source vault
   * @param contractAddress Contract address
   * @param data Encoded function call data
   * @param assetId Asset ID (e.g., "ETH_TEST" for testnet)
   */
  async contractCall(
    vaultId: string,
    contractAddress: string,
    data: string,
    assetId: string = "ETH"
  ): Promise<string> {
    if (!this.fireblocks) {
      logger.warn("Fireblocks not initialized. Returning mock transaction ID.");
      return `mock-contract-call-${Date.now()}`;
    }

    try {
      const transaction = await this.fireblocks.transactions.createTransaction({
        transactionRequest: {
          source: {
            type: "VAULT_ACCOUNT",
            id: vaultId,
          },
          destination: {
            type: "ONE_TIME_ADDRESS",
            oneTimeAddress: {
              address: contractAddress,
            },
          },
          assetId,
          amount: "0",
          note: "Smart Contract Interaction",
          extraParameters: {
            contractCallData: data,
          },
        },
      });

      logger.info(`Created contract call transaction: ${transaction.data.id}`);
      return transaction.data.id || "";
    } catch (error) {
      logger.error("Failed to execute contract call:", error);
      throw new Error("Failed to execute contract call");
    }
  }
}

export default new FireblocksService();
