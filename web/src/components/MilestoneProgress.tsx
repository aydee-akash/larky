import React from 'react';
import { motion } from 'framer-motion';
import { staggerContainer, staggerItem, progressBar } from '../styles/animations';

export type MilestoneStatus = 'locked' | 'in_progress' | 'pending_approval' | 'released' | 'disputed';

export interface Milestone {
    id: string;
    idx: number;
    title: string;
    amount: string;
    percentage: number;
    status: MilestoneStatus;
}

export interface MilestoneEscrow {
    id: string;
    gigId: string;
    totalAmount: string;
    currency: string;
    milestones: Milestone[];
    currentMilestoneIndex: number;
}

interface MilestoneProgressProps {
    escrow: MilestoneEscrow;
    isEmployer?: boolean;
    onSubmit?: (milestoneId: string) => void;
    onApprove?: (milestoneId: string) => void;
    onDispute?: (milestoneId: string) => void;
}

const statusConfig: Record<MilestoneStatus, { label: string; color: string; symbol: string }> = {
    locked: { label: 'LOCKED', color: '#666666', symbol: '[ ]' },
    in_progress: { label: 'ACTIVE', color: '#00FF00', symbol: '[>]' },
    pending_approval: { label: 'PENDING', color: '#ffff00', symbol: '[?]' },
    released: { label: 'DONE', color: '#00FF00', symbol: '[X]' },
    disputed: { label: 'DISPUTED', color: '#ff0000', symbol: '[!]' },
};

export const MilestoneProgress: React.FC<MilestoneProgressProps> = ({
    escrow,
    isEmployer = false,
    onSubmit,
    onApprove,
    onDispute,
}) => {
    const releasedCount = escrow.milestones.filter(m => m.status === 'released').length;
    const releasedAmount = escrow.milestones
        .filter(m => m.status === 'released')
        .reduce((sum, m) => sum + parseFloat(m.amount), 0)
        .toFixed(2);
    const percentComplete = Math.round((releasedCount / escrow.milestones.length) * 100);

    return (
        <motion.div
            initial="hidden"
            animate="visible"
            variants={staggerContainer}
            style={{
                background: '#0a0a0a',
                border: '1px solid #333333',
                padding: 16,
            }}
        >
            {/* Header */}
            <motion.div
                variants={staggerItem}
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 16,
                    paddingBottom: 12,
                    borderBottom: '1px solid #333333',
                }}
            >
                <div>
                    <div style={{
                        fontFamily: "'Space Mono', monospace",
                        fontSize: 24,
                        fontWeight: 700,
                        color: '#00FF00',
                    }}>
                        {escrow.totalAmount} {escrow.currency}
                    </div>
                    <div style={{
                        fontFamily: "'IBM Plex Mono', monospace",
                        fontSize: 10,
                        color: '#666666',
                        textTransform: 'uppercase',
                        letterSpacing: 2,
                    }}>
                        TOTAL ESCROW
                    </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                    <div style={{
                        fontFamily: "'Space Mono', monospace",
                        fontSize: 16,
                        fontWeight: 700,
                        color: '#ffffff',
                    }}>
                        {releasedCount}/{escrow.milestones.length}
                    </div>
                    <div style={{
                        fontFamily: "'IBM Plex Mono', monospace",
                        fontSize: 10,
                        color: '#666666',
                        textTransform: 'uppercase',
                        letterSpacing: 1,
                    }}>
                        {percentComplete}% COMPLETE
                    </div>
                </div>
            </motion.div>

            {/* Segmented Progress Bar */}
            <motion.div
                variants={staggerItem}
                style={{
                    display: 'flex',
                    gap: 2,
                    marginBottom: 16,
                }}
            >
                {escrow.milestones.map((milestone, index) => (
                    <motion.div
                        key={milestone.id}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ delay: index * 0.1, duration: 0.3 }}
                        style={{
                            flex: 1,
                            height: 8,
                            background: milestone.status === 'released'
                                ? '#00FF00'
                                : milestone.status === 'in_progress' || milestone.status === 'pending_approval'
                                    ? '#00FF00'
                                    : '#1a1a1a',
                            opacity: milestone.status === 'released' ? 1 :
                                milestone.status === 'in_progress' || milestone.status === 'pending_approval' ? 0.5 : 0.3,
                            transformOrigin: 'left',
                        }}
                    />
                ))}
            </motion.div>

            {/* Milestones List */}
            <motion.div
                variants={staggerContainer}
                style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
            >
                {escrow.milestones.map((milestone, index) => {
                    const config = statusConfig[milestone.status];
                    const isActive = milestone.status === 'in_progress' || milestone.status === 'pending_approval';

                    return (
                        <motion.div
                            key={milestone.id}
                            variants={staggerItem}
                            style={{
                                display: 'flex',
                                gap: 12,
                                alignItems: 'flex-start',
                            }}
                        >
                            {/* ASCII Connector */}
                            <div style={{
                                fontFamily: "'IBM Plex Mono', monospace",
                                fontSize: 12,
                                color: milestone.status === 'released' ? '#00FF00' : '#666666',
                                width: 24,
                                textAlign: 'center',
                                paddingTop: 12,
                            }}>
                                {config.symbol}
                            </div>

                            {/* Content */}
                            <motion.div
                                whileHover={{ borderColor: '#00FF00' }}
                                style={{
                                    flex: 1,
                                    padding: 12,
                                    background: isActive ? 'rgba(0, 255, 0, 0.05)' : '#000000',
                                    border: `1px solid ${isActive ? '#00FF00' : '#333333'}`,
                                    opacity: milestone.status === 'locked' ? 0.5 : 1,
                                }}
                            >
                                <div style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'flex-start',
                                    marginBottom: 8,
                                }}>
                                    <div style={{
                                        fontFamily: "'Space Mono', monospace",
                                        fontWeight: 700,
                                        fontSize: 12,
                                        textTransform: 'uppercase',
                                        letterSpacing: 1,
                                    }}>
                                        M{index + 1}: {milestone.title}
                                    </div>
                                    <div style={{
                                        fontFamily: "'Space Mono', monospace",
                                        fontSize: 12,
                                        fontWeight: 700,
                                        color: '#00FF00',
                                    }}>
                                        {milestone.amount} {escrow.currency}
                                    </div>
                                </div>

                                <div style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                }}>
                                    <div style={{
                                        display: 'inline-block',
                                        padding: '2px 8px',
                                        fontFamily: "'Space Mono', monospace",
                                        fontSize: 9,
                                        fontWeight: 700,
                                        textTransform: 'uppercase',
                                        letterSpacing: 1,
                                        color: config.color,
                                        border: `1px solid ${config.color}`,
                                    }}>
                                        {config.label} ({milestone.percentage}%)
                                    </div>

                                    {/* Action Buttons */}
                                    <div style={{ display: 'flex', gap: 8 }}>
                                        {!isEmployer && milestone.status === 'in_progress' && onSubmit && (
                                            <motion.button
                                                whileHover={{ scale: 1.02 }}
                                                whileTap={{ scale: 0.98 }}
                                                onClick={() => onSubmit(milestone.id)}
                                                style={{
                                                    padding: '4px 12px',
                                                    fontFamily: "'Space Mono', monospace",
                                                    fontSize: 10,
                                                    fontWeight: 700,
                                                    textTransform: 'uppercase',
                                                    letterSpacing: 1,
                                                    background: '#00FF00',
                                                    color: '#000000',
                                                    border: 'none',
                                                    cursor: 'pointer',
                                                }}
                                            >
                                                SUBMIT
                                            </motion.button>
                                        )}

                                        {isEmployer && milestone.status === 'pending_approval' && onApprove && (
                                            <motion.button
                                                whileHover={{ scale: 1.02 }}
                                                whileTap={{ scale: 0.98 }}
                                                onClick={() => onApprove(milestone.id)}
                                                style={{
                                                    padding: '4px 12px',
                                                    fontFamily: "'Space Mono', monospace",
                                                    fontSize: 10,
                                                    fontWeight: 700,
                                                    textTransform: 'uppercase',
                                                    letterSpacing: 1,
                                                    background: '#00FF00',
                                                    color: '#000000',
                                                    border: 'none',
                                                    cursor: 'pointer',
                                                }}
                                            >
                                                APPROVE
                                            </motion.button>
                                        )}

                                        {isEmployer && milestone.status === 'pending_approval' && onDispute && (
                                            <motion.button
                                                whileHover={{ scale: 1.02 }}
                                                whileTap={{ scale: 0.98 }}
                                                onClick={() => onDispute(milestone.id)}
                                                style={{
                                                    padding: '4px 12px',
                                                    fontFamily: "'Space Mono', monospace",
                                                    fontSize: 10,
                                                    fontWeight: 700,
                                                    textTransform: 'uppercase',
                                                    letterSpacing: 1,
                                                    background: '#ff0000',
                                                    color: '#ffffff',
                                                    border: 'none',
                                                    cursor: 'pointer',
                                                }}
                                            >
                                                DISPUTE
                                            </motion.button>
                                        )}
                                    </div>
                                </div>
                            </motion.div>
                        </motion.div>
                    );
                })}
            </motion.div>

            {/* Summary Footer */}
            <motion.div
                variants={staggerItem}
                style={{
                    marginTop: 16,
                    paddingTop: 12,
                    borderTop: '1px solid #333333',
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontFamily: "'IBM Plex Mono', monospace",
                    fontSize: 11,
                    color: '#666666',
                    textTransform: 'uppercase',
                    letterSpacing: 1,
                }}
            >
                <span>RELEASED: {releasedAmount} {escrow.currency}</span>
                <span>REMAINING: {(parseFloat(escrow.totalAmount) - parseFloat(releasedAmount)).toFixed(2)} {escrow.currency}</span>
            </motion.div>
        </motion.div>
    );
};

export default MilestoneProgress;
