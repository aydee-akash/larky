import { Wallet } from "ethers";
import { Keypair } from "@stellar/stellar-sdk";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const KEYSTORE_PATH = path.join(__dirname, "../../../agent_keystore.json");

export class KeyManager {
    static getAgentWallet() {
        // ... (Existing EVM logic) ...
        if (process.env.AGENT_PRIVATE_KEY) {
             return new Wallet(process.env.AGENT_PRIVATE_KEY);
        }
        
        let keystore: any = {};
        if (fs.existsSync(KEYSTORE_PATH)) {
            try {
                keystore = JSON.parse(fs.readFileSync(KEYSTORE_PATH, "utf8"));
            } catch (e) { console.error("Corrupted keystore"); }
        }

        if (keystore.privateKey) {
            return new Wallet(keystore.privateKey);
        }

        // Generate New EVM
        console.warn("Generating New Agent Identity (EVM)...");
        const wallet = Wallet.createRandom();
        
        // Save
        KeyManager.saveKeystore({ ...keystore, privateKey: wallet.privateKey, address: wallet.address });
        return wallet;
    }

    static getStellarKey(): Keypair {
        // 1. Env
        if (process.env.STELLAR_SECRET_KEY) {
            return Keypair.fromSecret(process.env.STELLAR_SECRET_KEY);
        }

        // 2. Keystore
        let keystore: any = {};
        if (fs.existsSync(KEYSTORE_PATH)) {
            try {
                keystore = JSON.parse(fs.readFileSync(KEYSTORE_PATH, "utf8"));
            } catch (e) {}
        }

        if (keystore.stellarSecret) {
            return Keypair.fromSecret(keystore.stellarSecret);
        }

        // 3. Generate New
        console.warn("Generating New Agent Identity (Stellar)...");
        const pair = Keypair.random();
        
        // Save
        KeyManager.saveKeystore({ ...keystore, stellarSecret: pair.secret(), stellarPublicKey: pair.publicKey() });
        return pair;
    }

    private static saveKeystore(data: any) {
        fs.writeFileSync(KEYSTORE_PATH, JSON.stringify(data, null, 2));
        console.log(`✅ KeyManager: Updated keystore at ${KEYSTORE_PATH}`);
    }
}
