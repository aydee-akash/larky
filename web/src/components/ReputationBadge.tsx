import React from 'react';
import { motion } from 'framer-motion';
import { fadeInUp, staggerContainer, staggerItem } from '../styles/animations';

export interface UserReputation {
    address: string;
    gigs_completed: number;
    milestones_completed: number;
    total_earned: string;
    disputes_won: number;
    disputes_lost: number;
    rating_sum: number;
    rating_count: number;
    stars: number;
}

export type BadgeTier = 'newcomer' | 'rising' | 'trusted' | 'expert' | 'legend';

interface BadgeConfig {
    tier: BadgeTier;
    label: string;
    symbol: string;
    color: string;
}

const badgeConfigs: Record<BadgeTier, Omit<BadgeConfig, 'tier'>> = {
    newcomer: { label: 'NEWCOMER', symbol: '[N]', color: '#666666' },
    rising: { label: 'RISING', symbol: '[R]', color: '#ffffff' },
    trusted: { label: 'TRUSTED', symbol: '[T]', color: '#00FF00' },
    expert: { label: 'EXPERT', symbol: '[E]', color: '#00FF00' },
    legend: { label: 'LEGEND', symbol: '[L]', color: '#00FF00' },
};

export function getReputationTier(rep: UserReputation): BadgeTier {
    const gigs = rep.gigs_completed;
    const stars = rep.stars;

    if (gigs >= 50 && stars >= 4) return 'legend';
    if (gigs >= 20 && stars >= 4) return 'expert';
    if (gigs >= 10 && stars >= 3) return 'trusted';
    if (gigs >= 3) return 'rising';
    return 'newcomer';
}

function renderStars(count: number): string {
    const filled = Math.round(count);
    return '*'.repeat(filled) + '-'.repeat(5 - filled);
}

interface ReputationBadgeProps {
    reputation: UserReputation;
    size?: 'small' | 'medium' | 'large';
    showDetails?: boolean;
    onClick?: () => void;
}

export const ReputationBadge: React.FC<ReputationBadgeProps> = ({
    reputation,
    size = 'medium',
    showDetails = false,
    onClick,
}) => {
    const tier = getReputationTier(reputation);
    const config = badgeConfigs[tier];

    const sizes = {
        small: { font: 10, symbolFont: 12 },
        medium: { font: 12, symbolFont: 14 },
        large: { font: 14, symbolFont: 18 },
    };

    const s = sizes[size];

    return (
        <motion.div
            onClick={onClick}
            whileHover={onClick ? { x: 2 } : undefined}
            style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                cursor: onClick ? 'pointer' : 'default',
                fontFamily: "'IBM Plex Mono', monospace",
            }}
        >
            {/* Badge Symbol */}
            <span
                style={{
                    fontFamily: "'Space Mono', monospace",
                    fontSize: s.symbolFont,
                    fontWeight: 700,
                    color: config.color,
                    border: `1px solid ${config.color}`,
                    padding: '2px 6px',
                }}
            >
                {config.symbol}
            </span>

            {showDetails && (
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{
                        fontFamily: "'Space Mono', monospace",
                        fontSize: s.font,
                        fontWeight: 700,
                        color: config.color,
                        textTransform: 'uppercase',
                        letterSpacing: 1,
                    }}>
                        {config.label}
                    </span>
                    <span style={{
                        fontSize: s.font - 2,
                        color: '#666666',
                    }}>
                        {reputation.gigs_completed} GIGS | {reputation.stars > 0 ? `[${renderStars(reputation.stars)}]` : 'NO RATING'}
                    </span>
                </div>
            )}
        </motion.div>
    );
};

interface ReputationCardProps {
    reputation: UserReputation;
    onClose?: () => void;
}

export const ReputationCard: React.FC<ReputationCardProps> = ({
    reputation,
    onClose,
}) => {
    const tier = getReputationTier(reputation);
    const config = badgeConfigs[tier];

    const winRate = reputation.disputes_won + reputation.disputes_lost > 0
        ? Math.round((reputation.disputes_won / (reputation.disputes_won + reputation.disputes_lost)) * 100)
        : null;

    return (
        <motion.div
            initial="hidden"
            animate="visible"
            variants={fadeInUp}
            style={{
                background: '#0a0a0a',
                padding: 20,
                border: `2px solid ${config.color}`,
                maxWidth: 320,
                fontFamily: "'IBM Plex Mono', monospace",
            }}
        >
            {/* Header */}
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                marginBottom: 16,
                paddingBottom: 16,
                borderBottom: '1px solid #333333',
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{
                        fontFamily: "'Space Mono', monospace",
                        fontSize: 24,
                        fontWeight: 700,
                        color: config.color,
                        border: `2px solid ${config.color}`,
                        padding: '8px 12px',
                    }}>
                        {config.symbol}
                    </div>
                    <div>
                        <div style={{
                            fontFamily: "'Space Mono', monospace",
                            fontSize: 16,
                            fontWeight: 700,
                            color: config.color,
                            textTransform: 'uppercase',
                            letterSpacing: 2,
                        }}>
                            {config.label}
                        </div>
                        <div style={{
                            fontSize: 10,
                            color: '#666666',
                            fontFamily: "'IBM Plex Mono', monospace",
                        }}>
                            {reputation.address.slice(0, 8)}...{reputation.address.slice(-6)}
                        </div>
                    </div>
                </div>
                {onClose && (
                    <motion.button
                        onClick={onClose}
                        whileHover={{ color: '#ff0000', borderColor: '#ff0000' }}
                        style={{
                            background: 'none',
                            border: '1px solid #333333',
                            width: 28,
                            height: 28,
                            fontFamily: "'Space Mono', monospace",
                            fontSize: 16,
                            cursor: 'pointer',
                            color: '#666666',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        X
                    </motion.button>
                )}
            </div>

            {/* ASCII Star Rating */}
            <div style={{
                background: '#000000',
                border: '1px solid #333333',
                padding: 12,
                marginBottom: 16,
                textAlign: 'center',
            }}>
                <div style={{
                    fontFamily: "'Space Mono', monospace",
                    fontSize: 20,
                    marginBottom: 4,
                    letterSpacing: 4,
                    color: reputation.rating_count > 0 ? '#00FF00' : '#666666',
                }}>
                    [{renderStars(reputation.stars)}]
                </div>
                <div style={{ fontSize: 11, color: '#666666', textTransform: 'uppercase', letterSpacing: 1 }}>
                    {reputation.rating_count > 0
                        ? `${reputation.stars.toFixed(1)}/5 FROM ${reputation.rating_count} REVIEWS`
                        : 'NO RATINGS YET'}
                </div>
            </div>

            {/* Stats Grid */}
            <motion.div
                variants={staggerContainer}
                initial="hidden"
                animate="visible"
                style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 8,
                }}
            >
                <StatBox label="GIGS" value={reputation.gigs_completed.toString()} />
                <StatBox label="MILESTONES" value={reputation.milestones_completed.toString()} />
                <StatBox label="EARNED" value={`${parseFloat(reputation.total_earned).toFixed(2)}`} suffix="XLM" />
                <StatBox
                    label="DISPUTES"
                    value={winRate !== null
                        ? `${reputation.disputes_won}W/${reputation.disputes_lost}L`
                        : 'NONE'}
                    suffix={winRate !== null ? `${winRate}%` : undefined}
                />
            </motion.div>

            {/* Progress to Next Tier */}
            <NextTierProgress reputation={reputation} currentTier={tier} />
        </motion.div>
    );
};

const StatBox: React.FC<{
    label: string;
    value: string;
    suffix?: string;
}> = ({ label, value, suffix }) => (
    <motion.div
        variants={staggerItem}
        whileHover={{ borderColor: '#00FF00' }}
        style={{
            background: '#000000',
            border: '1px solid #333333',
            padding: 10,
            textAlign: 'center',
        }}
    >
        <div style={{
            fontFamily: "'Space Mono', monospace",
            fontSize: 16,
            fontWeight: 700,
            color: '#00FF00',
        }}>
            {value}
        </div>
        {suffix && (
            <div style={{
                fontSize: 9,
                color: '#666666',
                textTransform: 'uppercase',
            }}>
                {suffix}
            </div>
        )}
        <div style={{
            fontSize: 9,
            color: '#666666',
            textTransform: 'uppercase',
            letterSpacing: 1,
            marginTop: 4,
        }}>
            {label}
        </div>
    </motion.div>
);

const NextTierProgress: React.FC<{
    reputation: UserReputation;
    currentTier: BadgeTier;
}> = ({ reputation, currentTier }) => {
    const tierOrder: BadgeTier[] = ['newcomer', 'rising', 'trusted', 'expert', 'legend'];
    const currentIndex = tierOrder.indexOf(currentTier);

    if (currentIndex >= tierOrder.length - 1) {
        return (
            <div style={{
                marginTop: 16,
                padding: 12,
                background: '#000000',
                border: '1px solid #00FF00',
                textAlign: 'center',
                fontFamily: "'Space Mono', monospace",
                fontSize: 11,
                color: '#00FF00',
                textTransform: 'uppercase',
                letterSpacing: 2,
            }}>
                [L] MAXIMUM TIER ACHIEVED
            </div>
        );
    }

    const nextTier = tierOrder[currentIndex + 1];
    const nextConfig = badgeConfigs[nextTier];

    const requirements: Record<BadgeTier, { gigs: number; stars: number }> = {
        newcomer: { gigs: 0, stars: 0 },
        rising: { gigs: 3, stars: 0 },
        trusted: { gigs: 10, stars: 3 },
        expert: { gigs: 20, stars: 4 },
        legend: { gigs: 50, stars: 4 },
    };

    const req = requirements[nextTier];
    const gigsProgress = Math.min(100, (reputation.gigs_completed / req.gigs) * 100);
    const starsProgress = req.stars > 0
        ? Math.min(100, (reputation.stars / req.stars) * 100)
        : 100;

    const renderProgressBar = (progress: number) => {
        const filled = Math.round(progress / 10);
        return '[' + '='.repeat(filled) + '-'.repeat(10 - filled) + ']';
    };

    return (
        <div style={{
            marginTop: 16,
            padding: 12,
            background: '#000000',
            border: '1px solid #333333',
            fontFamily: "'IBM Plex Mono', monospace",
        }}>
            <div style={{
                fontSize: 10,
                color: '#666666',
                marginBottom: 12,
                textTransform: 'uppercase',
                letterSpacing: 1,
            }}>
                NEXT: {nextConfig.symbol} {nextConfig.label}
            </div>

            <div style={{ marginBottom: 8 }}>
                <div style={{
                    fontSize: 10,
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: 4,
                    color: '#ffffff',
                }}>
                    <span>GIGS: {reputation.gigs_completed}/{req.gigs}</span>
                    <span>{Math.round(gigsProgress)}%</span>
                </div>
                <div style={{
                    fontFamily: "'Space Mono', monospace",
                    fontSize: 12,
                    color: gigsProgress >= 100 ? '#00FF00' : '#666666',
                    letterSpacing: 2,
                }}>
                    {renderProgressBar(gigsProgress)}
                </div>
            </div>

            {req.stars > 0 && (
                <div>
                    <div style={{
                        fontSize: 10,
                        display: 'flex',
                        justifyContent: 'space-between',
                        marginBottom: 4,
                        color: '#ffffff',
                    }}>
                        <span>RATING: {reputation.stars.toFixed(1)}/{req.stars}</span>
                        <span>{Math.round(starsProgress)}%</span>
                    </div>
                    <div style={{
                        fontFamily: "'Space Mono', monospace",
                        fontSize: 12,
                        color: starsProgress >= 100 ? '#00FF00' : '#666666',
                        letterSpacing: 2,
                    }}>
                        {renderProgressBar(starsProgress)}
                    </div>
                </div>
            )}
        </div>
    );
};

export default ReputationBadge;
