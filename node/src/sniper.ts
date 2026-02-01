import { Client } from "@xmtp/xmtp-js";
import { Wallet } from "ethers";
import dotenv from "dotenv";
import { KeyManager } from "./utils/keyManager";
import { initDB } from "./db";
import { createQueue } from "./queue";

dotenv.config();

// Define Job Type
interface SnipeJob {
    pk: string;
    timestamp: number;
}

// Initialize Queue
const snipeQueue = createQueue<SnipeJob>("sniper-jobs");

// Process Jobs (The Worker)
snipeQueue.process(async (job) => {
    console.log(`⚙️  Worker: Processing Snipe for ${job.pk}...`);
    // Simulate complex work (e.g. constructing Soroban Tx, checking multiple DEXs)
    await new Promise(r => setTimeout(r, 500)); 
    console.log(`✅ Worker: Snipe Executed for ${job.pk}`);
});

async function startSniper() {
  console.log("🔫 Larky Agent: The Sniper is active...");

  const wallet = KeyManager.getAgentWallet();
  console.log(`🔑 Sniper Address: ${wallet.address}`);

  await initDB();

  const client = await Client.create(wallet, { env: "dev" });
  console.log("✅ Sniper Connected to XMTP");
  console.log("👀 Scanning for Alpha (Stellar Addresses)...");

  const stream = await client.conversations.streamAllMessages();

  for await (const message of stream) {
    if (message.senderAddress === client.address) continue;

    const stellarRegex = /G[A-Z0-9]{55}/g;
    const matches = message.content?.match(stellarRegex);

    if (matches && matches.length > 0) {
        matches.forEach(async (pk) => {
            console.log(`🚨 Listener: Detected ${pk}. Pushing to Queue...`);
            // PRODUCER: Just add to queue, don't await processing
            await snipeQueue.add({ pk, timestamp: Date.now() });
        });
    }
  }
}

startSniper().catch(console.error);
