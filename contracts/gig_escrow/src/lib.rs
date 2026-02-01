#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, Address, Env, String, Symbol, Vec};

#[contracttype]
pub enum DataKey {
    Employer,
    Worker,
    Amount,
    Status,
    Admin,
    Paused,
    // Milestone support
    MilestoneCount,
    Milestone(u32),
    CurrentMilestone,
    EscrowType, // 0 = simple, 1 = milestone
    // Reputation support
    Reputation(Address),
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Status {
    Pending = 0,
    Funded = 1,
    Released = 2,
    Refunded = 3,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum MilestoneStatus {
    Locked = 0,
    InProgress = 1,
    PendingApproval = 2,
    Released = 3,
    Disputed = 4,
}

#[contracttype]
#[derive(Clone, Debug)]
pub struct MilestoneData {
    pub index: u32,
    pub description: String,
    pub amount: i128,
    pub percentage: u32,
    pub status: MilestoneStatus,
}

#[contracttype]
#[derive(Clone, Debug)]
pub struct Reputation {
    pub gigs_completed: u32,
    pub milestones_completed: u32,
    pub total_earned: i128,
    pub disputes_won: u32,
    pub disputes_lost: u32,
    pub rating_sum: u32,
    pub rating_count: u32,
    pub stars: u32, // Computed: rating_sum / rating_count (1-5)
}

#[contract]
pub struct GigEscrowContract;

#[contractimpl]
impl GigEscrowContract {
    // ============ ADMIN FUNCTIONS ============

    pub fn init(env: Env, admin: Address) {
        if env.storage().instance().has(&DataKey::Admin) {
            panic!("Already initialized");
        }
        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::Paused, &false);
    }

    pub fn set_pause(env: Env, paused: bool) {
        let admin: Address = env.storage().instance().get(&DataKey::Admin).unwrap();
        admin.require_auth();
        env.storage().instance().set(&DataKey::Paused, &paused);
    }

    pub fn set_admin(env: Env, new_admin: Address) {
        let admin: Address = env.storage().instance().get(&DataKey::Admin).unwrap();
        admin.require_auth();
        env.storage().instance().set(&DataKey::Admin, &new_admin);
    }

    // ============ SIMPLE ESCROW (Legacy) ============

    pub fn initialize(env: Env, employer: Address, worker: Address, amount: i128) {
        let paused: bool = env.storage().instance().get(&DataKey::Paused).unwrap_or(false);
        if paused { panic!("Contract is paused"); }

        employer.require_auth();

        if env.storage().instance().has(&DataKey::Status) {
            panic!("Already initialized");
        }

        env.storage().instance().set(&DataKey::Employer, &employer);
        env.storage().instance().set(&DataKey::Worker, &worker);
        env.storage().instance().set(&DataKey::Amount, &amount);
        env.storage().instance().set(&DataKey::Status, &Status::Funded);
        env.storage().instance().set(&DataKey::EscrowType, &0u32); // Simple escrow

        env.events().publish(
            (Symbol::new(&env, "gig_funded"),),
            (employer, worker, amount),
        );
    }

    pub fn release(env: Env) {
        let paused: bool = env.storage().instance().get(&DataKey::Paused).unwrap_or(false);
        if paused { panic!("Contract is paused"); }

        let employer: Address = env.storage().instance().get(&DataKey::Employer).unwrap();
        let worker: Address = env.storage().instance().get(&DataKey::Worker).unwrap();
        let amount: i128 = env.storage().instance().get(&DataKey::Amount).unwrap();
        let status: Status = env.storage().instance().get(&DataKey::Status).unwrap();

        employer.require_auth();
        if status != Status::Funded {
            panic!("Not funded or already closed");
        }

        env.storage().instance().set(&DataKey::Status, &Status::Released);

        // Award reputation for simple escrow completion
        Self::award_milestone_rep(&env, &worker, amount);
        Self::award_gig_completion_rep(&env, &worker);

        env.events().publish(
            (Symbol::new(&env, "gig_released"),),
            (worker, amount),
        );
    }

    pub fn refund(env: Env) {
        let paused: bool = env.storage().instance().get(&DataKey::Paused).unwrap_or(false);
        if paused { panic!("Contract is paused"); }

        let employer: Address = env.storage().instance().get(&DataKey::Employer).unwrap();
        let status: Status = env.storage().instance().get(&DataKey::Status).unwrap();

        employer.require_auth();

        if status != Status::Funded {
            panic!("Cannot refund");
        }

        env.storage().instance().set(&DataKey::Status, &Status::Refunded);

        env.events().publish(
            (Symbol::new(&env, "gig_refunded"),),
            (employer,),
        );
    }

    pub fn force_refund(env: Env) {
        let admin: Address = env.storage().instance().get(&DataKey::Admin).unwrap();
        admin.require_auth();

        let employer: Address = env.storage().instance().get(&DataKey::Employer).unwrap();
        env.storage().instance().set(&DataKey::Status, &Status::Refunded);

        env.events().publish(
            (Symbol::new(&env, "admin_force_refund"),),
            (employer,),
        );
    }

    // ============ MILESTONE ESCROW ============

    /// Initialize escrow with milestones
    /// milestones: Vec of (description, percentage) tuples
    pub fn initialize_with_milestones(
        env: Env,
        employer: Address,
        worker: Address,
        total_amount: i128,
        descriptions: Vec<String>,
        percentages: Vec<u32>,
    ) {
        let paused: bool = env.storage().instance().get(&DataKey::Paused).unwrap_or(false);
        if paused { panic!("Contract is paused"); }

        employer.require_auth();

        if env.storage().instance().has(&DataKey::Status) {
            panic!("Already initialized");
        }

        // Validate percentages sum to 100
        let mut total_pct: u32 = 0;
        for i in 0..percentages.len() {
            total_pct += percentages.get(i).unwrap();
        }
        if total_pct != 100 {
            panic!("Percentages must sum to 100");
        }

        // Save base state
        env.storage().instance().set(&DataKey::Employer, &employer);
        env.storage().instance().set(&DataKey::Worker, &worker);
        env.storage().instance().set(&DataKey::Amount, &total_amount);
        env.storage().instance().set(&DataKey::Status, &Status::Funded);
        env.storage().instance().set(&DataKey::EscrowType, &1u32); // Milestone escrow
        env.storage().instance().set(&DataKey::MilestoneCount, &(descriptions.len() as u32));
        env.storage().instance().set(&DataKey::CurrentMilestone, &0u32);

        // Create milestones
        for i in 0..descriptions.len() {
            let pct = percentages.get(i).unwrap();
            let milestone_amount = (total_amount * pct as i128) / 100;

            let milestone = MilestoneData {
                index: i as u32,
                description: descriptions.get(i).unwrap(),
                amount: milestone_amount,
                percentage: pct,
                status: if i == 0 { MilestoneStatus::InProgress } else { MilestoneStatus::Locked },
            };

            env.storage().instance().set(&DataKey::Milestone(i as u32), &milestone);
        }

        env.events().publish(
            (Symbol::new(&env, "milestone_escrow_created"),),
            (employer.clone(), worker.clone(), total_amount, descriptions.len()),
        );
    }

    /// Worker starts work on a milestone
    pub fn start_milestone(env: Env, index: u32) {
        let paused: bool = env.storage().instance().get(&DataKey::Paused).unwrap_or(false);
        if paused { panic!("Contract is paused"); }

        let worker: Address = env.storage().instance().get(&DataKey::Worker).unwrap();
        worker.require_auth();

        let current: u32 = env.storage().instance().get(&DataKey::CurrentMilestone).unwrap_or(0);
        if index != current {
            panic!("Can only start current milestone");
        }

        let mut milestone: MilestoneData = env.storage().instance().get(&DataKey::Milestone(index)).unwrap();
        if milestone.status != MilestoneStatus::Locked {
            panic!("Milestone not in locked state");
        }

        milestone.status = MilestoneStatus::InProgress;
        env.storage().instance().set(&DataKey::Milestone(index), &milestone);

        env.events().publish(
            (Symbol::new(&env, "milestone_started"),),
            (index,),
        );
    }

    /// Worker submits milestone for approval
    pub fn submit_milestone(env: Env, index: u32) {
        let paused: bool = env.storage().instance().get(&DataKey::Paused).unwrap_or(false);
        if paused { panic!("Contract is paused"); }

        let worker: Address = env.storage().instance().get(&DataKey::Worker).unwrap();
        worker.require_auth();

        let mut milestone: MilestoneData = env.storage().instance().get(&DataKey::Milestone(index)).unwrap();
        if milestone.status != MilestoneStatus::InProgress {
            panic!("Milestone not in progress");
        }

        milestone.status = MilestoneStatus::PendingApproval;
        env.storage().instance().set(&DataKey::Milestone(index), &milestone);

        env.events().publish(
            (Symbol::new(&env, "milestone_submitted"),),
            (index,),
        );
    }

    /// Employer approves milestone and releases funds
    pub fn approve_milestone(env: Env, index: u32) {
        let paused: bool = env.storage().instance().get(&DataKey::Paused).unwrap_or(false);
        if paused { panic!("Contract is paused"); }

        let employer: Address = env.storage().instance().get(&DataKey::Employer).unwrap();
        let worker: Address = env.storage().instance().get(&DataKey::Worker).unwrap();
        employer.require_auth();

        let mut milestone: MilestoneData = env.storage().instance().get(&DataKey::Milestone(index)).unwrap();
        if milestone.status != MilestoneStatus::PendingApproval {
            panic!("Milestone not pending approval");
        }

        // Release funds for this milestone
        milestone.status = MilestoneStatus::Released;
        env.storage().instance().set(&DataKey::Milestone(index), &milestone);

        // Award reputation for milestone completion
        Self::award_milestone_rep(&env, &worker, milestone.amount);

        // Move to next milestone
        let count: u32 = env.storage().instance().get(&DataKey::MilestoneCount).unwrap();
        let next_index = index + 1;

        if next_index < count {
            // Activate next milestone
            env.storage().instance().set(&DataKey::CurrentMilestone, &next_index);
            let mut next_milestone: MilestoneData = env.storage().instance().get(&DataKey::Milestone(next_index)).unwrap();
            next_milestone.status = MilestoneStatus::InProgress;
            env.storage().instance().set(&DataKey::Milestone(next_index), &next_milestone);
        } else {
            // All milestones complete - award gig completion reputation
            env.storage().instance().set(&DataKey::Status, &Status::Released);
            Self::award_gig_completion_rep(&env, &worker);
        }

        env.events().publish(
            (Symbol::new(&env, "milestone_approved"),),
            (index, worker.clone(), milestone.amount),
        );
    }

    /// Employer disputes a milestone
    pub fn dispute_milestone(env: Env, index: u32) {
        let paused: bool = env.storage().instance().get(&DataKey::Paused).unwrap_or(false);
        if paused { panic!("Contract is paused"); }

        let employer: Address = env.storage().instance().get(&DataKey::Employer).unwrap();
        employer.require_auth();

        let mut milestone: MilestoneData = env.storage().instance().get(&DataKey::Milestone(index)).unwrap();
        if milestone.status != MilestoneStatus::PendingApproval && milestone.status != MilestoneStatus::InProgress {
            panic!("Cannot dispute this milestone");
        }

        milestone.status = MilestoneStatus::Disputed;
        env.storage().instance().set(&DataKey::Milestone(index), &milestone);

        env.events().publish(
            (Symbol::new(&env, "milestone_disputed"),),
            (index,),
        );
    }

    /// Admin resolves dispute with partial payment
    pub fn resolve_dispute(env: Env, index: u32, worker_percentage: u32) {
        let admin: Address = env.storage().instance().get(&DataKey::Admin).unwrap();
        let worker: Address = env.storage().instance().get(&DataKey::Worker).unwrap();
        admin.require_auth();

        if worker_percentage > 100 {
            panic!("Invalid percentage");
        }

        let mut milestone: MilestoneData = env.storage().instance().get(&DataKey::Milestone(index)).unwrap();
        if milestone.status != MilestoneStatus::Disputed {
            panic!("Milestone not disputed");
        }

        // Calculate split
        let worker_amount = (milestone.amount * worker_percentage as i128) / 100;
        let _employer_refund = milestone.amount - worker_amount;

        // Record dispute outcome (worker wins if they get >= 50%)
        let worker_won = worker_percentage >= 50;
        Self::record_dispute_outcome(&env, &worker, worker_won);

        // Award partial reputation if worker got any payment
        if worker_amount > 0 {
            Self::award_milestone_rep(&env, &worker, worker_amount);
        }

        // Mark as resolved (released with partial payment)
        milestone.status = MilestoneStatus::Released;
        env.storage().instance().set(&DataKey::Milestone(index), &milestone);

        // Move to next milestone or complete
        let count: u32 = env.storage().instance().get(&DataKey::MilestoneCount).unwrap();
        let next_index = index + 1;

        if next_index < count {
            env.storage().instance().set(&DataKey::CurrentMilestone, &next_index);
            let mut next_milestone: MilestoneData = env.storage().instance().get(&DataKey::Milestone(next_index)).unwrap();
            next_milestone.status = MilestoneStatus::InProgress;
            env.storage().instance().set(&DataKey::Milestone(next_index), &next_milestone);
        } else {
            env.storage().instance().set(&DataKey::Status, &Status::Released);
            Self::award_gig_completion_rep(&env, &worker);
        }

        env.events().publish(
            (Symbol::new(&env, "dispute_resolved"),),
            (index, worker_percentage, worker_amount),
        );
    }

    // ============ READ FUNCTIONS ============

    pub fn get_status(env: Env) -> Status {
        env.storage().instance().get(&DataKey::Status).unwrap_or(Status::Pending)
    }

    pub fn is_paused(env: Env) -> bool {
        env.storage().instance().get(&DataKey::Paused).unwrap_or(false)
    }

    pub fn get_escrow_type(env: Env) -> u32 {
        env.storage().instance().get(&DataKey::EscrowType).unwrap_or(0)
    }

    pub fn get_milestone_count(env: Env) -> u32 {
        env.storage().instance().get(&DataKey::MilestoneCount).unwrap_or(0)
    }

    pub fn get_current_milestone(env: Env) -> u32 {
        env.storage().instance().get(&DataKey::CurrentMilestone).unwrap_or(0)
    }

    pub fn get_milestone(env: Env, index: u32) -> MilestoneData {
        env.storage().instance().get(&DataKey::Milestone(index)).unwrap()
    }

    pub fn get_all_milestones(env: Env) -> Vec<MilestoneData> {
        let count: u32 = env.storage().instance().get(&DataKey::MilestoneCount).unwrap_or(0);
        let mut milestones = Vec::new(&env);

        for i in 0..count {
            let milestone: MilestoneData = env.storage().instance().get(&DataKey::Milestone(i)).unwrap();
            milestones.push_back(milestone);
        }

        milestones
    }

    // ============ REPUTATION FUNCTIONS ============

    /// Get reputation for an address
    pub fn get_reputation(env: Env, user: Address) -> Reputation {
        env.storage()
            .persistent()
            .get(&DataKey::Reputation(user))
            .unwrap_or(Reputation {
                gigs_completed: 0,
                milestones_completed: 0,
                total_earned: 0,
                disputes_won: 0,
                disputes_lost: 0,
                rating_sum: 0,
                rating_count: 0,
                stars: 0,
            })
    }

    /// Employer rates worker (1-5 stars) after gig completion
    pub fn rate_worker(env: Env, stars: u32) {
        if stars < 1 || stars > 5 {
            panic!("Rating must be 1-5 stars");
        }

        let employer: Address = env.storage().instance().get(&DataKey::Employer).unwrap();
        let worker: Address = env.storage().instance().get(&DataKey::Worker).unwrap();
        employer.require_auth();

        let status: Status = env.storage().instance().get(&DataKey::Status).unwrap();
        if status != Status::Released {
            panic!("Can only rate after gig completion");
        }

        let mut rep = Self::get_reputation(env.clone(), worker.clone());
        rep.rating_sum += stars;
        rep.rating_count += 1;
        rep.stars = rep.rating_sum / rep.rating_count;

        env.storage().persistent().set(&DataKey::Reputation(worker.clone()), &rep);

        env.events().publish(
            (Symbol::new(&env, "worker_rated"),),
            (worker, stars, rep.stars),
        );
    }

    /// Internal: Award reputation for milestone completion
    fn award_milestone_rep(env: &Env, worker: &Address, amount: i128) {
        let mut rep = Self::get_reputation(env.clone(), worker.clone());
        rep.milestones_completed += 1;
        rep.total_earned += amount;

        env.storage().persistent().set(&DataKey::Reputation(worker.clone()), &rep);

        env.events().publish(
            (Symbol::new(env, "reputation_earned"),),
            (worker.clone(), rep.milestones_completed, amount),
        );
    }

    /// Internal: Award reputation for gig completion
    fn award_gig_completion_rep(env: &Env, worker: &Address) {
        let mut rep = Self::get_reputation(env.clone(), worker.clone());
        rep.gigs_completed += 1;

        env.storage().persistent().set(&DataKey::Reputation(worker.clone()), &rep);

        env.events().publish(
            (Symbol::new(env, "gig_completed_rep"),),
            (worker.clone(), rep.gigs_completed),
        );
    }

    /// Internal: Record dispute outcome
    fn record_dispute_outcome(env: &Env, worker: &Address, won: bool) {
        let mut rep = Self::get_reputation(env.clone(), worker.clone());
        if won {
            rep.disputes_won += 1;
        } else {
            rep.disputes_lost += 1;
        }

        env.storage().persistent().set(&DataKey::Reputation(worker.clone()), &rep);
    }
}
