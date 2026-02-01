import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { fadeInUp, staggerContainer, staggerItem } from '../styles/animations';

export type DisputeStatus = 'open' | 'jury_selection' | 'voting' | 'resolved' | 'expired';
export type VoteChoice = 'employer' | 'worker';

export interface DisputeJuror {
    address: string;
    vote?: VoteChoice;
    votedAt?: string;
}

export interface Dispute {
    id: string;
    gigId: string;
    milestoneId?: string;
    employer: string;
    worker: string;
    amountAtStake: string;
    currency: string;
    reason: string;
    evidenceEmployer?: string;
    evidenceWorker?: string;
    openedBy: 'employer' | 'worker';
    status: DisputeStatus;
    jurySize: number;
    votingDeadline?: string;
    winner?: VoteChoice;
    resolvedAt?: string;
    createdAt: string;
    jurors: DisputeJuror[];
}

interface DisputePanelProps {
    dispute: Dispute;
    userAddress: string;
    isJuror?: boolean;
    onSubmitEvidence?: (evidence: string) => void;
    onVote?: (vote: VoteChoice) => void;
}

const statusConfig: Record<DisputeStatus, { symbol: string; label: string; color: string }> = {
    open: { symbol: '[O]', label: 'OPEN', color: '#ffff00' },
    jury_selection: { symbol: '[S]', label: 'SELECTING', color: '#ffffff' },
    voting: { symbol: '[V]', label: 'VOTING', color: '#00FF00' },
    resolved: { symbol: '[R]', label: 'RESOLVED', color: '#00FF00' },
    expired: { symbol: '[X]', label: 'EXPIRED', color: '#666666' },
};

export const DisputePanel: React.FC<DisputePanelProps> = ({
    dispute,
    userAddress,
    isJuror = false,
    onSubmitEvidence,
    onVote,
}) => {
    const [evidenceInput, setEvidenceInput] = useState('');
    const [showEvidenceForm, setShowEvidenceForm] = useState(false);

    const isEmployer = userAddress === dispute.employer;
    const isWorker = userAddress === dispute.worker;
    const isParty = isEmployer || isWorker;

    const config = statusConfig[dispute.status];
    const votedCount = dispute.jurors.filter(j => j.vote).length;
    const employerVotes = dispute.jurors.filter(j => j.vote === 'employer').length;
    const workerVotes = dispute.jurors.filter(j => j.vote === 'worker').length;

    const userJurorAssignment = dispute.jurors.find(j => j.address === userAddress);
    const hasVoted = userJurorAssignment?.vote !== undefined;

    const getTimeRemaining = () => {
        if (!dispute.votingDeadline) return null;
        const deadline = new Date(dispute.votingDeadline);
        const now = new Date();
        const diff = deadline.getTime() - now.getTime();

        if (diff <= 0) return 'EXPIRED';

        const hours = Math.floor(diff / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

        if (hours > 24) {
            return `${Math.floor(hours / 24)}D ${hours % 24}H`;
        }
        return `${hours}H ${minutes}M`;
    };

    const handleSubmitEvidence = () => {
        if (evidenceInput.trim() && onSubmitEvidence) {
            onSubmitEvidence(evidenceInput.trim());
            setEvidenceInput('');
            setShowEvidenceForm(false);
        }
    };

    const renderProgressBar = (employerPct: number, workerPct: number) => {
        const total = 20;
        const emp = Math.round((employerPct / 100) * total);
        const wrk = Math.round((workerPct / 100) * total);
        return '[' + 'E'.repeat(emp) + 'W'.repeat(wrk) + '-'.repeat(Math.max(0, total - emp - wrk)) + ']';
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
                        color: '#ff0000',
                        border: '2px solid #ff0000',
                        padding: '4px 8px',
                    }}>
                        [!]
                    </div>
                    <div>
                        <div style={{
                            fontFamily: "'Space Mono', monospace",
                            fontWeight: 700,
                            fontSize: 14,
                            textTransform: 'uppercase',
                            letterSpacing: 2,
                        }}>
                            DISPUTE
                        </div>
                        <div style={{ fontSize: 10, color: '#666666' }}>
                            {dispute.id.slice(0, 12)}...
                        </div>
                    </div>
                </div>
                <div style={{
                    fontFamily: "'Space Mono', monospace",
                    fontSize: 11,
                    fontWeight: 700,
                    color: config.color,
                    border: `1px solid ${config.color}`,
                    padding: '4px 10px',
                    textTransform: 'uppercase',
                    letterSpacing: 1,
                }}>
                    {config.symbol} {config.label}
                </div>
            </div>

            {/* Amount at Stake */}
            <div style={{
                background: '#000000',
                border: '2px solid #ff0000',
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
                    AMOUNT AT STAKE
                </div>
                <div style={{
                    fontFamily: "'Space Mono', monospace",
                    fontSize: 24,
                    fontWeight: 700,
                    color: '#ff0000',
                }}>
                    {dispute.amountAtStake} {dispute.currency}
                </div>
            </div>

            {/* Reason */}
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
                    REASON
                </div>
                <div style={{
                    padding: 12,
                    background: '#000000',
                    border: '1px solid #333333',
                    fontSize: 13,
                }}>
                    {dispute.reason}
                </div>
            </div>

            {/* Parties */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 8,
                marginBottom: 16,
            }}>
                <motion.div
                    whileHover={{ borderColor: '#00FF00' }}
                    style={{
                        padding: 12,
                        background: dispute.winner === 'employer' ? 'rgba(0, 255, 0, 0.1)' : '#000000',
                        border: `2px solid ${dispute.winner === 'employer' ? '#00FF00' : '#333333'}`,
                    }}
                >
                    <div style={{
                        fontSize: 10,
                        color: '#666666',
                        marginBottom: 4,
                        textTransform: 'uppercase',
                        letterSpacing: 1,
                    }}>
                        [E] EMPLOYER {isEmployer && '(YOU)'}
                    </div>
                    <div style={{
                        fontFamily: "'Space Mono', monospace",
                        fontSize: 11,
                        color: '#ffffff',
                    }}>
                        {dispute.employer.slice(0, 12)}...
                    </div>
                    {dispute.winner === 'employer' && (
                        <div style={{
                            marginTop: 4,
                            color: '#00FF00',
                            fontSize: 11,
                            fontWeight: 700,
                            textTransform: 'uppercase',
                        }}>
                            [WINNER]
                        </div>
                    )}
                </motion.div>
                <motion.div
                    whileHover={{ borderColor: '#00FF00' }}
                    style={{
                        padding: 12,
                        background: dispute.winner === 'worker' ? 'rgba(0, 255, 0, 0.1)' : '#000000',
                        border: `2px solid ${dispute.winner === 'worker' ? '#00FF00' : '#333333'}`,
                    }}
                >
                    <div style={{
                        fontSize: 10,
                        color: '#666666',
                        marginBottom: 4,
                        textTransform: 'uppercase',
                        letterSpacing: 1,
                    }}>
                        [W] WORKER {isWorker && '(YOU)'}
                    </div>
                    <div style={{
                        fontFamily: "'Space Mono', monospace",
                        fontSize: 11,
                        color: '#ffffff',
                    }}>
                        {dispute.worker.slice(0, 12)}...
                    </div>
                    {dispute.winner === 'worker' && (
                        <div style={{
                            marginTop: 4,
                            color: '#00FF00',
                            fontSize: 11,
                            fontWeight: 700,
                            textTransform: 'uppercase',
                        }}>
                            [WINNER]
                        </div>
                    )}
                </motion.div>
            </div>

            {/* Evidence Section */}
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
                    EVIDENCE
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{
                        padding: 10,
                        background: '#000000',
                        borderLeft: '2px solid #ffffff',
                    }}>
                        <div style={{
                            fontSize: 10,
                            color: '#666666',
                            marginBottom: 4,
                            textTransform: 'uppercase',
                        }}>
                            [E] EMPLOYER EVIDENCE
                        </div>
                        <div style={{ fontSize: 12 }}>
                            {dispute.evidenceEmployer || (
                                <span style={{ color: '#666666', fontStyle: 'italic' }}>
                                    NO EVIDENCE SUBMITTED
                                </span>
                            )}
                        </div>
                    </div>

                    <div style={{
                        padding: 10,
                        background: '#000000',
                        borderLeft: '2px solid #00FF00',
                    }}>
                        <div style={{
                            fontSize: 10,
                            color: '#666666',
                            marginBottom: 4,
                            textTransform: 'uppercase',
                        }}>
                            [W] WORKER EVIDENCE
                        </div>
                        <div style={{ fontSize: 12 }}>
                            {dispute.evidenceWorker || (
                                <span style={{ color: '#666666', fontStyle: 'italic' }}>
                                    NO EVIDENCE SUBMITTED
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                {isParty && dispute.status !== 'resolved' && dispute.status !== 'expired' && (
                    <div style={{ marginTop: 8 }}>
                        <AnimatePresence>
                            {showEvidenceForm ? (
                                <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: 'auto' }}
                                    exit={{ opacity: 0, height: 0 }}
                                    style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
                                >
                                    <textarea
                                        value={evidenceInput}
                                        onChange={(e) => setEvidenceInput(e.target.value)}
                                        placeholder="DESCRIBE YOUR EVIDENCE..."
                                        style={{
                                            width: '100%',
                                            padding: 10,
                                            border: '2px solid #333333',
                                            background: '#000000',
                                            color: '#ffffff',
                                            fontFamily: "'IBM Plex Mono', monospace",
                                            fontSize: 12,
                                            minHeight: 80,
                                            resize: 'vertical',
                                            outline: 'none',
                                        }}
                                    />
                                    <div style={{ display: 'flex', gap: 8 }}>
                                        <motion.button
                                            whileHover={{ scale: 1.02 }}
                                            whileTap={{ scale: 0.98 }}
                                            onClick={handleSubmitEvidence}
                                            disabled={!evidenceInput.trim()}
                                            style={{
                                                flex: 1,
                                                padding: '10px 16px',
                                                background: evidenceInput.trim() ? '#00FF00' : '#1a1a1a',
                                                color: evidenceInput.trim() ? '#000000' : '#666666',
                                                border: 'none',
                                                fontFamily: "'Space Mono', monospace",
                                                fontSize: 11,
                                                fontWeight: 700,
                                                textTransform: 'uppercase',
                                                letterSpacing: 1,
                                                cursor: evidenceInput.trim() ? 'pointer' : 'not-allowed',
                                            }}
                                        >
                                            SUBMIT
                                        </motion.button>
                                        <motion.button
                                            whileHover={{ borderColor: '#ffffff' }}
                                            onClick={() => setShowEvidenceForm(false)}
                                            style={{
                                                padding: '10px 16px',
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
                                    whileHover={{ borderColor: '#00FF00', color: '#00FF00' }}
                                    onClick={() => setShowEvidenceForm(true)}
                                    style={{
                                        width: '100%',
                                        padding: '10px 16px',
                                        background: 'transparent',
                                        color: '#ffffff',
                                        border: '1px dashed #333333',
                                        fontFamily: "'Space Mono', monospace",
                                        fontSize: 11,
                                        fontWeight: 700,
                                        textTransform: 'uppercase',
                                        letterSpacing: 1,
                                        cursor: 'pointer',
                                    }}
                                >
                                    + ADD EVIDENCE
                                </motion.button>
                            )}
                        </AnimatePresence>
                    </div>
                )}
            </div>

            {/* Jury Section */}
            {dispute.status !== 'open' && (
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
                        display: 'flex',
                        justifyContent: 'space-between',
                    }}>
                        <span>JURY ({votedCount}/{dispute.jurySize} VOTED)</span>
                        {dispute.votingDeadline && dispute.status === 'voting' && (
                            <span style={{ color: '#ffff00' }}>
                                {getTimeRemaining()}
                            </span>
                        )}
                    </div>

                    {dispute.status === 'voting' || dispute.status === 'resolved' ? (
                        <div style={{
                            background: '#000000',
                            border: '1px solid #333333',
                            padding: 12,
                            marginBottom: 8,
                        }}>
                            <div style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                marginBottom: 8,
                                fontSize: 11,
                                textTransform: 'uppercase',
                            }}>
                                <span>[E]: {employerVotes}</span>
                                <span>[W]: {workerVotes}</span>
                            </div>
                            <div style={{
                                fontFamily: "'Space Mono', monospace",
                                fontSize: 12,
                                color: '#00FF00',
                                letterSpacing: 2,
                                textAlign: 'center',
                            }}>
                                {votedCount > 0
                                    ? renderProgressBar(
                                        (employerVotes / votedCount) * 100,
                                        (workerVotes / votedCount) * 100
                                    )
                                    : '[--------------------]'
                                }
                            </div>
                        </div>
                    ) : (
                        <div style={{
                            padding: 12,
                            background: '#000000',
                            border: '1px solid #333333',
                            textAlign: 'center',
                            color: '#666666',
                            fontSize: 11,
                            textTransform: 'uppercase',
                        }}>
                            SELECTING JURORS...
                        </div>
                    )}

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        {dispute.jurors.map((juror, idx) => (
                            <div
                                key={idx}
                                style={{
                                    padding: '4px 8px',
                                    background: juror.vote ? 'rgba(0, 255, 0, 0.1)' : '#000000',
                                    border: `1px solid ${juror.address === userAddress ? '#00FF00' : '#333333'}`,
                                    fontSize: 10,
                                    fontFamily: "'Space Mono', monospace",
                                }}
                            >
                                {juror.vote ? '[X]' : '[ ]'} {juror.address.slice(0, 8)}...
                                {juror.address === userAddress && ' (YOU)'}
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Juror Voting Interface */}
            {isJuror && dispute.status === 'voting' && !hasVoted && onVote && (
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    style={{
                        padding: 16,
                        background: 'rgba(0, 255, 0, 0.05)',
                        border: '2px solid #00FF00',
                        marginBottom: 16,
                    }}
                >
                    <div style={{
                        fontFamily: "'Space Mono', monospace",
                        fontSize: 12,
                        fontWeight: 700,
                        marginBottom: 12,
                        textAlign: 'center',
                        textTransform: 'uppercase',
                        letterSpacing: 2,
                        color: '#00FF00',
                    }}>
                        CAST YOUR VOTE
                    </div>
                    <div style={{ display: 'flex', gap: 12 }}>
                        <motion.button
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={() => onVote('employer')}
                            style={{
                                flex: 1,
                                padding: 12,
                                background: '#ffffff',
                                color: '#000000',
                                border: 'none',
                                fontFamily: "'Space Mono', monospace",
                                fontSize: 11,
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                letterSpacing: 1,
                                cursor: 'pointer',
                            }}
                        >
                            [E] EMPLOYER WINS
                        </motion.button>
                        <motion.button
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={() => onVote('worker')}
                            style={{
                                flex: 1,
                                padding: 12,
                                background: '#00FF00',
                                color: '#000000',
                                border: 'none',
                                fontFamily: "'Space Mono', monospace",
                                fontSize: 11,
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                letterSpacing: 1,
                                cursor: 'pointer',
                            }}
                        >
                            [W] WORKER WINS
                        </motion.button>
                    </div>
                    <div style={{
                        marginTop: 8,
                        fontSize: 10,
                        color: '#666666',
                        textAlign: 'center',
                        textTransform: 'uppercase',
                    }}>
                        MAJORITY: +2% | MINORITY: -5%
                    </div>
                </motion.div>
            )}

            {/* Resolution */}
            {dispute.status === 'resolved' && dispute.winner && (
                <div style={{
                    padding: 16,
                    background: 'rgba(0, 255, 0, 0.1)',
                    border: '2px solid #00FF00',
                    textAlign: 'center',
                }}>
                    <div style={{
                        fontFamily: "'Space Mono', monospace",
                        fontSize: 20,
                        marginBottom: 8,
                        color: '#00FF00',
                    }}>
                        [RESOLVED]
                    </div>
                    <div style={{
                        fontFamily: "'Space Mono', monospace",
                        fontSize: 14,
                        fontWeight: 700,
                        marginBottom: 4,
                        textTransform: 'uppercase',
                    }}>
                        {dispute.winner === 'employer' ? '[E] EMPLOYER' : '[W] WORKER'} WINS
                    </div>
                    <div style={{ fontSize: 12, color: '#00FF00' }}>
                        {dispute.amountAtStake} {dispute.currency}
                    </div>
                    {dispute.resolvedAt && (
                        <div style={{
                            fontSize: 10,
                            color: '#666666',
                            marginTop: 8,
                            textTransform: 'uppercase',
                        }}>
                            {new Date(dispute.resolvedAt).toLocaleString()}
                        </div>
                    )}
                </div>
            )}

            {/* Timeline Footer */}
            <div style={{
                marginTop: 16,
                paddingTop: 12,
                borderTop: '1px solid #333333',
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 10,
                color: '#666666',
                textTransform: 'uppercase',
            }}>
                <span>OPENED: {new Date(dispute.createdAt).toLocaleDateString()}</span>
                <span>BY: {dispute.openedBy === 'employer' ? '[E]' : '[W]'}</span>
            </div>
        </motion.div>
    );
};

export default DisputePanel;
