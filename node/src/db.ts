import sqlite3 from 'sqlite3';
import { open, Database } from 'sqlite';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Production: Use Postgres (e.g. RDS)
// Dev: Use SQLite file
const DB_PATH = path.join(__dirname, '../../../larky.db');

let db: Database | null = null;

// ============ TYPES ============

export type MilestoneStatus = 'locked' | 'in_progress' | 'pending_approval' | 'released' | 'disputed';
export type GigStatus = 'pending' | 'active' | 'completed' | 'disputed' | 'refunded';
export type EscrowType = 'simple' | 'milestone';

// Dispute Arbitration types
export type DisputeStatus = 'open' | 'jury_selection' | 'voting' | 'resolved' | 'expired';
export type VoteChoice = 'employer' | 'worker';
export type JurorPoolStatus = 'active' | 'inactive' | 'slashed';

// Reputation types
export interface Reputation {
    address: string;
    gigs_completed: number;
    milestones_completed: number;
    total_earned: string;
    disputes_won: number;
    disputes_lost: number;
    rating_sum: number;
    rating_count: number;
    stars: number;
    created_at: string;
    updated_at: string;
}

// Time tracking types
export type TimeSessionStatus = 'running' | 'paused' | 'stopped' | 'paid';

export interface TimeSession {
    id: string;
    gig_id: string;
    worker: string;
    hourly_rate: string;
    currency: string;
    started_at: string;
    paused_at?: string;
    stopped_at?: string;
    total_seconds: number;
    total_paused_seconds: number;
    status: TimeSessionStatus;
    amount_earned: string;
    tx_hash?: string;
    created_at: string;
}

export interface Milestone {
    id: string;
    gig_id: string;
    idx: number;
    title: string;
    description?: string;
    amount: string;
    currency: string;
    percentage: number;
    status: MilestoneStatus;
    started_at?: string;
    submitted_at?: string;
    approved_at?: string;
    released_at?: string;
    tx_hash?: string;
    created_at: string;
}

export interface Gig {
    id: string;
    employer: string;
    worker?: string;
    amount: string;
    currency: string;
    status: GigStatus;
    contract_id?: string;
    escrow_type: EscrowType;
    milestone_count: number;
    current_milestone: number;
    created_at: string;
}

export interface MilestoneInput {
    title: string;
    description?: string;
    percentage: number;
    currency?: string;
}

// Dispute Arbitration interfaces
export interface Dispute {
    id: string;
    gig_id: string;
    milestone_id?: string;
    employer: string;
    worker: string;
    employer_stellar: string;
    worker_stellar: string;
    amount_at_stake: string;
    currency: string;
    reason: string;
    evidence_employer?: string;
    evidence_worker?: string;
    opened_by: 'employer' | 'worker';
    status: DisputeStatus;
    jury_size: number;
    voting_deadline?: string;
    winner?: VoteChoice;
    resolution_tx?: string;
    created_at: string;
    resolved_at?: string;
}

export interface JurorPool {
    id: string;
    address: string;
    stellar_address: string;
    stake_amount: string;
    currency: string;
    status: JurorPoolStatus;
    cases_judged: number;
    correct_votes: number;
    incorrect_votes: number;
    total_rewards: string;
    total_slashed: string;
    staked_at: string;
    last_active: string;
}

export interface DisputeJuror {
    id: string;
    dispute_id: string;
    juror_address: string;
    selected_at: string;
    vote?: VoteChoice;
    voted_at?: string;
    is_majority?: boolean;
    reward_amount?: string;
    slash_amount?: string;
}

// ============ INITIALIZATION ============

export async function initDB() {
  if (db) return db;

  console.log(`💾 Database: Initializing at ${DB_PATH}...`);
  db = await open({
    filename: DB_PATH,
    driver: sqlite3.Database
  });

  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      address TEXT PRIMARY KEY,
      reputation INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gigs (
      id TEXT PRIMARY KEY,
      employer TEXT NOT NULL,
      worker TEXT,
      amount TEXT,
      currency TEXT DEFAULT 'XLM',
      status TEXT DEFAULT 'pending',
      contract_id TEXT,
      escrow_type TEXT DEFAULT 'simple',
      milestone_count INTEGER DEFAULT 0,
      current_milestone INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS payments (
      tx_hash TEXT PRIMARY KEY,
      sender TEXT,
      recipient TEXT,
      amount TEXT,
      asset TEXT,
      memo TEXT,
      verified_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS milestones (
      id TEXT PRIMARY KEY,
      gig_id TEXT NOT NULL,
      idx INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      amount TEXT NOT NULL,
      currency TEXT DEFAULT 'XLM',
      percentage INTEGER NOT NULL,
      status TEXT DEFAULT 'locked',
      started_at TEXT,
      submitted_at TEXT,
      approved_at TEXT,
      released_at TEXT,
      tx_hash TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (gig_id) REFERENCES gigs(id)
    );

    CREATE TABLE IF NOT EXISTS reputation (
      address TEXT PRIMARY KEY,
      gigs_completed INTEGER DEFAULT 0,
      milestones_completed INTEGER DEFAULT 0,
      total_earned TEXT DEFAULT '0',
      disputes_won INTEGER DEFAULT 0,
      disputes_lost INTEGER DEFAULT 0,
      rating_sum INTEGER DEFAULT 0,
      rating_count INTEGER DEFAULT 0,
      stars INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS time_sessions (
      id TEXT PRIMARY KEY,
      gig_id TEXT NOT NULL,
      worker TEXT NOT NULL,
      hourly_rate TEXT NOT NULL,
      currency TEXT DEFAULT 'XLM',
      started_at TEXT NOT NULL,
      paused_at TEXT,
      stopped_at TEXT,
      total_seconds INTEGER DEFAULT 0,
      total_paused_seconds INTEGER DEFAULT 0,
      status TEXT DEFAULT 'running',
      amount_earned TEXT DEFAULT '0',
      tx_hash TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (gig_id) REFERENCES gigs(id)
    );

    CREATE INDEX IF NOT EXISTS idx_milestones_gig ON milestones(gig_id);
    CREATE INDEX IF NOT EXISTS idx_milestones_status ON milestones(status);
    CREATE INDEX IF NOT EXISTS idx_reputation_stars ON reputation(stars);
    CREATE INDEX IF NOT EXISTS idx_time_sessions_gig ON time_sessions(gig_id);
    CREATE INDEX IF NOT EXISTS idx_time_sessions_worker ON time_sessions(worker);

    CREATE TABLE IF NOT EXISTS invoices (
      id TEXT PRIMARY KEY,
      invoice_number TEXT UNIQUE NOT NULL,
      gig_id TEXT,
      from_address TEXT NOT NULL,
      from_name TEXT,
      to_address TEXT NOT NULL,
      to_name TEXT,
      line_items TEXT NOT NULL,
      subtotal TEXT NOT NULL,
      tax_rate REAL DEFAULT 0,
      tax_amount TEXT DEFAULT '0',
      total TEXT NOT NULL,
      currency TEXT DEFAULT 'XLM',
      status TEXT DEFAULT 'draft',
      tx_hash TEXT,
      notes TEXT,
      due_date TEXT,
      paid_at TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (gig_id) REFERENCES gigs(id)
    );

    CREATE INDEX IF NOT EXISTS idx_invoices_from ON invoices(from_address);
    CREATE INDEX IF NOT EXISTS idx_invoices_to ON invoices(to_address);
    CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
    CREATE INDEX IF NOT EXISTS idx_invoices_gig ON invoices(gig_id);

    -- Dispute Arbitration Tables
    CREATE TABLE IF NOT EXISTS disputes (
      id TEXT PRIMARY KEY,
      gig_id TEXT NOT NULL,
      milestone_id TEXT,
      employer TEXT NOT NULL,
      worker TEXT NOT NULL,
      employer_stellar TEXT NOT NULL,
      worker_stellar TEXT NOT NULL,
      amount_at_stake TEXT NOT NULL,
      currency TEXT DEFAULT 'XLM',
      reason TEXT NOT NULL,
      evidence_employer TEXT,
      evidence_worker TEXT,
      opened_by TEXT NOT NULL,
      status TEXT DEFAULT 'open',
      jury_size INTEGER DEFAULT 3,
      voting_deadline TEXT,
      winner TEXT,
      resolution_tx TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      resolved_at TEXT,
      FOREIGN KEY (gig_id) REFERENCES gigs(id),
      FOREIGN KEY (milestone_id) REFERENCES milestones(id)
    );

    CREATE TABLE IF NOT EXISTS juror_pool (
      id TEXT PRIMARY KEY,
      address TEXT UNIQUE NOT NULL,
      stellar_address TEXT NOT NULL,
      stake_amount TEXT NOT NULL,
      currency TEXT DEFAULT 'XLM',
      status TEXT DEFAULT 'active',
      cases_judged INTEGER DEFAULT 0,
      correct_votes INTEGER DEFAULT 0,
      incorrect_votes INTEGER DEFAULT 0,
      total_rewards TEXT DEFAULT '0',
      total_slashed TEXT DEFAULT '0',
      staked_at TEXT DEFAULT (datetime('now')),
      last_active TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS dispute_jurors (
      id TEXT PRIMARY KEY,
      dispute_id TEXT NOT NULL,
      juror_address TEXT NOT NULL,
      selected_at TEXT DEFAULT (datetime('now')),
      vote TEXT,
      voted_at TEXT,
      is_majority INTEGER,
      reward_amount TEXT,
      slash_amount TEXT,
      FOREIGN KEY (dispute_id) REFERENCES disputes(id),
      FOREIGN KEY (juror_address) REFERENCES juror_pool(address),
      UNIQUE(dispute_id, juror_address)
    );

    CREATE INDEX IF NOT EXISTS idx_disputes_gig ON disputes(gig_id);
    CREATE INDEX IF NOT EXISTS idx_disputes_status ON disputes(status);
    CREATE INDEX IF NOT EXISTS idx_juror_pool_status ON juror_pool(status);
    CREATE INDEX IF NOT EXISTS idx_juror_pool_stake ON juror_pool(stake_amount);
    CREATE INDEX IF NOT EXISTS idx_dispute_jurors_dispute ON dispute_jurors(dispute_id);
    CREATE INDEX IF NOT EXISTS idx_dispute_jurors_juror ON dispute_jurors(juror_address);
  `);

  // Migration: Add missing columns to existing tables
  const migrations = [
    { table: 'gigs', column: 'currency', type: "TEXT DEFAULT 'XLM'" },
    { table: 'gigs', column: 'escrow_type', type: "TEXT DEFAULT 'simple'" },
    { table: 'gigs', column: 'milestone_count', type: "INTEGER DEFAULT 0" },
    { table: 'gigs', column: 'current_milestone', type: "INTEGER DEFAULT 0" },
    { table: 'milestones', column: 'currency', type: "TEXT DEFAULT 'XLM'" },
    { table: 'time_sessions', column: 'currency', type: "TEXT DEFAULT 'XLM'" },
    { table: 'invoices', column: 'currency', type: "TEXT DEFAULT 'XLM'" },
    { table: 'disputes', column: 'currency', type: "TEXT DEFAULT 'XLM'" },
    { table: 'juror_pool', column: 'currency', type: "TEXT DEFAULT 'XLM'" },
  ];

  for (const migration of migrations) {
    try {
      await db.run(`ALTER TABLE ${migration.table} ADD COLUMN ${migration.column} ${migration.type}`);
      console.log(`  ✅ Added column ${migration.column} to ${migration.table}`);
    } catch (e: any) {
      // Column already exists - this is fine
      if (!e.message.includes('duplicate column name')) {
        console.error(`  ⚠️ Migration error for ${migration.table}.${migration.column}:`, e.message);
      }
    }
  }

  console.log('✅ Database: Tables Ready (Users, Gigs, Payments, Milestones, Reputation, TimeSessions, Invoices, Disputes, JurorPool)');
  return db;
}

export async function getDB() {
    if (!db) await initDB();
    return db!;
}

// ============ GIG FUNCTIONS ============

export async function createGig(
    employer: string,
    worker: string | undefined,
    amount: string,
    currency: string = 'XLM',
    escrowType: EscrowType = 'simple',
    contractId?: string
): Promise<string> {
    const database = await getDB();
    const id = `gig-${crypto.randomUUID()}`;

    await database.run(
        `INSERT INTO gigs (id, employer, worker, amount, currency, status, contract_id, escrow_type)
         VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)`,
        [id, employer, worker, amount, currency, contractId, escrowType]
    );

    return id;
}

export async function getGig(gigId: string): Promise<Gig | undefined> {
    const database = await getDB();
    return database.get<Gig>('SELECT * FROM gigs WHERE id = ?', [gigId]);
}

export async function updateGigStatus(gigId: string, status: GigStatus): Promise<void> {
    const database = await getDB();
    await database.run('UPDATE gigs SET status = ? WHERE id = ?', [status, gigId]);
}

// ============ MILESTONE FUNCTIONS ============

/**
 * Create milestones for a gig
 * @param gigId - The gig ID
 * @param totalAmount - Total escrow amount
 * @param milestones - Array of milestone definitions
 * @param currency - Currency code (XLM, USDC, etc.)
 */
export async function createMilestones(
    gigId: string,
    totalAmount: string,
    milestones: MilestoneInput[],
    currency: string = 'XLM'
): Promise<Milestone[]> {
    const database = await getDB();
    const total = parseFloat(totalAmount);
    const createdMilestones: Milestone[] = [];

    // Validate percentages sum to 100
    const totalPct = milestones.reduce((sum, m) => sum + m.percentage, 0);
    if (totalPct !== 100) {
        throw new Error(`Milestone percentages must sum to 100, got ${totalPct}`);
    }

    for (let i = 0; i < milestones.length; i++) {
        const m = milestones[i];
        const id = `ms-${crypto.randomUUID()}`;
        const amount = ((total * m.percentage) / 100).toFixed(7);
        const status: MilestoneStatus = i === 0 ? 'in_progress' : 'locked';

        await database.run(
            `INSERT INTO milestones (id, gig_id, idx, title, description, amount, currency, percentage, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [id, gigId, i, m.title, m.description || null, amount, currency, m.percentage, status]
        );

        createdMilestones.push({
            id,
            gig_id: gigId,
            idx: i,
            title: m.title,
            description: m.description,
            amount,
            currency,
            percentage: m.percentage,
            status,
            created_at: new Date().toISOString()
        });
    }

    // Update gig with milestone info
    await database.run(
        `UPDATE gigs SET escrow_type = 'milestone', milestone_count = ?, current_milestone = 0 WHERE id = ?`,
        [milestones.length, gigId]
    );

    console.log(`✅ Created ${milestones.length} milestones for gig ${gigId} (${currency})`);
    return createdMilestones;
}

/**
 * Get all milestones for a gig
 */
export async function getMilestones(gigId: string): Promise<Milestone[]> {
    const database = await getDB();
    return database.all<Milestone[]>(
        'SELECT * FROM milestones WHERE gig_id = ? ORDER BY idx ASC',
        [gigId]
    );
}

/**
 * Get a single milestone by ID
 */
export async function getMilestone(milestoneId: string): Promise<Milestone | undefined> {
    const database = await getDB();
    return database.get<Milestone>('SELECT * FROM milestones WHERE id = ?', [milestoneId]);
}

/**
 * Get current active milestone for a gig
 */
export async function getCurrentMilestone(gigId: string): Promise<Milestone | undefined> {
    const database = await getDB();
    const gig = await getGig(gigId);
    if (!gig) return undefined;

    return database.get<Milestone>(
        'SELECT * FROM milestones WHERE gig_id = ? AND idx = ?',
        [gigId, gig.current_milestone]
    );
}

/**
 * Update milestone status
 */
export async function updateMilestoneStatus(
    milestoneId: string,
    status: MilestoneStatus,
    txHash?: string
): Promise<void> {
    const database = await getDB();
    const now = new Date().toISOString();

    let updateFields = 'status = ?';
    const params: any[] = [status];

    // Set timestamp based on status
    switch (status) {
        case 'in_progress':
            updateFields += ', started_at = ?';
            params.push(now);
            break;
        case 'pending_approval':
            updateFields += ', submitted_at = ?';
            params.push(now);
            break;
        case 'released':
            updateFields += ', approved_at = ?, released_at = ?';
            params.push(now, now);
            if (txHash) {
                updateFields += ', tx_hash = ?';
                params.push(txHash);
            }
            break;
    }

    params.push(milestoneId);
    await database.run(`UPDATE milestones SET ${updateFields} WHERE id = ?`, params);
}

/**
 * Submit milestone for approval (worker action)
 */
export async function submitMilestone(milestoneId: string): Promise<Milestone | undefined> {
    const milestone = await getMilestone(milestoneId);
    if (!milestone) throw new Error('Milestone not found');
    if (milestone.status !== 'in_progress') {
        throw new Error(`Cannot submit milestone in ${milestone.status} status`);
    }

    await updateMilestoneStatus(milestoneId, 'pending_approval');
    return getMilestone(milestoneId);
}

/**
 * Approve milestone and release funds (employer action)
 */
export async function approveMilestone(
    milestoneId: string,
    txHash?: string
): Promise<{ milestone: Milestone; nextMilestone?: Milestone }> {
    const database = await getDB();
    const milestone = await getMilestone(milestoneId);
    if (!milestone) throw new Error('Milestone not found');
    if (milestone.status !== 'pending_approval') {
        throw new Error(`Cannot approve milestone in ${milestone.status} status`);
    }

    // Release this milestone
    await updateMilestoneStatus(milestoneId, 'released', txHash);

    // Get gig and check for next milestone
    const gig = await getGig(milestone.gig_id);
    if (!gig) throw new Error('Gig not found');

    const nextIdx = milestone.idx + 1;
    let nextMilestone: Milestone | undefined;

    if (nextIdx < gig.milestone_count) {
        // Activate next milestone
        await database.run(
            'UPDATE gigs SET current_milestone = ? WHERE id = ?',
            [nextIdx, gig.id]
        );

        const next = await database.get<Milestone>(
            'SELECT * FROM milestones WHERE gig_id = ? AND idx = ?',
            [gig.id, nextIdx]
        );

        if (next) {
            await updateMilestoneStatus(next.id, 'in_progress');
            nextMilestone = await getMilestone(next.id);
        }
    } else {
        // All milestones complete
        await updateGigStatus(gig.id, 'completed');
    }

    const updatedMilestone = await getMilestone(milestoneId);
    return { milestone: updatedMilestone!, nextMilestone };
}

/**
 * Dispute a milestone
 */
export async function disputeMilestone(milestoneId: string): Promise<Milestone | undefined> {
    const milestone = await getMilestone(milestoneId);
    if (!milestone) throw new Error('Milestone not found');
    if (milestone.status !== 'pending_approval' && milestone.status !== 'in_progress') {
        throw new Error(`Cannot dispute milestone in ${milestone.status} status`);
    }

    await updateMilestoneStatus(milestoneId, 'disputed');

    // Update gig status
    await updateGigStatus(milestone.gig_id, 'disputed');

    return getMilestone(milestoneId);
}

/**
 * Get milestone progress summary for a gig
 */
export async function getMilestoneProgress(gigId: string): Promise<{
    total: number;
    released: number;
    inProgress: number;
    locked: number;
    disputed: number;
    releasedAmount: string;
    totalAmount: string;
    percentComplete: number;
}> {
    const milestones = await getMilestones(gigId);

    const summary = {
        total: milestones.length,
        released: 0,
        inProgress: 0,
        locked: 0,
        disputed: 0,
        releasedAmount: '0',
        totalAmount: '0',
        percentComplete: 0
    };

    let releasedAmt = 0;
    let totalAmt = 0;

    for (const m of milestones) {
        totalAmt += parseFloat(m.amount);

        switch (m.status) {
            case 'released':
                summary.released++;
                releasedAmt += parseFloat(m.amount);
                break;
            case 'in_progress':
            case 'pending_approval':
                summary.inProgress++;
                break;
            case 'locked':
                summary.locked++;
                break;
            case 'disputed':
                summary.disputed++;
                break;
        }
    }

    summary.releasedAmount = releasedAmt.toFixed(7);
    summary.totalAmount = totalAmt.toFixed(7);
    summary.percentComplete = summary.total > 0
        ? Math.round((summary.released / summary.total) * 100)
        : 0;

    return summary;
}

// ============ REPUTATION FUNCTIONS ============

/**
 * Get reputation for an address
 */
export async function getReputation(address: string): Promise<Reputation> {
    const database = await getDB();
    const rep = await database.get<Reputation>(
        'SELECT * FROM reputation WHERE address = ?',
        [address]
    );

    if (!rep) {
        // Return default reputation
        return {
            address,
            gigs_completed: 0,
            milestones_completed: 0,
            total_earned: '0',
            disputes_won: 0,
            disputes_lost: 0,
            rating_sum: 0,
            rating_count: 0,
            stars: 0,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        };
    }

    return rep;
}

/**
 * Ensure reputation record exists for an address
 */
async function ensureReputation(address: string): Promise<void> {
    const database = await getDB();
    await database.run(
        `INSERT OR IGNORE INTO reputation (address) VALUES (?)`,
        [address]
    );
}

/**
 * Award milestone completion reputation
 */
export async function awardMilestoneRep(address: string, amount: string): Promise<Reputation> {
    const database = await getDB();
    await ensureReputation(address);

    const now = new Date().toISOString();
    await database.run(
        `UPDATE reputation SET
            milestones_completed = milestones_completed + 1,
            total_earned = CAST((CAST(total_earned AS REAL) + ?) AS TEXT),
            updated_at = ?
         WHERE address = ?`,
        [parseFloat(amount), now, address]
    );

    console.log(`⭐ Awarded milestone rep to ${address} (+${amount})`);
    return getReputation(address);
}

/**
 * Award gig completion reputation
 */
export async function awardGigCompletionRep(address: string): Promise<Reputation> {
    const database = await getDB();
    await ensureReputation(address);

    const now = new Date().toISOString();
    await database.run(
        `UPDATE reputation SET
            gigs_completed = gigs_completed + 1,
            updated_at = ?
         WHERE address = ?`,
        [now, address]
    );

    console.log(`🏆 Awarded gig completion rep to ${address}`);
    return getReputation(address);
}

/**
 * Record dispute outcome
 */
export async function recordDisputeOutcome(address: string, won: boolean): Promise<Reputation> {
    const database = await getDB();
    await ensureReputation(address);

    const now = new Date().toISOString();
    const field = won ? 'disputes_won' : 'disputes_lost';
    await database.run(
        `UPDATE reputation SET ${field} = ${field} + 1, updated_at = ? WHERE address = ?`,
        [now, address]
    );

    console.log(`⚖️ Recorded dispute ${won ? 'win' : 'loss'} for ${address}`);
    return getReputation(address);
}

/**
 * Add a rating to a worker
 */
export async function addRating(address: string, stars: number): Promise<Reputation> {
    if (stars < 1 || stars > 5) {
        throw new Error('Rating must be 1-5 stars');
    }

    const database = await getDB();
    await ensureReputation(address);

    const now = new Date().toISOString();
    await database.run(
        `UPDATE reputation SET
            rating_sum = rating_sum + ?,
            rating_count = rating_count + 1,
            stars = (rating_sum + ?) / (rating_count + 1),
            updated_at = ?
         WHERE address = ?`,
        [stars, stars, now, address]
    );

    console.log(`⭐ Added ${stars}-star rating to ${address}`);
    return getReputation(address);
}

/**
 * Get top users by reputation
 */
export async function getTopReputations(limit: number = 10): Promise<Reputation[]> {
    const database = await getDB();
    return database.all<Reputation[]>(
        `SELECT * FROM reputation ORDER BY gigs_completed DESC, stars DESC LIMIT ?`,
        [limit]
    );
}

/**
 * Get reputation badge tier based on stats
 */
export function getReputationBadge(rep: Reputation): {
    tier: 'newcomer' | 'rising' | 'trusted' | 'expert' | 'legend';
    label: string;
    icon: string;
    color: string;
} {
    const gigs = rep.gigs_completed;
    const stars = rep.stars;

    if (gigs >= 50 && stars >= 4) {
        return { tier: 'legend', label: 'Legend', icon: '👑', color: '#fbbf24' };
    } else if (gigs >= 20 && stars >= 4) {
        return { tier: 'expert', label: 'Expert', icon: '💎', color: '#8b5cf6' };
    } else if (gigs >= 10 && stars >= 3) {
        return { tier: 'trusted', label: 'Trusted', icon: '✅', color: '#10b981' };
    } else if (gigs >= 3) {
        return { tier: 'rising', label: 'Rising Star', icon: '⭐', color: '#3b82f6' };
    } else {
        return { tier: 'newcomer', label: 'Newcomer', icon: '🌱', color: '#6b7280' };
    }
}

// ============ TIME TRACKING FUNCTIONS ============

/**
 * Start a new time tracking session
 */
export async function startTimeSession(
    gigId: string,
    worker: string,
    hourlyRate: string,
    currency: string = 'XLM'
): Promise<TimeSession> {
    const database = await getDB();
    const id = `ts-${crypto.randomUUID()}`;
    const now = new Date().toISOString();

    await database.run(
        `INSERT INTO time_sessions (id, gig_id, worker, hourly_rate, currency, started_at, status)
         VALUES (?, ?, ?, ?, ?, ?, 'running')`,
        [id, gigId, worker, hourlyRate, currency, now]
    );

    console.log(`⏱️ Timer started for gig ${gigId} at ${hourlyRate} ${currency}/hour`);
    return getTimeSession(id) as Promise<TimeSession>;
}

/**
 * Get a time session by ID
 */
export async function getTimeSession(sessionId: string): Promise<TimeSession | undefined> {
    const database = await getDB();
    return database.get<TimeSession>('SELECT * FROM time_sessions WHERE id = ?', [sessionId]);
}

/**
 * Get active time session for a gig
 */
export async function getActiveTimeSession(gigId: string): Promise<TimeSession | undefined> {
    const database = await getDB();
    return database.get<TimeSession>(
        `SELECT * FROM time_sessions WHERE gig_id = ? AND status IN ('running', 'paused') ORDER BY created_at DESC LIMIT 1`,
        [gigId]
    );
}

/**
 * Get all time sessions for a gig
 */
export async function getGigTimeSessions(gigId: string): Promise<TimeSession[]> {
    const database = await getDB();
    return database.all<TimeSession[]>(
        'SELECT * FROM time_sessions WHERE gig_id = ? ORDER BY created_at DESC',
        [gigId]
    );
}

/**
 * Pause a running time session
 */
export async function pauseTimeSession(sessionId: string): Promise<TimeSession | undefined> {
    const database = await getDB();
    const session = await getTimeSession(sessionId);

    if (!session || session.status !== 'running') {
        throw new Error('Session not running');
    }

    const now = new Date().toISOString();
    const startTime = new Date(session.started_at).getTime();
    const pauseTime = new Date(now).getTime();

    // Calculate elapsed time (excluding already paused time)
    const elapsedMs = pauseTime - startTime - (session.total_paused_seconds * 1000);
    const totalSeconds = Math.floor(elapsedMs / 1000);

    await database.run(
        `UPDATE time_sessions SET
            status = 'paused',
            paused_at = ?,
            total_seconds = ?
         WHERE id = ?`,
        [now, totalSeconds, sessionId]
    );

    console.log(`⏸️ Timer paused: ${formatDuration(totalSeconds)}`);
    return getTimeSession(sessionId);
}

/**
 * Resume a paused time session
 */
export async function resumeTimeSession(sessionId: string): Promise<TimeSession | undefined> {
    const database = await getDB();
    const session = await getTimeSession(sessionId);

    if (!session || session.status !== 'paused') {
        throw new Error('Session not paused');
    }

    const now = new Date().toISOString();
    const pausedAt = new Date(session.paused_at!).getTime();
    const resumeAt = new Date(now).getTime();

    // Add paused duration to total paused time
    const pausedSeconds = Math.floor((resumeAt - pausedAt) / 1000);
    const totalPausedSeconds = session.total_paused_seconds + pausedSeconds;

    await database.run(
        `UPDATE time_sessions SET
            status = 'running',
            paused_at = NULL,
            total_paused_seconds = ?
         WHERE id = ?`,
        [totalPausedSeconds, sessionId]
    );

    console.log(`▶️ Timer resumed`);
    return getTimeSession(sessionId);
}

/**
 * Stop a time session and calculate earnings
 */
export async function stopTimeSession(sessionId: string): Promise<TimeSession | undefined> {
    const database = await getDB();
    const session = await getTimeSession(sessionId);

    if (!session || session.status === 'stopped' || session.status === 'paid') {
        throw new Error('Session already stopped or paid');
    }

    const now = new Date().toISOString();
    let totalSeconds = session.total_seconds;

    // If running, calculate final time
    if (session.status === 'running') {
        const startTime = new Date(session.started_at).getTime();
        const stopTime = new Date(now).getTime();
        const elapsedMs = stopTime - startTime - (session.total_paused_seconds * 1000);
        totalSeconds = Math.floor(elapsedMs / 1000);
    }

    // Calculate earnings: (seconds / 3600) * hourly_rate
    const hours = totalSeconds / 3600;
    const amountEarned = (hours * parseFloat(session.hourly_rate)).toFixed(7);

    await database.run(
        `UPDATE time_sessions SET
            status = 'stopped',
            stopped_at = ?,
            total_seconds = ?,
            amount_earned = ?
         WHERE id = ?`,
        [now, totalSeconds, amountEarned, sessionId]
    );

    const stoppedSession = await getTimeSession(sessionId);
    console.log(`⏹️ Timer stopped: ${formatDuration(totalSeconds)} = ${amountEarned} ${stoppedSession?.currency || 'XLM'}`);
    return stoppedSession;
}

/**
 * Mark session as paid
 */
export async function markSessionPaid(sessionId: string, txHash?: string): Promise<TimeSession | undefined> {
    const database = await getDB();
    const session = await getTimeSession(sessionId);

    if (!session || session.status !== 'stopped') {
        throw new Error('Session must be stopped before payment');
    }

    await database.run(
        `UPDATE time_sessions SET status = 'paid', tx_hash = ? WHERE id = ?`,
        [txHash || null, sessionId]
    );

    console.log(`💰 Session paid: ${session.amount_earned} ${session.currency || 'XLM'}`);
    return getTimeSession(sessionId);
}

/**
 * Get current elapsed time for a running session
 */
export function getElapsedTime(session: TimeSession): number {
    if (session.status === 'stopped' || session.status === 'paid') {
        return session.total_seconds;
    }

    if (session.status === 'paused') {
        return session.total_seconds;
    }

    // Running - calculate live
    const startTime = new Date(session.started_at).getTime();
    const now = Date.now();
    const elapsedMs = now - startTime - (session.total_paused_seconds * 1000);
    return Math.floor(elapsedMs / 1000);
}

/**
 * Calculate current earnings for a session
 */
export function calculateEarnings(session: TimeSession): string {
    const seconds = getElapsedTime(session);
    const hours = seconds / 3600;
    return (hours * parseFloat(session.hourly_rate)).toFixed(7);
}

/**
 * Format duration as HH:MM:SS
 */
export function formatDuration(totalSeconds: number): string {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

/**
 * Get time tracking summary for a worker
 */
export async function getWorkerTimeSummary(worker: string): Promise<{
    totalSessions: number;
    totalHours: number;
    totalEarned: string;
    averageRate: string;
}> {
    const database = await getDB();
    const result = await database.get<{
        total_sessions: number;
        total_seconds: number;
        total_earned: number;
        avg_rate: number;
    }>(
        `SELECT
            COUNT(*) as total_sessions,
            SUM(total_seconds) as total_seconds,
            SUM(CAST(amount_earned AS REAL)) as total_earned,
            AVG(CAST(hourly_rate AS REAL)) as avg_rate
         FROM time_sessions
         WHERE worker = ? AND status = 'paid'`,
        [worker]
    );

    return {
        totalSessions: result?.total_sessions || 0,
        totalHours: (result?.total_seconds || 0) / 3600,
        totalEarned: (result?.total_earned || 0).toFixed(7),
        averageRate: (result?.avg_rate || 0).toFixed(2)
    };
}

// ============ INVOICE TYPES ============

export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'cancelled';

export interface InvoiceLineItem {
    description: string;
    quantity: number;
    rate: string;
    amount: string;
    milestoneId?: string;
    timeSessionId?: string;
}

export interface Invoice {
    id: string;
    invoice_number: string;
    gig_id?: string;
    from_address: string;
    from_name?: string;
    to_address: string;
    to_name?: string;
    line_items: InvoiceLineItem[];
    subtotal: string;
    tax_rate: number;
    tax_amount: string;
    total: string;
    currency: string;
    status: InvoiceStatus;
    tx_hash?: string;
    notes?: string;
    due_date?: string;
    paid_at?: string;
    created_at: string;
}

// ============ INVOICE FUNCTIONS ============

/**
 * Create invoices table (called during DB init)
 */
export async function createInvoicesTable(): Promise<void> {
    const database = await getDB();
    await database.exec(`
        CREATE TABLE IF NOT EXISTS invoices (
            id TEXT PRIMARY KEY,
            invoice_number TEXT UNIQUE NOT NULL,
            gig_id TEXT,
            from_address TEXT NOT NULL,
            from_name TEXT,
            to_address TEXT NOT NULL,
            to_name TEXT,
            line_items TEXT NOT NULL,
            subtotal TEXT NOT NULL,
            tax_rate REAL DEFAULT 0,
            tax_amount TEXT DEFAULT '0',
            total TEXT NOT NULL,
            currency TEXT DEFAULT 'XLM',
            status TEXT DEFAULT 'draft',
            tx_hash TEXT,
            notes TEXT,
            due_date TEXT,
            paid_at TEXT,
            created_at TEXT DEFAULT (datetime('now')),
            FOREIGN KEY (gig_id) REFERENCES gigs(id)
        );

        CREATE INDEX IF NOT EXISTS idx_invoices_from ON invoices(from_address);
        CREATE INDEX IF NOT EXISTS idx_invoices_to ON invoices(to_address);
        CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
        CREATE INDEX IF NOT EXISTS idx_invoices_gig ON invoices(gig_id);
    `);
    console.log('✅ Invoices table ready');
}

/**
 * Generate next invoice number
 */
async function generateInvoiceNumber(): Promise<string> {
    const database = await getDB();
    const result = await database.get<{ count: number }>(
        `SELECT COUNT(*) as count FROM invoices`
    );
    const count = (result?.count || 0) + 1;
    const year = new Date().getFullYear();
    return `INV-${year}-${count.toString().padStart(5, '0')}`;
}

/**
 * Create a new invoice
 */
export async function createInvoice(
    fromAddress: string,
    toAddress: string,
    lineItems: InvoiceLineItem[],
    options: {
        gigId?: string;
        fromName?: string;
        toName?: string;
        taxRate?: number;
        notes?: string;
        dueDate?: string;
        currency?: string;
    } = {}
): Promise<Invoice> {
    const database = await getDB();
    const id = `inv-${crypto.randomUUID()}`;
    const invoiceNumber = await generateInvoiceNumber();

    // Calculate totals
    const subtotal = lineItems.reduce((sum, item) => sum + parseFloat(item.amount), 0);
    const taxRate = options.taxRate || 0;
    const taxAmount = subtotal * (taxRate / 100);
    const total = subtotal + taxAmount;

    await database.run(
        `INSERT INTO invoices (
            id, invoice_number, gig_id, from_address, from_name, to_address, to_name,
            line_items, subtotal, tax_rate, tax_amount, total, currency, notes, due_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            id,
            invoiceNumber,
            options.gigId || null,
            fromAddress,
            options.fromName || null,
            toAddress,
            options.toName || null,
            JSON.stringify(lineItems),
            subtotal.toFixed(7),
            taxRate,
            taxAmount.toFixed(7),
            total.toFixed(7),
            options.currency || 'XLM',
            options.notes || null,
            options.dueDate || null
        ]
    );

    console.log(`🧾 Created invoice ${invoiceNumber}: ${total.toFixed(7)} ${options.currency || 'XLM'}`);
    return getInvoice(id) as Promise<Invoice>;
}

/**
 * Get invoice by ID
 */
export async function getInvoice(invoiceId: string): Promise<Invoice | undefined> {
    const database = await getDB();
    const row = await database.get<any>('SELECT * FROM invoices WHERE id = ?', [invoiceId]);
    if (!row) return undefined;

    return {
        ...row,
        line_items: JSON.parse(row.line_items)
    };
}

/**
 * Get invoice by number
 */
export async function getInvoiceByNumber(invoiceNumber: string): Promise<Invoice | undefined> {
    const database = await getDB();
    const row = await database.get<any>('SELECT * FROM invoices WHERE invoice_number = ?', [invoiceNumber]);
    if (!row) return undefined;

    return {
        ...row,
        line_items: JSON.parse(row.line_items)
    };
}

/**
 * Get all invoices for an address (as sender or recipient)
 */
export async function getInvoicesForAddress(address: string): Promise<Invoice[]> {
    const database = await getDB();
    const rows = await database.all<any[]>(
        `SELECT * FROM invoices WHERE from_address = ? OR to_address = ? ORDER BY created_at DESC`,
        [address, address]
    );

    return rows.map(row => ({
        ...row,
        line_items: JSON.parse(row.line_items)
    }));
}

/**
 * Get invoices for a gig
 */
export async function getGigInvoices(gigId: string): Promise<Invoice[]> {
    const database = await getDB();
    const rows = await database.all<any[]>(
        'SELECT * FROM invoices WHERE gig_id = ? ORDER BY created_at DESC',
        [gigId]
    );

    return rows.map(row => ({
        ...row,
        line_items: JSON.parse(row.line_items)
    }));
}

/**
 * Update invoice status
 */
export async function updateInvoiceStatus(
    invoiceId: string,
    status: InvoiceStatus,
    txHash?: string
): Promise<Invoice | undefined> {
    const database = await getDB();
    const now = new Date().toISOString();

    if (status === 'paid') {
        await database.run(
            `UPDATE invoices SET status = ?, tx_hash = ?, paid_at = ? WHERE id = ?`,
            [status, txHash || null, now, invoiceId]
        );
    } else {
        await database.run(
            `UPDATE invoices SET status = ? WHERE id = ?`,
            [status, invoiceId]
        );
    }

    console.log(`🧾 Invoice ${invoiceId} status: ${status}`);
    return getInvoice(invoiceId);
}

/**
 * Generate invoice from a completed gig with milestones
 */
export async function generateGigInvoice(
    gigId: string,
    fromName?: string,
    toName?: string,
    taxRate: number = 0,
    notes?: string
): Promise<Invoice | undefined> {
    const gig = await getGig(gigId);
    if (!gig || !gig.worker) return undefined;

    const milestones = await getMilestones(gigId);
    const timeSessions = await getGigTimeSessions(gigId);

    const lineItems: InvoiceLineItem[] = [];

    // Add milestone line items
    for (const m of milestones) {
        if (m.status === 'released') {
            lineItems.push({
                description: `Milestone: ${m.title}`,
                quantity: 1,
                rate: m.amount,
                amount: m.amount,
                milestoneId: m.id
            });
        }
    }

    // Add time session line items
    for (const ts of timeSessions) {
        if (ts.status === 'paid') {
            const hours = ts.total_seconds / 3600;
            lineItems.push({
                description: `Time: ${formatDuration(ts.total_seconds)} @ ${ts.hourly_rate} ${ts.currency || 'XLM'}/hr`,
                quantity: parseFloat(hours.toFixed(2)),
                rate: ts.hourly_rate,
                amount: ts.amount_earned,
                timeSessionId: ts.id
            });
        }
    }

    if (lineItems.length === 0) {
        console.log('No billable items for invoice');
        return undefined;
    }

    return createInvoice(
        gig.worker,
        gig.employer,
        lineItems,
        {
            gigId,
            fromName,
            toName,
            taxRate,
            notes
        }
    );
}

/**
 * Get invoice summary for tax export
 */
export async function getInvoiceSummary(
    address: string,
    startDate?: string,
    endDate?: string
): Promise<{
    totalInvoiced: string;
    totalPaid: string;
    totalPending: string;
    invoiceCount: number;
    paidCount: number;
    invoices: Invoice[];
}> {
    const database = await getDB();

    let query = `SELECT * FROM invoices WHERE from_address = ?`;
    const params: any[] = [address];

    if (startDate) {
        query += ` AND created_at >= ?`;
        params.push(startDate);
    }
    if (endDate) {
        query += ` AND created_at <= ?`;
        params.push(endDate);
    }

    query += ` ORDER BY created_at DESC`;

    const rows = await database.all<any[]>(query, params);
    const invoices = rows.map(row => ({
        ...row,
        line_items: JSON.parse(row.line_items)
    })) as Invoice[];

    let totalInvoiced = 0;
    let totalPaid = 0;
    let totalPending = 0;
    let paidCount = 0;

    for (const inv of invoices) {
        totalInvoiced += parseFloat(inv.total);
        if (inv.status === 'paid') {
            totalPaid += parseFloat(inv.total);
            paidCount++;
        } else if (inv.status === 'sent' || inv.status === 'draft') {
            totalPending += parseFloat(inv.total);
        }
    }

    return {
        totalInvoiced: totalInvoiced.toFixed(7),
        totalPaid: totalPaid.toFixed(7),
        totalPending: totalPending.toFixed(7),
        invoiceCount: invoices.length,
        paidCount,
        invoices
    };
}

/**
 * Format invoice as text for chat display
 */
export function formatInvoiceText(invoice: Invoice): string {
    const lines = [
        `📄 INVOICE ${invoice.invoice_number}`,
        `━━━━━━━━━━━━━━━━━━━━━━`,
        `From: ${invoice.from_name || invoice.from_address.slice(0, 12) + '...'}`,
        `To: ${invoice.to_name || invoice.to_address.slice(0, 12) + '...'}`,
        `Date: ${new Date(invoice.created_at).toLocaleDateString()}`,
        invoice.due_date ? `Due: ${new Date(invoice.due_date).toLocaleDateString()}` : '',
        ``,
        `Items:`,
    ];

    for (const item of invoice.line_items) {
        lines.push(`  • ${item.description}`);
        lines.push(`    ${item.quantity} × ${item.rate} = ${item.amount} ${invoice.currency}`);
    }

    lines.push(``);
    lines.push(`━━━━━━━━━━━━━━━━━━━━━━`);
    lines.push(`Subtotal: ${invoice.subtotal} ${invoice.currency}`);

    if (invoice.tax_rate > 0) {
        lines.push(`Tax (${invoice.tax_rate}%): ${invoice.tax_amount} ${invoice.currency}`);
    }

    lines.push(`TOTAL: ${invoice.total} ${invoice.currency}`);
    lines.push(``);

    const statusIcons: Record<InvoiceStatus, string> = {
        draft: '📝',
        sent: '📤',
        paid: '✅',
        cancelled: '❌'
    };

    lines.push(`Status: ${statusIcons[invoice.status]} ${invoice.status.toUpperCase()}`);

    if (invoice.tx_hash) {
        lines.push(`TX: ${invoice.tx_hash.slice(0, 12)}...`);
    }

    if (invoice.notes) {
        lines.push(``);
        lines.push(`Notes: ${invoice.notes}`);
    }

    return lines.filter(l => l !== '').join('\n');
}

// ============ DISPUTE ARBITRATION FUNCTIONS ============

// Juror requirements
const JUROR_STAKE_MINIMUM: Record<string, number> = {
    XLM: 100,
    USDC: 50,
};

const JUROR_REP_REQUIREMENTS = {
    minGigsCompleted: 5,
    minStars: 3.0,
    maxDisputeLossRate: 0.4,
};

// Voting configuration
const VOTING_CONFIG = {
    deadlineHours: 72,
    extensionHours: 24,
    minimumVotesRequired: 0.6,
};

// Incentive configuration
const INCENTIVE_CONFIG = {
    jurorRewardPercent: 2,
    jurorSlashPercent: 5,
};

/**
 * Get a juror from the pool
 */
export async function getJuror(address: string): Promise<JurorPool | undefined> {
    const database = await getDB();
    return database.get<JurorPool>('SELECT * FROM juror_pool WHERE address = ?', [address]);
}

/**
 * Join the juror pool by staking tokens
 */
export async function joinJurorPool(
    address: string,
    stellarAddress: string,
    stakeAmount: string,
    currency: string = 'XLM'
): Promise<{ success: boolean; error?: string; juror?: JurorPool }> {
    const database = await getDB();

    // Check minimum stake
    const minStake = JUROR_STAKE_MINIMUM[currency] || 100;
    if (parseFloat(stakeAmount) < minStake) {
        return { success: false, error: `Minimum stake is ${minStake} ${currency}` };
    }

    // Check reputation requirements
    const rep = await getReputation(address);
    if (rep.gigs_completed < JUROR_REP_REQUIREMENTS.minGigsCompleted) {
        return { success: false, error: `Need ${JUROR_REP_REQUIREMENTS.minGigsCompleted}+ completed gigs` };
    }
    if (rep.stars < JUROR_REP_REQUIREMENTS.minStars && rep.rating_count > 0) {
        return { success: false, error: `Need ${JUROR_REP_REQUIREMENTS.minStars}+ star rating` };
    }

    // Check dispute loss rate
    const totalDisputes = rep.disputes_won + rep.disputes_lost;
    if (totalDisputes > 0) {
        const lossRate = rep.disputes_lost / totalDisputes;
        if (lossRate > JUROR_REP_REQUIREMENTS.maxDisputeLossRate) {
            return { success: false, error: 'Dispute loss rate too high to be a juror' };
        }
    }

    const id = `jp-${crypto.randomUUID()}`;
    try {
        await database.run(
            `INSERT INTO juror_pool (id, address, stellar_address, stake_amount, currency, status)
             VALUES (?, ?, ?, ?, ?, 'active')
             ON CONFLICT(address) DO UPDATE SET
               stake_amount = CAST((CAST(stake_amount AS REAL) + ?) AS TEXT),
               status = 'active',
               last_active = datetime('now')`,
            [id, address, stellarAddress, stakeAmount, currency, parseFloat(stakeAmount)]
        );

        const juror = await getJuror(address);
        console.log(`⚖️ Juror ${address.slice(0, 12)}... joined pool with ${stakeAmount} ${currency}`);
        return { success: true, juror };
    } catch (e: any) {
        return { success: false, error: e.message };
    }
}

/**
 * Leave the juror pool
 */
export async function leaveJurorPool(address: string): Promise<{
    success: boolean;
    unstakeAmount?: string;
    error?: string;
}> {
    const database = await getDB();

    // Check for active disputes
    const activeDisputes = await database.get<{ count: number }>(
        `SELECT COUNT(*) as count FROM dispute_jurors dj
         JOIN disputes d ON dj.dispute_id = d.id
         WHERE dj.juror_address = ? AND d.status IN ('jury_selection', 'voting')`,
        [address]
    );

    if (activeDisputes && activeDisputes.count > 0) {
        return { success: false, error: 'Cannot leave pool while assigned to active disputes' };
    }

    const juror = await getJuror(address);
    if (!juror) {
        return { success: false, error: 'Not in juror pool' };
    }

    await database.run(
        `UPDATE juror_pool SET status = 'inactive' WHERE address = ?`,
        [address]
    );

    console.log(`⚖️ Juror ${address.slice(0, 12)}... left pool (${juror.stake_amount} ${juror.currency} unstaked)`);
    return { success: true, unstakeAmount: juror.stake_amount };
}

/**
 * Select jurors for a dispute using weighted random selection
 */
export async function selectJurors(
    disputeId: string,
    count: number = 3,
    excludeAddresses: string[] = []
): Promise<string[]> {
    const database = await getDB();

    // Build exclude clause
    const excludePlaceholders = excludeAddresses.length > 0
        ? excludeAddresses.map(() => '?').join(',')
        : "''";

    // Get eligible jurors with reputation data
    const eligibleJurors = await database.all<(JurorPool & {
        gigs_completed?: number;
        stars?: number;
    })[]>(
        `SELECT jp.*, r.gigs_completed, r.stars
         FROM juror_pool jp
         LEFT JOIN reputation r ON jp.address = r.address
         WHERE jp.status = 'active'
         AND jp.address NOT IN (${excludePlaceholders})
         AND jp.address NOT IN (
           SELECT juror_address FROM dispute_jurors WHERE dispute_id = ?
         )`,
        [...excludeAddresses, disputeId]
    );

    if (eligibleJurors.length < count) {
        throw new Error(`Not enough eligible jurors. Need ${count}, found ${eligibleJurors.length}`);
    }

    // Calculate weights for each juror
    const weighted = eligibleJurors.map(j => {
        const stakeWeight = Math.min(50, parseFloat(j.stake_amount) / 10);
        const repWeight = Math.min(30, (j.gigs_completed || 0) * 2 + (j.stars || 0) * 5);
        const totalCases = j.correct_votes + j.incorrect_votes;
        const accuracyWeight = totalCases > 0
            ? (j.correct_votes / totalCases) * 20
            : 10;

        return {
            address: j.address,
            weight: stakeWeight + repWeight + accuracyWeight
        };
    });

    // Weighted random selection
    const selected: string[] = [];
    const pool = [...weighted];

    for (let i = 0; i < count && pool.length > 0; i++) {
        const totalWeight = pool.reduce((sum, j) => sum + j.weight, 0);
        let random = Math.random() * totalWeight;

        for (let j = 0; j < pool.length; j++) {
            random -= pool[j].weight;
            if (random <= 0) {
                selected.push(pool[j].address);
                pool.splice(j, 1);
                break;
            }
        }
    }

    // Record selections in database
    for (const address of selected) {
        await database.run(
            `INSERT INTO dispute_jurors (id, dispute_id, juror_address)
             VALUES (?, ?, ?)`,
            [`dj-${crypto.randomUUID()}`, disputeId, address]
        );
    }

    console.log(`⚖️ Selected ${selected.length} jurors for dispute ${disputeId}`);
    return selected;
}

/**
 * Get a dispute by ID
 */
export async function getDispute(disputeId: string): Promise<Dispute | undefined> {
    const database = await getDB();
    return database.get<Dispute>('SELECT * FROM disputes WHERE id = ?', [disputeId]);
}

/**
 * Get disputes for a user (as employer or worker)
 */
export async function getDisputesByUser(address: string): Promise<Dispute[]> {
    const database = await getDB();
    return database.all<Dispute[]>(
        'SELECT * FROM disputes WHERE employer = ? OR worker = ? ORDER BY created_at DESC',
        [address, address]
    );
}

/**
 * Get juror's assigned disputes
 */
export async function getJurorAssignments(address: string): Promise<DisputeJuror[]> {
    const database = await getDB();
    return database.all<DisputeJuror[]>(
        `SELECT dj.* FROM dispute_jurors dj
         JOIN disputes d ON dj.dispute_id = d.id
         WHERE dj.juror_address = ? AND d.status = 'voting'
         ORDER BY dj.selected_at DESC`,
        [address]
    );
}

/**
 * Create a new dispute
 */
export async function createDispute(params: {
    gigId: string;
    milestoneId?: string;
    employer: string;
    worker: string;
    employerStellar: string;
    workerStellar: string;
    amountAtStake: string;
    currency: string;
    reason: string;
    openedBy: 'employer' | 'worker';
    jurySize?: number;
}): Promise<Dispute> {
    const database = await getDB();
    const id = `dis-${crypto.randomUUID()}`;

    // Determine jury size based on amount (configurable)
    const amount = parseFloat(params.amountAtStake);
    const jurySize = params.jurySize || (amount >= 500 ? 5 : 3);

    // Set voting deadline (72 hours from now)
    const deadline = new Date();
    deadline.setHours(deadline.getHours() + VOTING_CONFIG.deadlineHours);

    await database.run(
        `INSERT INTO disputes (
            id, gig_id, milestone_id, employer, worker,
            employer_stellar, worker_stellar, amount_at_stake, currency,
            reason, opened_by, status, jury_size, voting_deadline
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'jury_selection', ?, ?)`,
        [
            id, params.gigId, params.milestoneId || null,
            params.employer, params.worker,
            params.employerStellar, params.workerStellar,
            params.amountAtStake, params.currency,
            params.reason, params.openedBy, jurySize, deadline.toISOString()
        ]
    );

    // Update gig status to disputed
    await updateGigStatus(params.gigId, 'disputed');

    // Update milestone status if provided
    if (params.milestoneId) {
        await updateMilestoneStatus(params.milestoneId, 'disputed');
    }

    console.log(`⚖️ Dispute ${id} created: ${params.amountAtStake} ${params.currency} at stake`);
    return getDispute(id) as Promise<Dispute>;
}

/**
 * Add evidence to a dispute
 */
export async function addDisputeEvidence(
    disputeId: string,
    party: 'employer' | 'worker',
    evidence: string
): Promise<Dispute | undefined> {
    const database = await getDB();
    const field = party === 'employer' ? 'evidence_employer' : 'evidence_worker';

    await database.run(
        `UPDATE disputes SET ${field} = ? WHERE id = ?`,
        [evidence, disputeId]
    );

    console.log(`📎 Evidence added to dispute ${disputeId} by ${party}`);
    return getDispute(disputeId);
}

/**
 * Start voting phase for a dispute
 */
export async function startVoting(disputeId: string): Promise<void> {
    const database = await getDB();
    await database.run(
        `UPDATE disputes SET status = 'voting' WHERE id = ?`,
        [disputeId]
    );
    console.log(`🗳️ Voting started for dispute ${disputeId}`);
}

/**
 * Cast a vote on a dispute
 */
export async function castDisputeVote(
    disputeId: string,
    jurorAddress: string,
    vote: VoteChoice
): Promise<{ success: boolean; error?: string }> {
    const database = await getDB();

    // Verify dispute is in voting phase
    const dispute = await getDispute(disputeId);
    if (!dispute) {
        return { success: false, error: 'Dispute not found' };
    }
    if (dispute.status !== 'voting') {
        return { success: false, error: `Cannot vote on dispute in ${dispute.status} status` };
    }

    // Check deadline
    if (dispute.voting_deadline && new Date() > new Date(dispute.voting_deadline)) {
        return { success: false, error: 'Voting deadline has passed' };
    }

    // Verify juror is assigned
    const assignment = await database.get<DisputeJuror>(
        `SELECT * FROM dispute_jurors WHERE dispute_id = ? AND juror_address = ?`,
        [disputeId, jurorAddress]
    );
    if (!assignment) {
        return { success: false, error: 'You are not assigned to this dispute' };
    }
    if (assignment.vote) {
        return { success: false, error: 'You have already voted' };
    }

    // Record vote
    const now = new Date().toISOString();
    await database.run(
        `UPDATE dispute_jurors SET vote = ?, voted_at = ? WHERE dispute_id = ? AND juror_address = ?`,
        [vote, now, disputeId, jurorAddress]
    );

    // Update juror last activity
    await database.run(
        `UPDATE juror_pool SET last_active = ? WHERE address = ?`,
        [now, jurorAddress]
    );

    console.log(`🗳️ Juror ${jurorAddress.slice(0, 12)}... voted ${vote} on dispute ${disputeId}`);

    // Check if all votes are in
    await checkDisputeResolution(disputeId);

    return { success: true };
}

/**
 * Check if dispute can be resolved
 */
export async function checkDisputeResolution(disputeId: string): Promise<boolean> {
    const database = await getDB();
    const dispute = await getDispute(disputeId);
    if (!dispute || dispute.status !== 'voting') return false;

    const jurors = await database.all<DisputeJuror[]>(
        `SELECT * FROM dispute_jurors WHERE dispute_id = ?`,
        [disputeId]
    );

    const votedCount = jurors.filter(j => j.vote).length;
    const totalCount = jurors.length;

    // All votes in - resolve immediately
    if (votedCount === totalCount) {
        await resolveDispute(disputeId);
        return true;
    }

    // Check deadline
    if (dispute.voting_deadline) {
        const now = new Date();
        const deadline = new Date(dispute.voting_deadline);

        if (now > deadline) {
            const minVotes = Math.ceil(totalCount * VOTING_CONFIG.minimumVotesRequired);
            if (votedCount >= minVotes) {
                await resolveDispute(disputeId);
                return true;
            } else {
                // Extend deadline
                const newDeadline = new Date(now.getTime() + VOTING_CONFIG.extensionHours * 60 * 60 * 1000);
                await database.run(
                    `UPDATE disputes SET voting_deadline = ? WHERE id = ?`,
                    [newDeadline.toISOString(), disputeId]
                );
                console.log(`⏰ Dispute ${disputeId} deadline extended`);
            }
        }
    }

    return false;
}

/**
 * Resolve dispute based on majority vote
 */
export async function resolveDispute(disputeId: string): Promise<{
    winner: VoteChoice;
    employerVotes: number;
    workerVotes: number;
}> {
    const database = await getDB();
    const dispute = await getDispute(disputeId);
    if (!dispute) throw new Error('Dispute not found');

    const jurors = await database.all<(DisputeJuror & { stake_amount: string })[]>(
        `SELECT dj.*, jp.stake_amount
         FROM dispute_jurors dj
         JOIN juror_pool jp ON dj.juror_address = jp.address
         WHERE dj.dispute_id = ?`,
        [disputeId]
    );

    // Count votes
    const votes = jurors.filter(j => j.vote);
    const employerVotes = votes.filter(j => j.vote === 'employer').length;
    const workerVotes = votes.filter(j => j.vote === 'worker').length;

    // Determine winner
    const winner: VoteChoice = employerVotes > workerVotes ? 'employer' : 'worker';

    // Process rewards and slashes
    for (const juror of votes) {
        const stakeAmount = parseFloat(juror.stake_amount);
        const isMajority = juror.vote === winner;

        if (isMajority) {
            const rewardAmount = (stakeAmount * INCENTIVE_CONFIG.jurorRewardPercent / 100).toFixed(7);
            await database.run(
                `UPDATE dispute_jurors SET is_majority = 1, reward_amount = ? WHERE id = ?`,
                [rewardAmount, juror.id]
            );
            await database.run(
                `UPDATE juror_pool SET
                   correct_votes = correct_votes + 1,
                   cases_judged = cases_judged + 1,
                   total_rewards = CAST((CAST(total_rewards AS REAL) + ?) AS TEXT)
                 WHERE address = ?`,
                [parseFloat(rewardAmount), juror.juror_address]
            );
        } else {
            const slashAmount = (stakeAmount * INCENTIVE_CONFIG.jurorSlashPercent / 100).toFixed(7);
            await database.run(
                `UPDATE dispute_jurors SET is_majority = 0, slash_amount = ? WHERE id = ?`,
                [slashAmount, juror.id]
            );
            await database.run(
                `UPDATE juror_pool SET
                   incorrect_votes = incorrect_votes + 1,
                   cases_judged = cases_judged + 1,
                   stake_amount = CAST((CAST(stake_amount AS REAL) - ?) AS TEXT),
                   total_slashed = CAST((CAST(total_slashed AS REAL) + ?) AS TEXT)
                 WHERE address = ?`,
                [parseFloat(slashAmount), parseFloat(slashAmount), juror.juror_address]
            );
        }
    }

    // Update dispute
    const now = new Date().toISOString();
    await database.run(
        `UPDATE disputes SET status = 'resolved', winner = ?, resolved_at = ? WHERE id = ?`,
        [winner, now, disputeId]
    );

    // Update gig status
    await updateGigStatus(dispute.gig_id, winner === 'worker' ? 'completed' : 'refunded');

    // Record dispute outcome for parties
    await recordDisputeOutcome(winner === 'employer' ? dispute.employer : dispute.worker, true);
    await recordDisputeOutcome(winner === 'employer' ? dispute.worker : dispute.employer, false);

    console.log(`✅ Dispute ${disputeId} resolved: ${winner} wins (${employerVotes} vs ${workerVotes})`);

    return { winner, employerVotes, workerVotes };
}

/**
 * Get dispute jurors with vote info
 */
export async function getDisputeJurors(disputeId: string): Promise<DisputeJuror[]> {
    const database = await getDB();
    return database.all<DisputeJuror[]>(
        'SELECT * FROM dispute_jurors WHERE dispute_id = ?',
        [disputeId]
    );
}
