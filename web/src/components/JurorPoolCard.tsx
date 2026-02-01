import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CurrencySelector } from './CurrencySelector';
import { fadeInUp, staggerContainer, staggerItem } from '../styles/animations';

export type JurorPoolStatus = 'active' | 'inactive' | 'slashed';

export interface JurorStats {
    id: string;
    address: string;
    stellarAddress: string;
    stakeAmount: string;
    currency: string;
    status: JurorPoolStatus;
    casesJudged: number;
    correctVotes: number;
    incorrectVotes: number;
    totalRewards: string;
    totalSlashed: string;
    stakedAt: string;
    lastActive: string;
}

export interface JurorRequirements {
    minGigsCompleted: number;
    minStars: number;
    maxDisputeLossRate: number;
    minStake: number;
}

interface JurorPoolCardProps {
    jurorStats?: JurorStats;
    userReputation?: {
        gigsCompleted: number;
        stars: number;
        disputesWon: number;
        disputesLost: number;
    };
    requirements?: JurorRequirements;
    pendingVotes?: number;
    onJoinPool?: (stakeAmount: number, currency: string) => void;
    onLeavePool?: () => void;
}

const DEFAULT_REQUIREMENTS: JurorRequirements = {
    minGigsCompleted: 5,
    minStars: 3,
    maxDisputeLossRate: 0.4,
    minStake: 100,
};

export const JurorPoolCard: React.FC<JurorPoolCardProps> = ({
    jurorStats,
    userReputation,
    requirements = DEFAULT_REQUIREMENTS,
    pendingVotes = 0,
    onJoinPool,
    onLeavePool,
}) => {
    const [stakeInput, setStakeInput] = useState('100');
    const [selectedCurrency, setSelectedCurrency] = useState('XLM');
    const [showStakeForm, setShowStakeForm] = useState(false);

    const isInPool = jurorStats?.status === 'active';

    const meetsGigRequirement = (userReputation?.gigsCompleted ?? 0) >= requirements.minGigsCompleted;
    const meetsStarRequirement = (userReputation?.stars ?? 0) >= requirements.minStars;
    const totalDisputes = (userReputation?.disputesWon ?? 0) + (userReputation?.disputesLost ?? 0);
    const disputeLossRate = totalDisputes > 0
        ? (userReputation?.disputesLost ?? 0) / totalDisputes
        : 0;
    const meetsDisputeRequirement = disputeLossRate <= requirements.maxDisputeLossRate;
    const meetsAllRequirements = meetsGigRequirement && meetsStarRequirement && meetsDisputeRequirement;

    const totalVotes = (jurorStats?.correctVotes ?? 0) + (jurorStats?.incorrectVotes ?? 0);
    const accuracy = totalVotes > 0
        ? ((jurorStats?.correctVotes ?? 0) / totalVotes * 100).toFixed(1)
        : '0';

    const handleJoinPool = () => {
        const amount = parseFloat(stakeInput);
        if (amount >= requirements.minStake && onJoinPool) {
            onJoinPool(amount, selectedCurrency);
            setShowStakeForm(false);
        }
    };

    const renderProgressBar = (pct: number) => {
        const filled = Math.round(pct / 10);
        return '[' + '='.repeat(filled) + '-'.repeat(10 - filled) + ']';
    };

    return (
        <motion.div
            initial="hidden"
            animate="visible"
            variants={fadeInUp}
            style={{
                background: '#0a0a0a',
                padding: 16,
                border: '1px solid #333333',
                fontFamily: "'IBM Plex Mono', monospace",
            }}
        >
            {/* Header */}
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 16,
                paddingBottom: 12,
                borderBottom: '1px solid #333333',
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{
                        fontFamily: "'Space Mono', monospace",
                        fontSize: 20,
                        fontWeight: 700,
                        color: '#00FF00',
                        border: '2px solid #00FF00',
                        padding: '4px 8px',
                    }}>
                        [J]
                    </div>
                    <div>
                        <div style={{
                            fontFamily: "'Space Mono', monospace",
                            fontWeight: 700,
                            fontSize: 14,
                            textTransform: 'uppercase',
                            letterSpacing: 2,
                        }}>
                            JUROR POOL
                        </div>
                        <div style={{ fontSize: 10, color: '#666666', textTransform: 'uppercase' }}>
                            DISPUTE RESOLUTION
                        </div>
                    </div>
                </div>
                {isInPool && (
                    <div style={{
                        fontFamily: "'Space Mono', monospace",
                        fontSize: 10,
                        fontWeight: 700,
                        color: '#00FF00',
                        border: '1px solid #00FF00',
                        padding: '4px 10px',
                        textTransform: 'uppercase',
                        letterSpacing: 1,
                    }}>
                        [ACTIVE]
                    </div>
                )}
            </div>

            {isInPool && jurorStats ? (
                <>
                    {/* Stake Info */}
                    <div style={{
                        background: '#000000',
                        border: '2px solid #00FF00',
                        padding: 12,
                        marginBottom: 16,
                        textAlign: 'center',
                    }}>
                        <div style={{
                            fontSize: 10,
                            color: '#666666',
                            marginBottom: 4,
                            textTransform: 'uppercase',
                            letterSpacing: 1,
                        }}>
                            YOUR STAKE
                        </div>
                        <div style={{
                            fontFamily: "'Space Mono', monospace",
                            fontSize: 24,
                            fontWeight: 700,
                            color: '#00FF00',
                        }}>
                            {jurorStats.stakeAmount} {jurorStats.currency}
                        </div>
                    </div>

                    {/* Pending Votes Alert */}
                    {pendingVotes > 0 && (
                        <motion.div
                            initial={{ scale: 0.95 }}
                            animate={{ scale: 1 }}
                            style={{
                                background: 'rgba(255, 255, 0, 0.1)',
                                border: '2px solid #ffff00',
                                padding: 12,
                                marginBottom: 16,
                            }}
                        >
                            <div style={{
                                fontFamily: "'Space Mono', monospace",
                                fontWeight: 700,
                                fontSize: 12,
                                color: '#ffff00',
                                textTransform: 'uppercase',
                                marginBottom: 4,
                            }}>
                                [{pendingVotes}] PENDING VOTE{pendingVotes > 1 ? 'S' : ''}
                            </div>
                            <div style={{ fontSize: 11, color: '#666666', textTransform: 'uppercase' }}>
                                REVIEW AND CAST YOUR VOTES
                            </div>
                        </motion.div>
                    )}

                    {/* Stats Grid */}
                    <motion.div
                        variants={staggerContainer}
                        style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(2, 1fr)',
                            gap: 8,
                            marginBottom: 16,
                        }}
                    >
                        <motion.div
                            variants={staggerItem}
                            whileHover={{ borderColor: '#00FF00' }}
                            style={{
                                padding: 12,
                                background: '#000000',
                                border: '1px solid #333333',
                                textAlign: 'center',
                            }}
                        >
                            <div style={{
                                fontFamily: "'Space Mono', monospace",
                                fontSize: 20,
                                fontWeight: 700,
                                color: '#ffffff',
                            }}>
                                {jurorStats.casesJudged}
                            </div>
                            <div style={{
                                fontSize: 9,
                                color: '#666666',
                                textTransform: 'uppercase',
                                letterSpacing: 1,
                            }}>
                                CASES
                            </div>
                        </motion.div>
                        <motion.div
                            variants={staggerItem}
                            whileHover={{ borderColor: '#00FF00' }}
                            style={{
                                padding: 12,
                                background: '#000000',
                                border: '1px solid #333333',
                                textAlign: 'center',
                            }}
                        >
                            <div style={{
                                fontFamily: "'Space Mono', monospace",
                                fontSize: 20,
                                fontWeight: 700,
                                color: parseFloat(accuracy) >= 60 ? '#00FF00' : '#ff0000',
                            }}>
                                {accuracy}%
                            </div>
                            <div style={{
                                fontSize: 9,
                                color: '#666666',
                                textTransform: 'uppercase',
                                letterSpacing: 1,
                            }}>
                                ACCURACY
                            </div>
                        </motion.div>
                        <motion.div
                            variants={staggerItem}
                            whileHover={{ borderColor: '#00FF00' }}
                            style={{
                                padding: 12,
                                background: '#000000',
                                border: '1px solid #333333',
                                textAlign: 'center',
                            }}
                        >
                            <div style={{
                                fontFamily: "'Space Mono', monospace",
                                fontSize: 20,
                                fontWeight: 700,
                                color: '#00FF00',
                            }}>
                                +{jurorStats.totalRewards}
                            </div>
                            <div style={{
                                fontSize: 9,
                                color: '#666666',
                                textTransform: 'uppercase',
                                letterSpacing: 1,
                            }}>
                                REWARDS
                            </div>
                        </motion.div>
                        <motion.div
                            variants={staggerItem}
                            whileHover={{ borderColor: '#00FF00' }}
                            style={{
                                padding: 12,
                                background: '#000000',
                                border: '1px solid #333333',
                                textAlign: 'center',
                            }}
                        >
                            <div style={{
                                fontFamily: "'Space Mono', monospace",
                                fontSize: 20,
                                fontWeight: 700,
                                color: '#ff0000',
                            }}>
                                -{jurorStats.totalSlashed}
                            </div>
                            <div style={{
                                fontSize: 9,
                                color: '#666666',
                                textTransform: 'uppercase',
                                letterSpacing: 1,
                            }}>
                                SLASHED
                            </div>
                        </motion.div>
                    </motion.div>

                    {/* Vote Breakdown */}
                    <div style={{
                        padding: 12,
                        background: '#000000',
                        border: '1px solid #333333',
                        marginBottom: 16,
                    }}>
                        <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            marginBottom: 8,
                            fontSize: 11,
                            textTransform: 'uppercase',
                        }}>
                            <span style={{ color: '#00FF00' }}>[X] CORRECT: {jurorStats.correctVotes}</span>
                            <span style={{ color: '#ff0000' }}>[!] INCORRECT: {jurorStats.incorrectVotes}</span>
                        </div>
                        <div style={{
                            fontFamily: "'Space Mono', monospace",
                            fontSize: 12,
                            color: totalVotes > 0 ? '#00FF00' : '#666666',
                            letterSpacing: 2,
                            textAlign: 'center',
                        }}>
                            {totalVotes > 0
                                ? renderProgressBar((jurorStats.correctVotes / totalVotes) * 100)
                                : '[----------]'
                            }
                        </div>
                    </div>

                    {/* Leave Pool Button */}
                    {onLeavePool && pendingVotes === 0 && (
                        <motion.button
                            whileHover={{ scale: 1.02, borderColor: '#ff0000' }}
                            whileTap={{ scale: 0.98 }}
                            onClick={onLeavePool}
                            style={{
                                width: '100%',
                                padding: 12,
                                background: 'transparent',
                                color: '#ff0000',
                                border: '2px solid #ff0000',
                                fontFamily: "'Space Mono', monospace",
                                fontSize: 11,
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                letterSpacing: 1,
                                cursor: 'pointer',
                            }}
                        >
                            LEAVE JUROR POOL
                        </motion.button>
                    )}
                    {pendingVotes > 0 && (
                        <div style={{
                            textAlign: 'center',
                            fontSize: 10,
                            color: '#666666',
                            textTransform: 'uppercase',
                        }}>
                            COMPLETE PENDING VOTES BEFORE LEAVING
                        </div>
                    )}
                </>
            ) : (
                <>
                    {/* Requirements Check */}
                    <div style={{ marginBottom: 16 }}>
                        <div style={{
                            fontFamily: "'Space Mono', monospace",
                            fontSize: 10,
                            color: '#00FF00',
                            marginBottom: 8,
                            textTransform: 'uppercase',
                            letterSpacing: 2,
                            paddingBottom: 4,
                            borderBottom: '1px solid #333333',
                        }}>
                            REQUIREMENTS
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                fontSize: 11,
                                color: meetsGigRequirement ? '#00FF00' : '#666666',
                            }}>
                                <span>{meetsGigRequirement ? '[X]' : '[ ]'} {requirements.minGigsCompleted}+ GIGS</span>
                                <span style={{ fontFamily: "'Space Mono', monospace" }}>
                                    ({userReputation?.gigsCompleted ?? 0}/{requirements.minGigsCompleted})
                                </span>
                            </div>
                            <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                fontSize: 11,
                                color: meetsStarRequirement ? '#00FF00' : '#666666',
                            }}>
                                <span>{meetsStarRequirement ? '[X]' : '[ ]'} {requirements.minStars}+ STARS</span>
                                <span style={{ fontFamily: "'Space Mono', monospace" }}>
                                    ({(userReputation?.stars ?? 0).toFixed(1)}/{requirements.minStars})
                                </span>
                            </div>
                            <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                fontSize: 11,
                                color: meetsDisputeRequirement ? '#00FF00' : '#666666',
                            }}>
                                <span>{meetsDisputeRequirement ? '[X]' : '[ ]'} &lt;{requirements.maxDisputeLossRate * 100}% LOSS</span>
                                <span style={{ fontFamily: "'Space Mono', monospace" }}>
                                    ({(disputeLossRate * 100).toFixed(0)}%)
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Benefits */}
                    <div style={{
                        background: '#000000',
                        border: '1px solid #333333',
                        padding: 12,
                        marginBottom: 16,
                    }}>
                        <div style={{
                            fontFamily: "'Space Mono', monospace",
                            fontSize: 11,
                            fontWeight: 700,
                            marginBottom: 8,
                            textTransform: 'uppercase',
                            color: '#ffffff',
                        }}>
                            BENEFITS
                        </div>
                        <div style={{ fontSize: 11, color: '#666666' }}>
                            <div style={{ color: '#00FF00' }}>[+] 2% REWARDS ON CORRECT VOTES</div>
                            <div>[+] MAINTAIN PLATFORM INTEGRITY</div>
                            <div>[+] BUILD REPUTATION</div>
                            <div style={{ color: '#ff0000', marginTop: 4 }}>
                                [!] 5% STAKE SLASHED ON MINORITY
                            </div>
                        </div>
                    </div>

                    {/* Stake Form */}
                    <AnimatePresence>
                        {showStakeForm ? (
                            <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
                            >
                                <div>
                                    <div style={{
                                        fontSize: 10,
                                        color: '#666666',
                                        marginBottom: 4,
                                        textTransform: 'uppercase',
                                    }}>
                                        STAKE AMOUNT (MIN {requirements.minStake})
                                    </div>
                                    <div style={{ display: 'flex', gap: 8 }}>
                                        <input
                                            type="number"
                                            value={stakeInput}
                                            onChange={(e) => setStakeInput(e.target.value)}
                                            min={requirements.minStake}
                                            style={{
                                                flex: 1,
                                                padding: 10,
                                                border: '2px solid #333333',
                                                background: '#000000',
                                                color: '#ffffff',
                                                fontFamily: "'Space Mono', monospace",
                                                fontSize: 14,
                                                outline: 'none',
                                            }}
                                        />
                                        <CurrencySelector
                                            selected={selectedCurrency}
                                            onChange={setSelectedCurrency}
                                            compact
                                        />
                                    </div>
                                </div>
                                <div style={{ display: 'flex', gap: 8 }}>
                                    <motion.button
                                        whileHover={{ scale: 1.02 }}
                                        whileTap={{ scale: 0.98 }}
                                        onClick={handleJoinPool}
                                        disabled={parseFloat(stakeInput) < requirements.minStake || !meetsAllRequirements}
                                        style={{
                                            flex: 1,
                                            padding: 12,
                                            background: meetsAllRequirements && parseFloat(stakeInput) >= requirements.minStake
                                                ? '#00FF00'
                                                : '#1a1a1a',
                                            color: meetsAllRequirements && parseFloat(stakeInput) >= requirements.minStake
                                                ? '#000000'
                                                : '#666666',
                                            border: 'none',
                                            fontFamily: "'Space Mono', monospace",
                                            fontSize: 11,
                                            fontWeight: 700,
                                            textTransform: 'uppercase',
                                            letterSpacing: 1,
                                            cursor: meetsAllRequirements && parseFloat(stakeInput) >= requirements.minStake
                                                ? 'pointer'
                                                : 'not-allowed',
                                        }}
                                    >
                                        STAKE & JOIN
                                    </motion.button>
                                    <motion.button
                                        whileHover={{ borderColor: '#ffffff' }}
                                        onClick={() => setShowStakeForm(false)}
                                        style={{
                                            padding: '12px 16px',
                                            background: 'transparent',
                                            color: '#666666',
                                            border: '1px solid #333333',
                                            fontFamily: "'Space Mono', monospace",
                                            fontSize: 11,
                                            fontWeight: 700,
                                            textTransform: 'uppercase',
                                            cursor: 'pointer',
                                        }}
                                    >
                                        CANCEL
                                    </motion.button>
                                </div>
                            </motion.div>
                        ) : (
                            <motion.button
                                whileHover={meetsAllRequirements ? { scale: 1.02 } : undefined}
                                whileTap={meetsAllRequirements ? { scale: 0.98 } : undefined}
                                onClick={() => setShowStakeForm(true)}
                                disabled={!meetsAllRequirements}
                                style={{
                                    width: '100%',
                                    padding: 12,
                                    background: meetsAllRequirements ? '#00FF00' : '#1a1a1a',
                                    color: meetsAllRequirements ? '#000000' : '#666666',
                                    border: 'none',
                                    fontFamily: "'Space Mono', monospace",
                                    fontSize: 11,
                                    fontWeight: 700,
                                    textTransform: 'uppercase',
                                    letterSpacing: 1,
                                    cursor: meetsAllRequirements ? 'pointer' : 'not-allowed',
                                }}
                            >
                                {meetsAllRequirements ? 'BECOME A JUROR' : 'REQUIREMENTS NOT MET'}
                            </motion.button>
                        )}
                    </AnimatePresence>
                </>
            )}

            {/* Footer Info */}
            <div style={{
                marginTop: 16,
                paddingTop: 12,
                borderTop: '1px solid #333333',
                fontSize: 9,
                color: '#666666',
                textAlign: 'center',
                textTransform: 'uppercase',
                letterSpacing: 1,
            }}>
                RANDOM SELECTION BASED ON STAKE + REPUTATION
            </div>
        </motion.div>
    );
};

export default JurorPoolCard;
