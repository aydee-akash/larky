import { analyzeIntent } from './ai';
import dotenv from 'dotenv';
dotenv.config();

async function testAI() {
    console.log("🤖 Testing Llama 3.3 Integration...");
    
    // Test 1: Chat
    const chatResponse = await analyzeIntent("Hello, who are you?");
    console.log("[Test 1] Chat:", chatResponse);
    if (chatResponse.type !== "CHAT") throw new Error("Expected CHAT type");

    // Test 2: Gig Request
    const gigResponse = await analyzeIntent("I need someone to write a smart contract for 500 XLM");
    console.log("[Test 2] Gig:", gigResponse);
    if (gigResponse.type !== "GIG_REQUEST") throw new Error("Expected GIG_REQUEST type");
    if (!gigResponse.price || !gigResponse.title) throw new Error("Expected price and title");

    console.log("✅ AI Integration Test Passed!");
}

testAI().catch(e => {
    console.error("❌ Test Failed:", e);
    process.exit(1);
});
