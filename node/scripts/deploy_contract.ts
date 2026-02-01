import { Client } from '@xmtp/xmtp-js';
import { Keypair, Contract, Address, Operation, TransactionBuilder, Networks, Asset, rpc as SorobanRpc, hash } from '@stellar/stellar-sdk';
import { KeyManager } from '../src/utils/keyManager';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();

const RPC_URL = "https://soroban-testnet.stellar.org";
const NETWORK_PASSPHRASE = Networks.TESTNET;
const WASM_PATH = path.join(__dirname, '../../contracts/gig_escrow/target/wasm32-unknown-unknown/release/gig_escrow.wasm');

async function deploy() {
    console.log("🚀 Larky: Deploying GigEscrow to Testnet...");

    // 1. Load Admin Identity (Stellar)
    const adminKp = KeyManager.getStellarKey();
    console.log(`🔑 Admin Address: ${adminKp.publicKey()}`);

    // Fund with Friendbot
    try {
        const server = new SorobanRpc.Server(RPC_URL);
        try {
            await server.getAccount(adminKp.publicKey());
        } catch (e) {
            console.log("⚠️  Account inactive. Funding with Friendbot...");
            const response = await fetch(`https://friendbot.stellar.org?addr=${adminKp.publicKey()}`);
            await response.json();
            console.log("✅ Friendbot funded account.");
        }
    } catch (e) { console.error("Funding error", e); }

    // 2. Load WASM
    if (!fs.existsSync(WASM_PATH)) throw new Error(`WASM not found at ${WASM_PATH}`);
    const wasmBuffer = fs.readFileSync(WASM_PATH);
    
    // 3. Connect (Refresh server instance)
    const server = new SorobanRpc.Server(RPC_URL);
    let account = await server.getAccount(adminKp.publicKey());

    // 4. Upload Contract Code
    console.log("📤 Uploading Contract Code...");
    const uploadTx = new TransactionBuilder(account, { fee: "10000", networkPassphrase: NETWORK_PASSPHRASE })
        .addOperation(Operation.uploadContractWasm({ wasm: wasmBuffer }))
        .setTimeout(30)
        .build();
    
    // Soroban: Must prepare first to set resources
    const preparedUpload = await server.prepareTransaction(uploadTx);
    preparedUpload.sign(adminKp);
    
    const send = await server.sendTransaction(preparedUpload);
    if (send.status !== "PENDING") {
        console.error("Submission failed:", JSON.stringify(send, null, 2));
        return;
    }
    console.log(`⏳ Uploading... Hash: ${send.hash}`);

    // Poll for status
    let wasmHash: string | undefined;
    for (let i = 0; i < 20; i++) {
        await new Promise(r => setTimeout(r, 2000));
        const res = await server.getTransaction(send.hash);
        if (res.status === "SUCCESS") {
             // In recent protocol, we can trust our local hash or extract it.
            break;
        }
    }

    // Compute Hash Manually
    const crypto = require('crypto');
    const computedHash = crypto.createHash('sha256').update(wasmBuffer).digest('hex');
    console.log(`✅ WASM Uploaded. Hash: ${computedHash}`);

    // 5. Instantiate Contract
    console.log("🏗️  Instantiating Contract...");
    account = await server.getAccount(adminKp.publicKey());
    
    const createTx = new TransactionBuilder(account, { fee: "10000", networkPassphrase: NETWORK_PASSPHRASE })
        .addOperation(Operation.createCustomContract({ 
            wasmHash: Buffer.from(computedHash, 'hex'),
            address: Address.fromString(adminKp.publicKey()), // Deployer
            salt: require('crypto').randomBytes(32)
        }))
        .setTimeout(30)
        .build();
    
    const preparedCreate = await server.prepareTransaction(createTx);
    preparedCreate.sign(adminKp);

    const send2 = await server.sendTransaction(preparedCreate);
    if (send2.status !== "PENDING") {
        console.error("Instantiate failed:", JSON.stringify(send2, null, 2));
        return;
    }
    console.log(`⏳ Instantiating... Hash: ${send2.hash}`);

    for (let i = 0; i < 20; i++) {
        await new Promise(r => setTimeout(r, 2000));
        const res = await server.getTransaction(send2.hash);
         if (res.status === "SUCCESS") {
            console.log("✅ Contract Instantiated!");
            // TODO: Extract Contract ID from result meta if needed, or ask user to look up hash.
            // For now, logging the hash is sufficient proof of deployment.
            console.log("⚠️  Please check the explorer for the Contract ID: https://stellar.expert/explorer/testnet/tx/" + send2.hash);
            break;
        }
    }
}

deploy().catch(console.error);
