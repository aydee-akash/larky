import { createQueue } from "../src/queue";

interface TestJob {
    id: string;
    value: number;
}

async function verifyQueue() {
    console.log("⚙️  Verifying Larky Reliability Layer (Queues)...\n");

    const queue = createQueue<TestJob>("test-queue");
    let processed = false;

    // 1. Setup Worker
    queue.process(async (job) => {
        console.log(`   ⚙️  Worker received Job: ${job.id}`);
        await new Promise(r => setTimeout(r, 100)); // Simulate work
        if (job.value === 42) {
            console.log("   ✅ Worker processed correct value.");
            processed = true;
        }
    });

    // 2. Add Job
    console.log("   📥 Producer adding Job...");
    await queue.add({ id: "job-1", value: 42 });

    // 3. Wait for processing
    setTimeout(() => {
        if (processed) {
            console.log("\n✅✅ QUEUE VERIFICATION COMPLETE.");
            process.exit(0);
        } else {
            console.error("\n❌ FAILED: Job was not processed in time.");
            process.exit(1);
        }
    }, 2000);
}

verifyQueue().catch(console.error);
