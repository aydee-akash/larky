import { KeyManager } from "../src/utils/keyManager";
import { initDB, getDB } from "../src/db";
import fs from "fs";
import path from "path";

async function verifyFoundation() {
    console.log("🏗️  Verifying Larky Foundation Layer...\n");

    // 1. Verify Identity Persistence
    console.log("1️⃣  Checking Identity Persistence...");
    const wallet1 = KeyManager.getAgentWallet();
    console.log(`   Run 1 Address: ${wallet1.address}`);
    
    // Simulate restart (re-read)
    const wallet2 = KeyManager.getAgentWallet();
    console.log(`   Run 2 Address: ${wallet2.address}`);

    if (wallet1.address === wallet2.address) {
        console.log("   ✅ PASSED: Identity is persistent.");
    } else {
        console.error("   ❌ FAILED: Identity changed! (Ephemeral Key detected)");
        process.exit(1);
    }

    // 2. Verify Database Persistence
    console.log("\n2️⃣  Checking Database Persistence...");
    await initDB();
    const db = await getDB();
    const testUser = `GTESTUSER${Date.now()}`;

    console.log(`   Inserting User: ${testUser}`);
    await db.run("INSERT INTO users (address, reputation) VALUES (?, ?)", [testUser, 100]);

    const result = await db.get("SELECT * FROM users WHERE address = ?", [testUser]);
    console.log("   Read Result:", result);

    if (result && result.address === testUser && result.reputation === 100) {
        console.log("   ✅ PASSED: Database Write/Read successful.");
    } else {
        console.error("   ❌ FAILED: Database Read mismatch.");
        process.exit(1);
    }

    console.log("\n✅✅ FOUNDATION VERIFICATION COMPLETE.");
}

verifyFoundation().catch(console.error);
