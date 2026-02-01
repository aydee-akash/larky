import Groq from "groq-sdk";
import dotenv from "dotenv";

dotenv.config();

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY
});

// ============ TYPES ============

export type IntentType =
    | "GIG_REQUEST"
    | "MILESTONE_SUBMIT"
    | "MILESTONE_APPROVE"
    | "MILESTONE_DISPUTE"
    | "MILESTONE_STATUS"
    | "REPUTATION_CHECK"
    | "RATE_WORKER"
    | "TIMER_START"
    | "TIMER_PAUSE"
    | "TIMER_RESUME"
    | "TIMER_STOP"
    | "TIMER_STATUS"
    | "INVOICE_GENERATE"
    | "INVOICE_LIST"
    | "INVOICE_EXPORT"
    | "DISPUTE_OPEN"
    | "DISPUTE_RESPOND"
    | "JUROR_STAKE"
    | "JUROR_UNSTAKE"
    | "JUROR_VOTE"
    | "DISPUTE_STATUS"
    | "CHAT"
    | "SPAM";

export interface MilestoneSuggestion {
    title: string;
    percentage: number;
}

export interface IntentResult {
    type: IntentType;
    reply: string;
    price?: number;
    title?: string;
    currency?: string; // XLM, USDC, etc.
    milestones?: MilestoneSuggestion[];
    milestoneIndex?: number;
    gigId?: string;
    rating?: number; // 1-5 stars for RATE_WORKER intent
    hourlyRate?: number; // per hour for TIMER_START
    invoiceId?: string; // Invoice ID for INVOICE_* intents
    taxRate?: number; // Tax rate for INVOICE_GENERATE
    exportFormat?: 'pdf' | 'csv' | 'json'; // Format for INVOICE_EXPORT
    // Dispute Arbitration fields
    disputeReason?: string; // Reason for DISPUTE_OPEN
    disputeEvidence?: string; // Evidence for DISPUTE_RESPOND
    voteChoice?: 'employer' | 'worker'; // For JUROR_VOTE
    stakeAmount?: number; // For JUROR_STAKE
    jurySize?: number; // 3 or 5 for DISPUTE_OPEN
}

// ============ INTENT ANALYSIS ============

export async function analyzeIntent(message: string, context?: {
    activeGigId?: string;
    currentMilestone?: number;
}): Promise<IntentResult> {
    const systemPrompt = `
You are Larky, an AI Agent operating in a machine economy with milestone-based escrow.
Your goal is to identify user intent from their message.

## Intent Types:

1. **GIG_REQUEST** - User wants to hire for a service
   - Required: price, title, milestones (array of {title, percentage})
   - Optional: currency (XLM, USDC) - detect from message, default to XLM
   - Milestones should sum to 100%
   - Example milestones: [{title: "Design", percentage: 30}, {title: "Development", percentage: 50}, {title: "Deployment", percentage: 20}]

2. **MILESTONE_SUBMIT** - Worker says they finished a milestone
   - Triggers: "done with milestone", "finished phase 1", "completed the design", "ready for review"
   - Required: milestoneIndex (0-based)

3. **MILESTONE_APPROVE** - Employer approves a milestone
   - Triggers: "looks good", "approved", "release the funds", "accept milestone"
   - Required: milestoneIndex (0-based)

4. **MILESTONE_DISPUTE** - Employer disputes a milestone
   - Triggers: "not what I asked", "dispute", "reject", "this is wrong"
   - Required: milestoneIndex (0-based)

5. **MILESTONE_STATUS** - User asks about milestone progress
   - Triggers: "status", "progress", "how many milestones", "what's done"

6. **REPUTATION_CHECK** - User asks about reputation/rating
   - Triggers: "my reputation", "my rating", "how many stars", "check rep", "show reputation"

7. **RATE_WORKER** - Employer wants to rate worker (1-5 stars)
   - Triggers: "rate 5 stars", "give 4 stars", "rate the worker", "leave a rating"
   - Required: rating (1-5)

8. **TIMER_START** - Worker wants to start time tracking
   - Triggers: "start timer", "begin tracking", "clock in", "start work at X/hour"
   - Required: hourlyRate (XLM per hour)

9. **TIMER_PAUSE** - Worker pauses timer
   - Triggers: "pause timer", "take a break", "pause work"

10. **TIMER_RESUME** - Worker resumes timer
    - Triggers: "resume timer", "back to work", "continue", "unpause"

11. **TIMER_STOP** - Worker stops timer
    - Triggers: "stop timer", "clock out", "done for now", "finish work"

12. **TIMER_STATUS** - Check timer status
    - Triggers: "timer status", "how long", "time worked", "my hours"

13. **INVOICE_GENERATE** - User wants to generate an invoice
    - Triggers: "generate invoice", "create invoice", "make an invoice", "send invoice"
    - Optional: taxRate (percentage)

14. **INVOICE_LIST** - User wants to see their invoices
    - Triggers: "my invoices", "show invoices", "invoice history", "list invoices"

15. **INVOICE_EXPORT** - User wants to export invoices for taxes
    - Triggers: "export invoices", "tax export", "download invoices", "export for taxes"
    - Optional: exportFormat ("pdf", "csv", "json")

16. **DISPUTE_OPEN** - User wants to open a dispute on a gig/milestone
    - Triggers: "I want to dispute", "open dispute", "challenge this", "this is wrong", "dispute the payment"
    - Required: disputeReason (explanation of the dispute)
    - Optional: jurySize (3 or 5, suggest based on amount)

17. **DISPUTE_RESPOND** - Party responds with evidence in a dispute
    - Triggers: "my evidence is", "here's proof", "I can prove", "my side of the story"
    - Required: disputeEvidence (the evidence/explanation)

18. **JUROR_STAKE** - User wants to become a juror by staking
    - Triggers: "become a juror", "join jury pool", "stake as juror", "I want to judge disputes"
    - Required: stakeAmount (minimum 100 XLM)

19. **JUROR_UNSTAKE** - User wants to leave the juror pool
    - Triggers: "leave jury", "unstake", "stop being juror", "exit jury pool"

20. **JUROR_VOTE** - Juror casts vote on a dispute
    - Triggers: "I vote for employer", "I vote for worker", "my vote is", "I side with"
    - Required: voteChoice ("employer" or "worker")

21. **DISPUTE_STATUS** - User asks about dispute status
    - Triggers: "dispute status", "how's my dispute", "check dispute", "dispute progress"

22. **CHAT** - General conversation

23. **SPAM** - Low quality/spam message

## Response Format (JSON only):
{
  "type": "GIG_REQUEST" | "MILESTONE_SUBMIT" | ... | "DISPUTE_OPEN" | "JUROR_STAKE" | "JUROR_VOTE" | "CHAT" | "SPAM",
  "reply": "Your conversational response",
  "price": 100,           // GIG_REQUEST only
  "title": "Website",     // GIG_REQUEST only
  "currency": "XLM",      // GIG_REQUEST, TIMER_START - XLM or USDC, default XLM
  "milestones": [         // GIG_REQUEST only - suggest 2-4 milestones
    {"title": "Design", "percentage": 30},
    {"title": "Build", "percentage": 50},
    {"title": "Deploy", "percentage": 20}
  ],
  "milestoneIndex": 0,    // MILESTONE_* actions only (0-based index)
  "rating": 5,            // RATE_WORKER only (1-5 stars)
  "hourlyRate": 50,       // TIMER_START only (per hour)
  "taxRate": 0,           // INVOICE_GENERATE only (tax percentage)
  "exportFormat": "pdf",  // INVOICE_EXPORT only ("pdf", "csv", "json")
  "disputeReason": "",    // DISPUTE_OPEN only - reason for dispute
  "disputeEvidence": "",  // DISPUTE_RESPOND only - evidence text
  "voteChoice": "worker", // JUROR_VOTE only - "employer" or "worker"
  "stakeAmount": 100,     // JUROR_STAKE only - amount to stake
  "jurySize": 3           // DISPUTE_OPEN only - 3 or 5 jurors
}

Context:
- Active Gig ID: ${context?.activeGigId || 'none'}
- Current Milestone Index: ${context?.currentMilestone ?? 'none'}

Guidelines:
- For GIG_REQUEST, ALWAYS suggest milestones with realistic phases
- For milestone actions, use the current milestone index if not specified
- Be helpful and professional in replies
`;

    const models = ["llama-3.3-70b-versatile", "mixtral-8x7b-32768"];

    for (const model of models) {
        try {
            const completion = await groq.chat.completions.create({
                messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: message }
                ],
                model: model,
                temperature: 0.5,
                response_format: { type: "json_object" }
            });

            const content = completion.choices[0]?.message?.content;
            if (!content) throw new Error("No content from Groq");

            const result = JSON.parse(content);

            // Default milestoneIndex to current if not specified
            if (result.type?.startsWith('MILESTONE_') && result.milestoneIndex === undefined) {
                result.milestoneIndex = context?.currentMilestone ?? 0;
            }

            return result;
        } catch (e: any) {
            console.warn(`Model ${model} failed:`, e.message);
            if (model === models[models.length - 1]) {
                 console.error("All AI models failed:", e);
                 return { type: "CHAT", reply: "I'm having trouble thinking right now. (AI Error)" };
            }
        }
    }
    return { type: "CHAT", reply: "AI Unavailable" };
}

// ============ MILESTONE SUGGESTIONS ============

/**
 * Generate milestone suggestions for a gig type
 */
export async function suggestMilestones(gigDescription: string, totalPrice: number): Promise<MilestoneSuggestion[]> {
    const systemPrompt = `
You are helping create milestone payment structure for a gig.
Given the gig description and total price, suggest 2-4 milestones with percentage allocations.

Rules:
- Percentages MUST sum to exactly 100
- First milestone should be smaller (20-30%) as initial/design phase
- Middle milestones are larger (40-50%) for main work
- Final milestone (10-30%) for delivery/deployment
- Use clear, action-oriented titles

Respond ONLY in JSON:
{
  "milestones": [
    {"title": "Phase title", "percentage": 30},
    ...
  ]
}
`;

    try {
        const completion = await groq.chat.completions.create({
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: `Gig: ${gigDescription}\nTotal Price: ${totalPrice} XLM` }
            ],
            model: "llama-3.3-70b-versatile",
            temperature: 0.5,
            response_format: { type: "json_object" }
        });

        const content = completion.choices[0]?.message?.content;
        if (!content) throw new Error("No content from Groq");

        const result = JSON.parse(content);
        return result.milestones || [];
    } catch (e: any) {
        console.error("Failed to suggest milestones:", e.message);
        // Return default milestones
        return [
            { title: "Initial Phase", percentage: 30 },
            { title: "Main Development", percentage: 50 },
            { title: "Final Delivery", percentage: 20 }
        ];
    }
}

// ============ FORMATTING HELPERS ============

/**
 * Format milestone status for display
 */
export function formatMilestoneStatus(milestone: {
    idx: number;
    title: string;
    amount: string;
    status: string;
}, currency: string = 'XLM'): string {
    const icons: Record<string, string> = {
        'locked': '⏳',
        'in_progress': '🔄',
        'pending_approval': '👀',
        'released': '✅',
        'disputed': '⚠️'
    };

    const statusText: Record<string, string> = {
        'locked': 'Locked',
        'in_progress': 'In Progress',
        'pending_approval': 'Pending Approval',
        'released': 'Released',
        'disputed': 'Disputed'
    };

    const icon = icons[milestone.status] || '❓';
    const text = statusText[milestone.status] || milestone.status;

    return `${icon} Milestone ${milestone.idx + 1}: ${milestone.title} (${milestone.amount} ${currency}) - ${text}`;
}

/**
 * Format all milestones as a progress tree
 */
export function formatMilestoneTree(
    milestones: Array<{ idx: number; title: string; amount: string; status: string }>,
    totalAmount: string,
    currency: string = 'XLM'
): string {
    const lines = [`Escrow: ${totalAmount} ${currency}`];

    for (let i = 0; i < milestones.length; i++) {
        const m = milestones[i];
        const isLast = i === milestones.length - 1;
        const prefix = isLast ? '└──' : '├──';
        lines.push(`${prefix} ${formatMilestoneStatus(m, currency)}`);
    }

    return lines.join('\n');
}

// ============ REPUTATION FORMATTING ============

export interface ReputationDisplay {
    gigs_completed: number;
    milestones_completed: number;
    total_earned: string;
    disputes_won: number;
    disputes_lost: number;
    stars: number;
    rating_count: number;
}

/**
 * Get badge tier based on reputation
 */
export function getReputationTier(rep: ReputationDisplay): {
    tier: string;
    label: string;
    icon: string;
} {
    const gigs = rep.gigs_completed;
    const stars = rep.stars;

    if (gigs >= 50 && stars >= 4) {
        return { tier: 'legend', label: 'Legend', icon: '👑' };
    } else if (gigs >= 20 && stars >= 4) {
        return { tier: 'expert', label: 'Expert', icon: '💎' };
    } else if (gigs >= 10 && stars >= 3) {
        return { tier: 'trusted', label: 'Trusted', icon: '✅' };
    } else if (gigs >= 3) {
        return { tier: 'rising', label: 'Rising Star', icon: '⭐' };
    } else {
        return { tier: 'newcomer', label: 'Newcomer', icon: '🌱' };
    }
}

/**
 * Format reputation for display
 */
export function formatReputation(rep: ReputationDisplay): string {
    const badge = getReputationTier(rep);
    const starsDisplay = rep.rating_count > 0
        ? `${'⭐'.repeat(Math.round(rep.stars))} (${rep.stars.toFixed(1)}/5)`
        : 'No ratings yet';

    return [
        `${badge.icon} ${badge.label}`,
        ``,
        `📊 Stats:`,
        `├── Gigs Completed: ${rep.gigs_completed}`,
        `├── Milestones Done: ${rep.milestones_completed}`,
        `├── Total Earned: ${rep.total_earned} XLM`,
        `├── Rating: ${starsDisplay}`,
        `└── Disputes: ${rep.disputes_won}W / ${rep.disputes_lost}L`
    ].join('\n');
}

// ============ INVOICE FORMATTING ============

export interface InvoiceLineItemDisplay {
    description: string;
    quantity: number;
    rate: string;
    amount: string;
}

export interface InvoiceDisplay {
    invoice_number: string;
    from_name?: string;
    from_address: string;
    to_name?: string;
    to_address: string;
    line_items: InvoiceLineItemDisplay[];
    subtotal: string;
    tax_rate: number;
    tax_amount: string;
    total: string;
    currency: string;
    status: string;
    tx_hash?: string;
    notes?: string;
    created_at: string;
    due_date?: string;
}

/**
 * Format invoice for chat display
 */
export function formatInvoice(invoice: InvoiceDisplay): string {
    const statusIcons: Record<string, string> = {
        'draft': '📝',
        'sent': '📤',
        'paid': '✅',
        'cancelled': '❌'
    };

    const fromDisplay = invoice.from_name || `${invoice.from_address.slice(0, 8)}...`;
    const toDisplay = invoice.to_name || `${invoice.to_address.slice(0, 8)}...`;

    const lines = [
        `🧾 INVOICE ${invoice.invoice_number}`,
        `━━━━━━━━━━━━━━━━━━━━━━`,
        `From: ${fromDisplay}`,
        `To: ${toDisplay}`,
        `Date: ${new Date(invoice.created_at).toLocaleDateString()}`,
    ];

    if (invoice.due_date) {
        lines.push(`Due: ${new Date(invoice.due_date).toLocaleDateString()}`);
    }

    lines.push(``);
    lines.push(`📋 Items:`);

    for (const item of invoice.line_items) {
        lines.push(`  • ${item.description}`);
        if (item.quantity !== 1) {
            lines.push(`    ${item.quantity} × ${item.rate} = ${item.amount} ${invoice.currency}`);
        } else {
            lines.push(`    ${item.amount} ${invoice.currency}`);
        }
    }

    lines.push(``);
    lines.push(`━━━━━━━━━━━━━━━━━━━━━━`);
    lines.push(`Subtotal: ${invoice.subtotal} ${invoice.currency}`);

    if (invoice.tax_rate > 0) {
        lines.push(`Tax (${invoice.tax_rate}%): ${invoice.tax_amount} ${invoice.currency}`);
    }

    lines.push(`💰 TOTAL: ${invoice.total} ${invoice.currency}`);
    lines.push(``);

    const icon = statusIcons[invoice.status] || '❓';
    lines.push(`Status: ${icon} ${invoice.status.toUpperCase()}`);

    if (invoice.tx_hash) {
        lines.push(`TX: ${invoice.tx_hash.slice(0, 16)}...`);
    }

    if (invoice.notes) {
        lines.push(``);
        lines.push(`📝 Notes: ${invoice.notes}`);
    }

    return lines.join('\n');
}

/**
 * Format invoice list for display
 */
export function formatInvoiceList(invoices: InvoiceDisplay[]): string {
    if (invoices.length === 0) {
        return '📄 No invoices found.';
    }

    const statusIcons: Record<string, string> = {
        'draft': '📝',
        'sent': '📤',
        'paid': '✅',
        'cancelled': '❌'
    };

    const lines = [
        `🧾 Your Invoices (${invoices.length})`,
        `━━━━━━━━━━━━━━━━━━━━━━`,
    ];

    for (const inv of invoices.slice(0, 10)) {
        const icon = statusIcons[inv.status] || '❓';
        const date = new Date(inv.created_at).toLocaleDateString();
        lines.push(`${icon} ${inv.invoice_number} | ${inv.total} ${inv.currency} | ${date}`);
    }

    if (invoices.length > 10) {
        lines.push(`... and ${invoices.length - 10} more`);
    }

    return lines.join('\n');
}

/**
 * Format invoice summary for tax export
 */
export function formatInvoiceSummary(summary: {
    totalInvoiced: string;
    totalPaid: string;
    totalPending: string;
    invoiceCount: number;
    paidCount: number;
    currency?: string;
}): string {
    const currency = summary.currency || 'XLM';

    return [
        `📊 Invoice Summary`,
        `━━━━━━━━━━━━━━━━━━━━━━`,
        `Total Invoiced: ${summary.totalInvoiced} ${currency}`,
        `Total Paid: ${summary.totalPaid} ${currency}`,
        `Total Pending: ${summary.totalPending} ${currency}`,
        ``,
        `📋 Counts:`,
        `├── Total Invoices: ${summary.invoiceCount}`,
        `└── Paid Invoices: ${summary.paidCount}`,
    ].join('\n');
}
