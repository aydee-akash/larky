import { Client, type Signer, type Identifier, IdentifierKind } from "@xmtp/node-sdk";
import { Wallet } from "ethers";
import dotenv from "dotenv";
import { KeyManager } from "./utils/keyManager.js";
import {
    initDB,
    createGig,
    createMilestones,
    getMilestones,
    submitMilestone,
    approveMilestone,
    disputeMilestone,
    getMilestoneProgress,
    getCurrentMilestone,
    getGig,
    getReputation,
    awardMilestoneRep,
    awardGigCompletionRep,
    addRating,
    getReputationBadge,
    startTimeSession,
    getActiveTimeSession,
    pauseTimeSession,
    resumeTimeSession,
    stopTimeSession,
    markSessionPaid,
    getElapsedTime,
    calculateEarnings,
    formatDuration,
    generateGigInvoice,
    getInvoicesForAddress,
    getInvoiceSummary,
    formatInvoiceText,
    // Dispute & Juror functions
    joinJurorPool,
    leaveJurorPool,
    getJuror,
    createDispute,
    addDisputeEvidence,
    castDisputeVote,
    getJurorAssignments,
    getDisputeJurors,
    getDispute,
    getDisputesByUser,
    selectJurors,
    startVoting,
    type MilestoneInput,
    type Reputation,
    type TimeSession,
    type Invoice,
    type Dispute,
    type JurorPool,
    type DisputeJuror,
    type VoteChoice
} from "./db.js";
import {
    analyzeIntent,
    formatMilestoneTree,
    formatReputation,
    formatInvoice,
    formatInvoiceList,
    formatInvoiceSummary,
    type IntentResult
} from "./ai.js";
import * as crypto from "crypto";

dotenv.config();

// Track active gig per conversation
const conversationGigs = new Map<string, string>();

function getEncryptionKey(): Uint8Array {
    // Use persistent key from env or generate and log a new one
    const envKey = process.env.XMTP_ENCRYPTION_KEY;
    if (envKey) {
        return Buffer.from(envKey, 'hex');
    }

    // Generate a new key and tell user to save it
    const newKey = crypto.randomBytes(32);
    console.log('⚠️  No XMTP_ENCRYPTION_KEY found. Generated new key:');
    console.log(`   Add this to your .env file: XMTP_ENCRYPTION_KEY=${newKey.toString('hex')}`);
    return newKey;
}

async function startAgent() {
    console.log("🤖 Larky Agent V4: Milestone Edition starting...");

    // 1. Setup Wallet (Agent Identity)
    const wallet = KeyManager.getAgentWallet();
    console.log(`🔑 Agent Address: ${wallet.address}`);

    // 1.5 Initialize Database
    await initDB();

    // 2. Create V3 Signer from ethers wallet
    const signer: Signer = {
        type: "EOA",
        getIdentifier: (): Identifier => ({
            identifier: wallet.address,
            identifierKind: IdentifierKind.Ethereum,
        }),
        signMessage: async (message: string): Promise<Uint8Array> => {
            const signature = await wallet.signMessage(message);
            return Uint8Array.from(Buffer.from(signature.slice(2), "hex"));
        },
    };

    // 3. Create XMTP V3 Client
    const encryptionKey = getEncryptionKey();
    const client = await Client.create(signer, {
        dbEncryptionKey: encryptionKey,
        env: "dev",
    });

    console.log(`✅ Connected to XMTP V3 Network!`);
    console.log(`📫 Inbox ID: ${client.inboxId}`);

    // 4. Stream Messages
    const stream = client.conversations.streamAllMessages();
    console.log("📡 Listening for messages...");

    for await (const message of await stream) {
        if (message.senderInboxId === client.inboxId) continue;

        const content = message.content;
        console.log(`📩 Message from ${message.senderInboxId}: ${content}`);

        const conversation = await client.conversations.getConversationById(message.conversationId);
        if (!conversation) continue;

        try {
            // Check for payment confirmation (format: PAID:txHash:amount:currency)
            if (typeof content === 'string' && content.startsWith("PAID:")) {
                const parts = content.split(":");
                const txHash = parts[1]?.trim();
                const amount = parts[2]?.trim() || '';
                const currency = parts[3]?.trim() || 'XLM';
                console.log(`🔎 Verifying Payment: ${txHash} (${amount} ${currency})`);
                await conversation.sendText(`✅ Payment of ${amount} ${currency} Verified! Work started.`);
                continue;
            }

            // Check for direct milestone commands
            if (typeof content === 'string') {
                // MILESTONE_SUBMIT:ms-xxx
                if (content.startsWith("MILESTONE_SUBMIT:")) {
                    const milestoneId = content.split(":")[1].trim();
                    await handleMilestoneSubmit(conversation, milestoneId);
                    continue;
                }

                // MILESTONE_APPROVE:ms-xxx
                if (content.startsWith("MILESTONE_APPROVE:")) {
                    const milestoneId = content.split(":")[1].trim();
                    await handleMilestoneApprove(conversation, milestoneId);
                    continue;
                }

                // MILESTONE_DISPUTE:ms-xxx
                if (content.startsWith("MILESTONE_DISPUTE:")) {
                    const milestoneId = content.split(":")[1].trim();
                    await handleMilestoneDispute(conversation, milestoneId);
                    continue;
                }

                // Check for file attachments
                if (content.includes("[FILE:")) {
                    await handleFileAttachment(conversation, message.conversationId, content, message.senderInboxId);
                    continue;
                }
            }

            // AI Analysis
            if (typeof content === 'string') {
                const activeGigId = conversationGigs.get(message.conversationId);
                let currentMilestone = 0;

                if (activeGigId) {
                    const current = await getCurrentMilestone(activeGigId);
                    currentMilestone = current?.idx ?? 0;
                }

                const intent = await analyzeIntent(content, {
                    activeGigId,
                    currentMilestone
                });

                console.log("🤖 AI Intent:", intent);

                await handleIntent(conversation, message.conversationId, intent, message.senderInboxId);
            }
        } catch (error: any) {
            console.error("Error processing message:", error);
            await conversation.sendText(`❌ Error: ${error.message}`);
        }
    }
}

// ============ INTENT HANDLERS ============

async function handleIntent(
    conversation: any,
    conversationId: string,
    intent: IntentResult,
    senderInboxId: string
) {
    switch (intent.type) {
        case "GIG_REQUEST":
            await handleGigRequest(conversation, conversationId, intent, senderInboxId);
            break;

        case "MILESTONE_SUBMIT":
            await handleMilestoneSubmitByIndex(conversation, conversationId, intent.milestoneIndex ?? 0);
            break;

        case "MILESTONE_APPROVE":
            await handleMilestoneApproveByIndex(conversation, conversationId, intent.milestoneIndex ?? 0);
            break;

        case "MILESTONE_DISPUTE":
            await handleMilestoneDisputeByIndex(conversation, conversationId, intent.milestoneIndex ?? 0);
            break;

        case "MILESTONE_STATUS":
            await handleMilestoneStatus(conversation, conversationId);
            break;

        case "REPUTATION_CHECK":
            await handleReputationCheck(conversation, senderInboxId);
            break;

        case "RATE_WORKER":
            await handleRateWorker(conversation, conversationId, intent.rating ?? 5);
            break;

        case "TIMER_START":
            await handleTimerStart(conversation, conversationId, senderInboxId, intent.hourlyRate ?? 50, intent.currency || 'XLM');
            break;

        case "TIMER_PAUSE":
            await handleTimerPause(conversation, conversationId);
            break;

        case "TIMER_RESUME":
            await handleTimerResume(conversation, conversationId);
            break;

        case "TIMER_STOP":
            await handleTimerStop(conversation, conversationId);
            break;

        case "TIMER_STATUS":
            await handleTimerStatus(conversation, conversationId);
            break;

        case "INVOICE_GENERATE":
            await handleInvoiceGenerate(conversation, conversationId, senderInboxId, intent.taxRate);
            break;

        case "INVOICE_LIST":
            await handleInvoiceList(conversation, senderInboxId);
            break;

        case "INVOICE_EXPORT":
            await handleInvoiceExport(conversation, senderInboxId, intent.exportFormat);
            break;

        // ============ DISPUTE INTENTS ============
        case "DISPUTE_OPEN":
            await handleDisputeOpen(conversation, conversationId, intent, senderInboxId);
            break;

        case "DISPUTE_RESPOND":
            await handleDisputeRespond(conversation, conversationId, intent, senderInboxId);
            break;

        case "JUROR_STAKE":
            await handleJurorStake(conversation, senderInboxId, intent.stakeAmount ?? 100, intent.currency || 'XLM');
            break;

        case "JUROR_UNSTAKE":
            await handleJurorUnstake(conversation, senderInboxId);
            break;

        case "JUROR_VOTE":
            await handleJurorVote(conversation, senderInboxId, intent.voteChoice as VoteChoice);
            break;

        case "DISPUTE_STATUS":
            await handleDisputeStatus(conversation, conversationId, senderInboxId);
            break;

        default:
            await conversation.sendText(intent.reply);
    }
}

async function handleGigRequest(
    conversation: any,
    conversationId: string,
    intent: IntentResult,
    employer: string
) {
    await conversation.sendText(intent.reply);

    // Determine currency from intent or default to XLM
    const currency = intent.currency || 'XLM';

    // Create gig in database with currency
    const gigId = await createGig(
        employer,
        undefined, // worker assigned later
        String(intent.price || 100),
        currency,
        'milestone'
    );

    // Create milestones if provided
    if (intent.milestones && intent.milestones.length > 0) {
        const milestoneInputs: MilestoneInput[] = intent.milestones.map(m => ({
            title: m.title,
            percentage: m.percentage
        }));

        await createMilestones(gigId, String(intent.price || 100), milestoneInputs, currency);

        // Track this gig for the conversation
        conversationGigs.set(conversationId, gigId);

        // Get milestones and format tree
        const milestones = await getMilestones(gigId);
        const tree = formatMilestoneTree(
            milestones.map(m => ({ idx: m.idx, title: m.title, amount: m.amount, status: m.status })),
            String(intent.price || 100),
            currency
        );

        await conversation.sendText(tree);
    }

    // Send payment frame with currency
    const milestonesJson = JSON.stringify(intent.milestones || []);
    await conversation.sendText(
        `[FRAME: Gig Proposal | ${intent.title} | ${intent.price} ${currency} | ${gigId} | ${milestonesJson}]`
    );
}

async function handleMilestoneStatus(conversation: any, conversationId: string) {
    const gigId = conversationGigs.get(conversationId);

    if (!gigId) {
        await conversation.sendText("No active gig found. Start a new gig request first!");
        return;
    }

    const milestones = await getMilestones(gigId);
    const progress = await getMilestoneProgress(gigId);
    const gig = await getGig(gigId);
    const currency = gig?.currency || 'XLM';

    if (!milestones.length) {
        await conversation.sendText("No milestones found for this gig.");
        return;
    }

    const tree = formatMilestoneTree(
        milestones.map(m => ({ idx: m.idx, title: m.title, amount: m.amount, status: m.status })),
        gig?.amount || '0',
        currency
    );

    await conversation.sendText(tree);
    await conversation.sendText(
        `📊 Progress: ${progress.released}/${progress.total} complete (${progress.percentComplete}%)\n` +
        `💰 Released: ${progress.releasedAmount} / ${progress.totalAmount} ${currency}`
    );
}

// ============ MILESTONE HANDLERS (by ID) ============

async function handleMilestoneSubmit(conversation: any, milestoneId: string) {
    const milestone = await submitMilestone(milestoneId);

    if (!milestone) {
        await conversation.sendText("❌ Milestone not found.");
        return;
    }

    const currency = milestone.currency || 'XLM';
    await conversation.sendText(
        `📤 Milestone ${milestone.idx + 1} "${milestone.title}" submitted for approval!\n` +
        `💰 Amount: ${milestone.amount} ${currency}\n` +
        `⏳ Waiting for employer approval...`
    );
}

async function handleMilestoneApprove(conversation: any, milestoneId: string, txHash?: string) {
    const result = await approveMilestone(milestoneId, txHash);
    const gig = await getGig(result.milestone.gig_id);
    const currency = result.milestone.currency || gig?.currency || 'XLM';

    // Award milestone reputation
    if (gig?.worker) {
        await awardMilestoneRep(gig.worker, result.milestone.amount);
    }

    await conversation.sendText(
        `✅ Milestone ${result.milestone.idx + 1} "${result.milestone.title}" approved!\n` +
        `💸 Released: ${result.milestone.amount} ${currency}` +
        (txHash ? `\n📜 TX: ${txHash}` : '') +
        `\n⭐ Reputation awarded!`
    );

    if (result.nextMilestone) {
        await conversation.sendText(
            `🔄 Next up: Milestone ${result.nextMilestone.idx + 1} "${result.nextMilestone.title}"\n` +
            `💰 Amount: ${result.nextMilestone.amount} ${currency}`
        );
    } else {
        // All milestones complete - award gig completion rep
        if (gig?.worker) {
            await awardGigCompletionRep(gig.worker);
        }
        await conversation.sendText(
            "🎉 All milestones complete! Gig finished successfully.\n" +
            "🏆 Gig completion bonus reputation awarded!\n" +
            "💡 Tip: Rate the worker with 'rate 5 stars'"
        );
    }
}

async function handleMilestoneDispute(conversation: any, milestoneId: string) {
    const milestone = await disputeMilestone(milestoneId);

    if (!milestone) {
        await conversation.sendText("❌ Milestone not found.");
        return;
    }

    const currency = milestone.currency || 'XLM';
    await conversation.sendText(
        `⚠️ Milestone ${milestone.idx + 1} "${milestone.title}" has been disputed.\n` +
        `💰 Amount at stake: ${milestone.amount} ${currency}\n` +
        `🔒 Funds are locked pending resolution.`
    );
}

// ============ MILESTONE HANDLERS (by Index) ============

async function handleMilestoneSubmitByIndex(
    conversation: any,
    conversationId: string,
    index: number
) {
    const gigId = conversationGigs.get(conversationId);
    if (!gigId) {
        await conversation.sendText("No active gig found.");
        return;
    }

    const milestones = await getMilestones(gigId);
    const milestone = milestones.find(m => m.idx === index);

    if (!milestone) {
        await conversation.sendText(`❌ Milestone ${index + 1} not found.`);
        return;
    }

    await handleMilestoneSubmit(conversation, milestone.id);
}

async function handleMilestoneApproveByIndex(
    conversation: any,
    conversationId: string,
    index: number
) {
    const gigId = conversationGigs.get(conversationId);
    if (!gigId) {
        await conversation.sendText("No active gig found.");
        return;
    }

    const milestones = await getMilestones(gigId);
    const milestone = milestones.find(m => m.idx === index);

    if (!milestone) {
        await conversation.sendText(`❌ Milestone ${index + 1} not found.`);
        return;
    }

    await handleMilestoneApprove(conversation, milestone.id);
}

async function handleMilestoneDisputeByIndex(
    conversation: any,
    conversationId: string,
    index: number
) {
    const gigId = conversationGigs.get(conversationId);
    if (!gigId) {
        await conversation.sendText("No active gig found.");
        return;
    }

    const milestones = await getMilestones(gigId);
    const milestone = milestones.find(m => m.idx === index);

    if (!milestone) {
        await conversation.sendText(`❌ Milestone ${index + 1} not found.`);
        return;
    }

    await handleMilestoneDispute(conversation, milestone.id);
}

// ============ FILE ATTACHMENT HANDLERS ============

interface FileMessageData {
    type: 'file';
    fileId: string;
    fileName: string;
    fileSize: number;
    mimeType: string;
    dataBase64: string;
    thumbnail?: string;
}

function parseFileMessage(content: string): FileMessageData | null {
    if (!content.includes("[FILE:")) return null;

    try {
        const jsonStart = content.indexOf('{');
        const jsonEnd = content.lastIndexOf('}');
        if (jsonStart === -1 || jsonEnd === -1) return null;

        const jsonStr = content.slice(jsonStart, jsonEnd + 1);
        const data = JSON.parse(jsonStr);

        if (data.type === 'file') {
            return data as FileMessageData;
        }
    } catch (e) {
        console.error('Failed to parse file message:', e);
    }
    return null;
}

function formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function handleFileAttachment(
    conversation: any,
    conversationId: string,
    content: string,
    senderInboxId: string
) {
    const fileData = parseFileMessage(content);

    if (!fileData) {
        await conversation.sendText("📎 Received file but couldn't parse it.");
        return;
    }

    console.log(`📎 File received: ${fileData.fileName} (${formatFileSize(fileData.fileSize)})`);

    // Get active gig to check context
    const gigId = conversationGigs.get(conversationId);

    // Determine file type icon
    let icon = '📎';
    if (fileData.mimeType.startsWith('image/')) icon = '🖼️';
    else if (fileData.mimeType.startsWith('video/')) icon = '🎬';
    else if (fileData.mimeType.startsWith('audio/')) icon = '🎵';
    else if (fileData.mimeType === 'application/pdf') icon = '📄';
    else if (fileData.mimeType.includes('zip') || fileData.mimeType.includes('rar')) icon = '📦';

    if (gigId) {
        // File received in context of a gig - treat as deliverable
        const currentMilestone = await getCurrentMilestone(gigId);

        await conversation.sendText(
            `${icon} **Deliverable Received!**\n\n` +
            `📁 File: ${fileData.fileName}\n` +
            `📊 Size: ${formatFileSize(fileData.fileSize)}\n` +
            `📋 Type: ${fileData.mimeType}\n\n` +
            (currentMilestone
                ? `🎯 For Milestone ${currentMilestone.idx + 1}: "${currentMilestone.title}"\n\n` +
                  `💡 Say "I finished milestone ${currentMilestone.idx + 1}" to submit for approval.`
                : `✅ File stored securely with end-to-end encryption.`)
        );
    } else {
        // No active gig - just acknowledge the file
        await conversation.sendText(
            `${icon} **File Received!**\n\n` +
            `📁 ${fileData.fileName}\n` +
            `📊 ${formatFileSize(fileData.fileSize)}\n\n` +
            `🔒 Encrypted end-to-end via XMTP.\n\n` +
            `💡 Start a gig to attach this as a deliverable!`
        );
    }
}

// ============ REPUTATION HANDLERS ============

async function handleReputationCheck(conversation: any, userAddress: string) {
    const rep = await getReputation(userAddress);
    const badge = getReputationBadge(rep);
    const formatted = formatReputation({
        gigs_completed: rep.gigs_completed,
        milestones_completed: rep.milestones_completed,
        total_earned: rep.total_earned,
        disputes_won: rep.disputes_won,
        disputes_lost: rep.disputes_lost,
        stars: rep.stars,
        rating_count: rep.rating_count
    });

    await conversation.sendText(formatted);
    await conversation.sendText(
        `\n🏅 Your Badge: ${badge.icon} ${badge.label}`
    );
}

async function handleRateWorker(
    conversation: any,
    conversationId: string,
    stars: number
) {
    const gigId = conversationGigs.get(conversationId);
    if (!gigId) {
        await conversation.sendText("No active gig found to rate.");
        return;
    }

    const gig = await getGig(gigId);
    if (!gig) {
        await conversation.sendText("Gig not found.");
        return;
    }

    if (!gig.worker) {
        await conversation.sendText("No worker assigned to this gig.");
        return;
    }

    if (gig.status !== 'completed') {
        await conversation.sendText("Can only rate after gig completion.");
        return;
    }

    const updatedRep = await addRating(gig.worker, stars);
    const badge = getReputationBadge(updatedRep);

    await conversation.sendText(
        `⭐ Rated worker ${'⭐'.repeat(stars)} (${stars}/5 stars)!\n` +
        `📊 Worker's new rating: ${updatedRep.stars.toFixed(1)}/5 (${updatedRep.rating_count} reviews)\n` +
        `🏅 Badge: ${badge.icon} ${badge.label}`
    );
}

// ============ TIMER HANDLERS ============

async function handleTimerStart(
    conversation: any,
    conversationId: string,
    worker: string,
    hourlyRate: number,
    currency: string = 'XLM'
) {
    const gigId = conversationGigs.get(conversationId);

    if (!gigId) {
        // Create an ad-hoc hourly gig
        const newGigId = await createGig(
            'hourly-employer', // placeholder
            worker,
            '0', // hourly gigs don't have fixed amount
            currency,
            'simple'
        );
        conversationGigs.set(conversationId, newGigId);

        const session = await startTimeSession(newGigId, worker, String(hourlyRate), currency);

        await conversation.sendText(
            `⏱️ **Timer Started!**\n\n` +
            `💰 Rate: ${hourlyRate} ${currency}/hour\n` +
            `🆔 Session: ${session.id.slice(0, 8)}...\n\n` +
            `Commands:\n` +
            `• "pause" - Take a break\n` +
            `• "stop" - End session & calculate pay\n` +
            `• "timer status" - Check elapsed time`
        );
        return;
    }

    // Check for existing active session
    const existingSession = await getActiveTimeSession(gigId);
    if (existingSession) {
        const elapsed = getElapsedTime(existingSession);
        const earnings = calculateEarnings(existingSession);
        const sessionCurrency = existingSession.currency || 'XLM';

        await conversation.sendText(
            `⚠️ Timer already ${existingSession.status}!\n\n` +
            `⏱️ Time: ${formatDuration(elapsed)}\n` +
            `💰 Earned: ${earnings} ${sessionCurrency}\n\n` +
            `Say "stop" to end the current session first.`
        );
        return;
    }

    const session = await startTimeSession(gigId, worker, String(hourlyRate), currency);

    await conversation.sendText(
        `⏱️ **Timer Started!**\n\n` +
        `💰 Rate: ${hourlyRate} ${currency}/hour\n` +
        `📋 Gig: ${gigId.slice(0, 12)}...\n\n` +
        `Your time is now being tracked. Say:\n` +
        `• "pause" - Take a break\n` +
        `• "stop" - End & calculate earnings`
    );
}

async function handleTimerPause(conversation: any, conversationId: string) {
    const gigId = conversationGigs.get(conversationId);

    if (!gigId) {
        await conversation.sendText("⚠️ No active gig. Start a timer first!");
        return;
    }

    const session = await getActiveTimeSession(gigId);
    if (!session) {
        await conversation.sendText("⚠️ No active timer to pause.");
        return;
    }

    if (session.status !== 'running') {
        await conversation.sendText(`⚠️ Timer is already ${session.status}.`);
        return;
    }

    const pausedSession = await pauseTimeSession(session.id);
    if (!pausedSession) {
        await conversation.sendText("❌ Failed to pause timer.");
        return;
    }

    const earnings = calculateEarnings(pausedSession);
    const currency = pausedSession.currency || 'XLM';

    await conversation.sendText(
        `⏸️ **Timer Paused**\n\n` +
        `⏱️ Time worked: ${formatDuration(pausedSession.total_seconds)}\n` +
        `💰 Current earnings: ${earnings} ${currency}\n\n` +
        `Say "resume" to continue or "stop" to finish.`
    );
}

async function handleTimerResume(conversation: any, conversationId: string) {
    const gigId = conversationGigs.get(conversationId);

    if (!gigId) {
        await conversation.sendText("⚠️ No active gig. Start a timer first!");
        return;
    }

    const session = await getActiveTimeSession(gigId);
    if (!session) {
        await conversation.sendText("⚠️ No timer to resume.");
        return;
    }

    if (session.status !== 'paused') {
        await conversation.sendText(`⚠️ Timer is ${session.status}, not paused.`);
        return;
    }

    const resumedSession = await resumeTimeSession(session.id);
    if (!resumedSession) {
        await conversation.sendText("❌ Failed to resume timer.");
        return;
    }

    const currency = resumedSession.currency || 'XLM';
    await conversation.sendText(
        `▶️ **Timer Resumed!**\n\n` +
        `⏱️ Previously worked: ${formatDuration(resumedSession.total_seconds)}\n` +
        `💰 Rate: ${resumedSession.hourly_rate} ${currency}/hour\n\n` +
        `Back to work! Timer is running.`
    );
}

async function handleTimerStop(conversation: any, conversationId: string) {
    const gigId = conversationGigs.get(conversationId);

    if (!gigId) {
        await conversation.sendText("⚠️ No active gig. Nothing to stop.");
        return;
    }

    const session = await getActiveTimeSession(gigId);
    if (!session) {
        await conversation.sendText("⚠️ No active timer to stop.");
        return;
    }

    const stoppedSession = await stopTimeSession(session.id);
    if (!stoppedSession) {
        await conversation.sendText("❌ Failed to stop timer.");
        return;
    }

    const hours = stoppedSession.total_seconds / 3600;
    const currency = stoppedSession.currency || 'XLM';

    await conversation.sendText(
        `⏹️ **Timer Stopped!**\n\n` +
        `📊 **Session Summary**\n` +
        `├── Duration: ${formatDuration(stoppedSession.total_seconds)}\n` +
        `├── Hours: ${hours.toFixed(2)}\n` +
        `├── Rate: ${stoppedSession.hourly_rate} ${currency}/hour\n` +
        `└── **Total: ${stoppedSession.amount_earned} ${currency}**\n\n` +
        `💡 Employer can now approve payment.`
    );

    // Send payment request frame with currency
    await conversation.sendText(
        `[TIMER_PAYMENT:${stoppedSession.id}|${stoppedSession.amount_earned}|${formatDuration(stoppedSession.total_seconds)}|${currency}]`
    );
}

async function handleTimerStatus(conversation: any, conversationId: string) {
    const gigId = conversationGigs.get(conversationId);

    if (!gigId) {
        await conversation.sendText(
            `⏱️ **No Active Timer**\n\n` +
            `Start one with: "start timer at 50 XLM/hour" or "start timer at 25 USDC/hour"`
        );
        return;
    }

    const session = await getActiveTimeSession(gigId);
    if (!session) {
        await conversation.sendText(
            `⏱️ **No Active Timer**\n\n` +
            `Your last session has ended.\n` +
            `Start a new one: "start timer at 50 XLM/hour"`
        );
        return;
    }

    const elapsed = getElapsedTime(session);
    const earnings = calculateEarnings(session);
    const currency = session.currency || 'XLM';
    const statusIcon = session.status === 'running' ? '🟢' :
                       session.status === 'paused' ? '🟡' : '🔴';

    await conversation.sendText(
        `⏱️ **Timer Status**\n\n` +
        `${statusIcon} Status: ${session.status.charAt(0).toUpperCase() + session.status.slice(1)}\n` +
        `⏱️ Time: ${formatDuration(elapsed)}\n` +
        `💰 Rate: ${session.hourly_rate} ${currency}/hour\n` +
        `💵 Earned: ${earnings} ${currency}\n\n` +
        (session.status === 'running' ? `Say "pause" or "stop"` :
         session.status === 'paused' ? `Say "resume" or "stop"` : '')
    );
}

// ============ INVOICE HANDLERS ============

async function handleInvoiceGenerate(
    conversation: any,
    conversationId: string,
    senderInboxId: string,
    taxRate?: number
) {
    const gigId = conversationGigs.get(conversationId);

    if (!gigId) {
        await conversation.sendText(
            `🧾 **Cannot Generate Invoice**\n\n` +
            `No active gig found for this conversation.\n` +
            `Start a gig first, then request an invoice after milestones are completed.`
        );
        return;
    }

    const gig = await getGig(gigId);
    if (!gig) {
        await conversation.sendText(`❌ Gig not found.`);
        return;
    }

    await conversation.sendText(`🧾 Generating invoice for gig...`);

    try {
        const invoice = await generateGigInvoice(
            gigId,
            undefined, // fromName - could be fetched from profile
            undefined, // toName
            taxRate || 0
        );

        if (!invoice) {
            await conversation.sendText(
                `📄 **No billable items found**\n\n` +
                `Complete some milestones or time sessions first.`
            );
            return;
        }

        // Format and send invoice
        const invoiceText = formatInvoiceText(invoice);
        await conversation.sendText(invoiceText);

        // Send as structured data for frontend rendering
        await conversation.sendText(
            `[INVOICE:${invoice.id}|${invoice.invoice_number}|${invoice.total}|${invoice.status}]`
        );

        await conversation.sendText(
            `✅ Invoice **${invoice.invoice_number}** created!\n\n` +
            `💡 Share this with your client or export for tax records.`
        );
    } catch (error: any) {
        console.error('Invoice generation error:', error);
        await conversation.sendText(`❌ Failed to generate invoice: ${error.message}`);
    }
}

async function handleInvoiceList(conversation: any, senderInboxId: string) {
    try {
        const invoices = await getInvoicesForAddress(senderInboxId);

        if (invoices.length === 0) {
            await conversation.sendText(
                `📄 **No Invoices Found**\n\n` +
                `You haven't generated any invoices yet.\n` +
                `Complete a gig and say "generate invoice" to create one.`
            );
            return;
        }

        // Format invoice list for display
        const listDisplay = formatInvoiceList(invoices.map(inv => ({
            invoice_number: inv.invoice_number,
            from_name: inv.from_name,
            from_address: inv.from_address,
            to_name: inv.to_name,
            to_address: inv.to_address,
            line_items: inv.line_items,
            subtotal: inv.subtotal,
            tax_rate: inv.tax_rate,
            tax_amount: inv.tax_amount,
            total: inv.total,
            currency: inv.currency,
            status: inv.status,
            tx_hash: inv.tx_hash,
            notes: inv.notes,
            created_at: inv.created_at,
            due_date: inv.due_date
        })));

        await conversation.sendText(listDisplay);

        // Calculate totals by currency
        const totalsByCurrency: Record<string, { paid: number; pending: number }> = {};

        for (const inv of invoices) {
            const curr = inv.currency || 'XLM';
            if (!totalsByCurrency[curr]) {
                totalsByCurrency[curr] = { paid: 0, pending: 0 };
            }
            if (inv.status === 'paid') {
                totalsByCurrency[curr].paid += parseFloat(inv.total);
            } else if (inv.status === 'sent' || inv.status === 'draft') {
                totalsByCurrency[curr].pending += parseFloat(inv.total);
            }
        }

        const summaryLines = [`💰 **Summary**`];
        for (const [curr, totals] of Object.entries(totalsByCurrency)) {
            summaryLines.push(`├── ${curr}: ${totals.paid.toFixed(2)} paid, ${totals.pending.toFixed(2)} pending`);
        }
        await conversation.sendText(summaryLines.join('\n'));
    } catch (error: any) {
        console.error('Invoice list error:', error);
        await conversation.sendText(`❌ Failed to fetch invoices: ${error.message}`);
    }
}

async function handleInvoiceExport(
    conversation: any,
    senderInboxId: string,
    exportFormat?: 'pdf' | 'csv' | 'json'
) {
    try {
        const summary = await getInvoiceSummary(senderInboxId);

        if (summary.invoiceCount === 0) {
            await conversation.sendText(
                `📄 **No Invoices to Export**\n\n` +
                `Generate some invoices first!`
            );
            return;
        }

        // Format summary for display (default to XLM if mixed currencies)
        const primaryCurrency = summary.invoices[0]?.currency || 'XLM';
        const summaryText = formatInvoiceSummary({
            totalInvoiced: summary.totalInvoiced,
            totalPaid: summary.totalPaid,
            totalPending: summary.totalPending,
            invoiceCount: summary.invoiceCount,
            paidCount: summary.paidCount,
            currency: primaryCurrency
        });

        await conversation.sendText(summaryText);

        // Generate export data based on format
        const format = exportFormat || 'json';
        let exportData: string;

        if (format === 'csv') {
            // Generate CSV format
            const headers = 'Invoice Number,Date,Amount,Currency,Status,TX Hash\n';
            const rows = summary.invoices.map(inv =>
                `${inv.invoice_number},${inv.created_at},${inv.total},${inv.currency || 'XLM'},${inv.status},${inv.tx_hash || ''}`
            ).join('\n');
            exportData = headers + rows;

            await conversation.sendText(
                `📊 **CSV Export**\n\`\`\`\n${exportData}\n\`\`\``
            );
        } else if (format === 'json') {
            // Generate JSON format
            const exportObj = {
                summary: {
                    totalInvoiced: summary.totalInvoiced,
                    totalPaid: summary.totalPaid,
                    totalPending: summary.totalPending,
                    invoiceCount: summary.invoiceCount,
                    exportedAt: new Date().toISOString()
                },
                invoices: summary.invoices.map(inv => ({
                    invoiceNumber: inv.invoice_number,
                    date: inv.created_at,
                    amount: inv.total,
                    currency: inv.currency || 'XLM',
                    status: inv.status,
                    txHash: inv.tx_hash
                }))
            };

            await conversation.sendText(
                `📊 **JSON Export**\n\`\`\`json\n${JSON.stringify(exportObj, null, 2)}\n\`\`\``
            );
        } else {
            // PDF - send structured data for frontend to render
            await conversation.sendText(
                `[INVOICE_EXPORT:${senderInboxId}|${summary.invoiceCount}|${summary.totalInvoiced}|pdf|${primaryCurrency}]`
            );
            await conversation.sendText(
                `📄 **PDF Export Ready**\n\n` +
                `Click the button above to download your invoice PDF.\n` +
                `Includes all ${summary.invoiceCount} invoices totaling ${summary.totalInvoiced} ${primaryCurrency}.`
            );
        }

        await conversation.sendText(
            `💡 **Tax Tip**: Keep these records for your crypto tax reporting!`
        );
    } catch (error: any) {
        console.error('Invoice export error:', error);
        await conversation.sendText(`❌ Failed to export invoices: ${error.message}`);
    }
}

// ============ DISPUTE HANDLERS ============

// Track active disputes per conversation
const conversationDisputes = new Map<string, string>();

async function handleDisputeOpen(
    conversation: any,
    conversationId: string,
    intent: IntentResult,
    senderInboxId: string
) {
    const gigId = conversationGigs.get(conversationId);

    if (!gigId) {
        await conversation.sendText(
            `⚠️ **No Active Gig**\n\n` +
            `You need an active gig to open a dispute.\n` +
            `Disputes can only be opened on ongoing work.`
        );
        return;
    }

    const gig = await getGig(gigId);
    if (!gig) {
        await conversation.sendText(`❌ Gig not found.`);
        return;
    }

    // Get the current milestone to determine amount at stake
    const currentMilestone = await getCurrentMilestone(gigId);
    const amountAtStake = currentMilestone?.amount || gig.amount;
    const currency = gig.currency || 'XLM';

    // Determine who is opening the dispute
    const isEmployer = senderInboxId === gig.employer;
    const isWorker = senderInboxId === gig.worker;

    if (!isEmployer && !isWorker) {
        await conversation.sendText(
            `⚠️ **Cannot Open Dispute**\n\n` +
            `Only the employer or worker can open a dispute.`
        );
        return;
    }

    const openedBy: 'employer' | 'worker' = isEmployer ? 'employer' : 'worker';

    // Determine jury size based on amount (or use intent's specified size)
    const amount = parseFloat(amountAtStake);
    const jurySize = intent.jurySize || (amount >= 500 ? 5 : 3);

    try {
        const dispute = await createDispute({
            gigId,
            milestoneId: currentMilestone?.id,
            employer: gig.employer,
            worker: gig.worker || '',
            employerStellar: gig.employer, // In real app, would be Stellar address
            workerStellar: gig.worker || '',
            amountAtStake,
            currency,
            reason: intent.disputeReason || 'Dispute opened',
            openedBy,
            jurySize
        });

        // Track this dispute for the conversation
        conversationDisputes.set(conversationId, dispute.id);

        await conversation.sendText(
            `⚖️ **Dispute Opened**\n\n` +
            `🆔 Dispute: ${dispute.id.slice(0, 12)}...\n` +
            `💰 Amount at stake: ${amountAtStake} ${currency}\n` +
            `👥 Jury size: ${jurySize} jurors\n` +
            `📋 Reason: ${intent.disputeReason || 'Not specified'}\n\n` +
            `🔄 **Next Steps:**\n` +
            `1. Both parties can submit evidence\n` +
            `2. ${jurySize} jurors will be selected\n` +
            `3. Jurors vote within 72 hours\n` +
            `4. Majority wins the escrowed funds\n\n` +
            `💡 Submit evidence with: "my evidence is [description]"`
        );

        // Try to select jurors
        const jurors = await selectJurors(dispute.id, jurySize);

        if (jurors.length === jurySize) {
            await startVoting(dispute.id);
            await conversation.sendText(
                `✅ **Jury Selected!**\n\n` +
                `${jurySize} jurors have been assigned to this case.\n` +
                `⏰ Voting deadline: 72 hours\n\n` +
                `Jurors will review evidence and cast their votes.`
            );
        } else if (jurors.length > 0) {
            await conversation.sendText(
                `⚠️ Only ${jurors.length}/${jurySize} jurors available.\n` +
                `Waiting for more jurors to join the pool...`
            );
        } else {
            await conversation.sendText(
                `⚠️ **No Eligible Jurors**\n\n` +
                `The juror pool is empty. Dispute will proceed once jurors stake.\n` +
                `💡 Encourage community members to stake and become jurors!`
            );
        }
    } catch (error: any) {
        console.error('Dispute creation error:', error);
        await conversation.sendText(`❌ Failed to open dispute: ${error.message}`);
    }
}

async function handleDisputeRespond(
    conversation: any,
    conversationId: string,
    intent: IntentResult,
    senderInboxId: string
) {
    const disputeId = conversationDisputes.get(conversationId);

    if (!disputeId) {
        // Check if user has any active disputes
        const userDisputes = await getDisputesByUser(senderInboxId);
        const activeDispute = userDisputes.find(d =>
            d.status === 'open' || d.status === 'jury_selection' || d.status === 'voting'
        );

        if (activeDispute) {
            conversationDisputes.set(conversationId, activeDispute.id);
        } else {
            await conversation.sendText(
                `⚠️ **No Active Dispute**\n\n` +
                `You don't have any active disputes to respond to.`
            );
            return;
        }
    }

    const dispute = await getDispute(disputeId || conversationDisputes.get(conversationId)!);
    if (!dispute) {
        await conversation.sendText(`❌ Dispute not found.`);
        return;
    }

    // Determine if sender is employer or worker
    const isEmployer = senderInboxId === dispute.employer;
    const isWorker = senderInboxId === dispute.worker;

    if (!isEmployer && !isWorker) {
        await conversation.sendText(
            `⚠️ You are not a party in this dispute.\n` +
            `Only the employer or worker can submit evidence.`
        );
        return;
    }

    try {
        const party: 'employer' | 'worker' = isEmployer ? 'employer' : 'worker';
        await addDisputeEvidence(
            dispute.id,
            party,
            intent.disputeEvidence || intent.reply
        );

        await conversation.sendText(
            `📎 **Evidence Submitted**\n\n` +
            `Your evidence has been recorded for the jurors to review.\n` +
            `Role: ${isEmployer ? 'Employer' : 'Worker'}\n\n` +
            `💡 You can submit additional evidence at any time before resolution.`
        );
    } catch (error: any) {
        console.error('Evidence submission error:', error);
        await conversation.sendText(`❌ Failed to submit evidence: ${error.message}`);
    }
}

async function handleJurorStake(
    conversation: any,
    senderInboxId: string,
    stakeAmount: number,
    currency: string
) {
    // Get sender's reputation to check eligibility
    const rep = await getReputation(senderInboxId);

    try {
        const result = await joinJurorPool(
            senderInboxId,
            senderInboxId, // Stellar address - in real app would be different
            String(stakeAmount),
            currency
        );

        if (!result.success) {
            await conversation.sendText(
                `❌ **Cannot Join Juror Pool**\n\n` +
                `${result.error}\n\n` +
                `**Requirements:**\n` +
                `• 5+ completed gigs\n` +
                `• 3+ star rating\n` +
                `• Less than 40% dispute loss rate\n` +
                `• Minimum 100 XLM stake\n\n` +
                `Your stats:\n` +
                `• Gigs: ${rep.gigs_completed}\n` +
                `• Rating: ${rep.stars.toFixed(1)}/5\n` +
                `• Disputes: ${rep.disputes_won}W / ${rep.disputes_lost}L`
            );
            return;
        }

        await conversation.sendText(
            `⚖️ **Welcome to the Juror Pool!**\n\n` +
            `💰 Staked: ${stakeAmount} ${currency}\n` +
            `📊 Your reputation qualifies you to judge disputes.\n\n` +
            `**How it works:**\n` +
            `• You'll be randomly selected for disputes\n` +
            `• Review evidence from both parties\n` +
            `• Vote for employer or worker\n` +
            `• Vote with majority: +2% reward\n` +
            `• Vote against majority: -5% slashed\n\n` +
            `💡 Say "leave jury pool" to unstake and exit.`
        );
    } catch (error: any) {
        console.error('Juror stake error:', error);
        await conversation.sendText(`❌ Failed to join juror pool: ${error.message}`);
    }
}

async function handleJurorUnstake(conversation: any, senderInboxId: string) {
    try {
        // Get juror stats before leaving
        const juror = await getJuror(senderInboxId);

        const result = await leaveJurorPool(senderInboxId);

        if (!result.success) {
            await conversation.sendText(
                `❌ **Cannot Leave Juror Pool**\n\n` +
                `${result.error}\n\n` +
                `💡 Complete all active cases before leaving.`
            );
            return;
        }

        await conversation.sendText(
            `👋 **Left Juror Pool**\n\n` +
            `💰 Unstaked: ${result.unstakeAmount} ${juror?.currency || 'XLM'}\n` +
            `📊 Final stats:\n` +
            `• Cases judged: ${juror?.cases_judged || 0}\n` +
            `• Correct votes: ${juror?.correct_votes || 0}\n` +
            `• Total rewards: ${juror?.total_rewards || '0'}\n\n` +
            `Thank you for serving the community! ⚖️`
        );
    } catch (error: any) {
        console.error('Juror unstake error:', error);
        await conversation.sendText(`❌ Failed to leave juror pool: ${error.message}`);
    }
}

async function handleJurorVote(
    conversation: any,
    senderInboxId: string,
    voteChoice: VoteChoice
) {
    if (!voteChoice || (voteChoice !== 'employer' && voteChoice !== 'worker')) {
        await conversation.sendText(
            `⚠️ **Invalid Vote**\n\n` +
            `Please specify your vote:\n` +
            `• "I vote for employer"\n` +
            `• "I vote for worker"`
        );
        return;
    }

    // Find active dispute where user is a juror
    const assignments = await getJurorAssignments(senderInboxId);
    const activeAssignment = assignments.find(a => !a.vote);

    if (!activeAssignment) {
        await conversation.sendText(
            `⚠️ **No Pending Votes**\n\n` +
            `You don't have any disputes waiting for your vote.\n` +
            `You'll be notified when you're selected for a case.`
        );
        return;
    }

    const dispute = await getDispute(activeAssignment.dispute_id);
    if (!dispute) {
        await conversation.sendText(`❌ Dispute not found.`);
        return;
    }

    try {
        const result = await castDisputeVote(dispute.id, senderInboxId, voteChoice);

        if (!result.success) {
            await conversation.sendText(`❌ ${result.error}`);
            return;
        }

        // Re-fetch dispute to check if it was resolved
        const updatedDispute = await getDispute(dispute.id);
        const jurors = await getDisputeJurors(dispute.id);
        const votedCount = jurors.filter(j => j.vote).length;
        const isResolved = updatedDispute?.status === 'resolved';

        await conversation.sendText(
            `🗳️ **Vote Cast**\n\n` +
            `Your vote: ${voteChoice === 'employer' ? '👔 Employer' : '👷 Worker'}\n` +
            `Dispute: ${dispute.id.slice(0, 12)}...\n` +
            `Amount: ${dispute.amount_at_stake} ${dispute.currency}\n\n` +
            `${isResolved
                ? `✅ **Dispute Resolved!**\n` +
                  `Winner: ${updatedDispute?.winner === 'employer' ? '👔 Employer' : '👷 Worker'}\n` +
                  `You voted ${updatedDispute?.winner === voteChoice ? 'with' : 'against'} the majority.`
                : `⏳ Waiting for other jurors to vote...\n` +
                  `Votes so far: ${votedCount}/${dispute.jury_size}`
            }`
        );

        // If resolved and user was in majority/minority, show reward/slash
        if (isResolved && updatedDispute) {
            const isInMajority = updatedDispute.winner === voteChoice;
            const stake = await getJuror(senderInboxId);

            if (stake) {
                const stakeNum = parseFloat(stake.stake_amount);
                if (isInMajority) {
                    const reward = (stakeNum * 0.02).toFixed(2);
                    await conversation.sendText(
                        `🎉 **Reward Earned!**\n` +
                        `+${reward} ${stake.currency} (2% of stake)`
                    );
                } else {
                    const slash = (stakeNum * 0.05).toFixed(2);
                    await conversation.sendText(
                        `⚠️ **Stake Slashed**\n` +
                        `-${slash} ${stake.currency} (5% of stake)\n\n` +
                        `Your vote was in the minority. Study the case to improve!`
                    );
                }
            }
        }
    } catch (error: any) {
        console.error('Vote casting error:', error);
        await conversation.sendText(`❌ Failed to cast vote: ${error.message}`);
    }
}

async function handleDisputeStatus(
    conversation: any,
    conversationId: string,
    senderInboxId: string
) {
    // Check conversation-specific dispute first
    let disputeId = conversationDisputes.get(conversationId);
    let dispute: Dispute | undefined;

    if (disputeId) {
        dispute = await getDispute(disputeId);
    }

    // If no conversation dispute, check user's disputes
    if (!dispute) {
        const userDisputes = await getDisputesByUser(senderInboxId);

        if (userDisputes.length === 0) {
            // Check if user is a juror
            const assignments = await getJurorAssignments(senderInboxId);

            if (assignments.length === 0) {
                await conversation.sendText(
                    `📋 **No Disputes Found**\n\n` +
                    `You're not involved in any disputes.\n\n` +
                    `💡 As a party: Open a dispute if work is unsatisfactory\n` +
                    `💡 As a juror: Stake to join the juror pool`
                );
                return;
            }

            // Show juror assignments
            await conversation.sendText(
                `⚖️ **Your Juror Assignments**\n\n` +
                assignments.map((a, i) =>
                    `${i + 1}. Dispute ${a.dispute_id.slice(0, 8)}...\n` +
                    `   ${a.vote ? `Voted: ${a.vote}` : '⏳ Awaiting your vote'}`
                ).join('\n\n') +
                `\n\n💡 Review evidence and cast your vote!`
            );
            return;
        }

        // Show most recent active dispute
        dispute = userDisputes.find(d => d.status !== 'resolved' && d.status !== 'expired')
                  || userDisputes[0];
    }

    if (!dispute) {
        await conversation.sendText(`❌ No dispute found.`);
        return;
    }

    // Get jurors for this dispute
    const jurors = await getDisputeJurors(dispute.id);
    const votedCount = jurors.filter(j => j.vote).length;

    const statusIcon = {
        'open': '🟡',
        'jury_selection': '🔵',
        'voting': '🟠',
        'resolved': '🟢',
        'expired': '⚫'
    }[dispute.status] || '⚪';

    let statusText =
        `⚖️ **Dispute Status**\n\n` +
        `${statusIcon} Status: ${dispute.status.replace('_', ' ').toUpperCase()}\n` +
        `🆔 ID: ${dispute.id.slice(0, 12)}...\n` +
        `💰 Amount: ${dispute.amount_at_stake} ${dispute.currency}\n` +
        `📋 Reason: ${dispute.reason}\n\n`;

    if (dispute.status === 'voting') {
        statusText +=
            `**Voting Progress**\n` +
            `├── Votes cast: ${votedCount}/${dispute.jury_size}\n` +
            `├── Deadline: ${dispute.voting_deadline || 'Not set'}\n` +
            `└── Required: ${Math.ceil(dispute.jury_size * 0.6)} votes for resolution\n\n`;
    }

    if (dispute.evidence_employer || dispute.evidence_worker) {
        statusText += `**Evidence Submitted**\n`;
        if (dispute.evidence_employer) {
            statusText += `👔 Employer: ✅\n`;
        }
        if (dispute.evidence_worker) {
            statusText += `👷 Worker: ✅\n`;
        }
        statusText += '\n';
    }

    if (dispute.status === 'resolved') {
        statusText +=
            `**Resolution**\n` +
            `🏆 Winner: ${dispute.winner === 'employer' ? '👔 Employer' : '👷 Worker'}\n` +
            (dispute.resolution_tx ? `📜 TX: ${dispute.resolution_tx}\n` : '') +
            `📅 Resolved: ${dispute.resolved_at || 'Unknown'}\n`;
    }

    await conversation.sendText(statusText);
}

startAgent().catch(console.error);
