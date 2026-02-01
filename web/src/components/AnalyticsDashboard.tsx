import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { staggerContainer, staggerItem } from '../styles/animations';
import {
    HiOutlineChartBar,
    HiOutlineCurrencyDollar,
    HiOutlineCheckCircle,
    HiOutlineClock,
    HiOutlineArrowTrendingUp,
    HiOutlineArrowTrendingDown
} from 'react-icons/hi2';

// Analytics Data Types
export interface MonthlyData {
    month: string;
    income: number;
    expenses: number;
    gigs: number;
}

export interface AnalyticsData {
    monthlyData: MonthlyData[];
    totalEarnings: number;
    totalGigs: number;
    completedGigs: number;
    inProgressGigs: number;
    disputedGigs: number;
    averageGigValue: number;
    completionRate: number;
    avgCompletionTime: number; // in days
    topCategories: Array<{ name: string; count: number; earnings: number }>;
}

// Generate sample data for demo
export const generateSampleAnalytics = (): AnalyticsData => {
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN'];
    const monthlyData: MonthlyData[] = months.map((month, i) => ({
        month,
        income: Math.floor(Math.random() * 500 + 100 + i * 50),
        expenses: Math.floor(Math.random() * 100 + 20),
        gigs: Math.floor(Math.random() * 5 + 1 + i * 0.5),
    }));

    const totalGigs = monthlyData.reduce((sum, m) => sum + m.gigs, 0);
    const completedGigs = Math.floor(totalGigs * 0.85);
    const totalEarnings = monthlyData.reduce((sum, m) => sum + m.income, 0);

    return {
        monthlyData,
        totalEarnings,
        totalGigs,
        completedGigs,
        inProgressGigs: Math.floor(totalGigs * 0.1),
        disputedGigs: Math.floor(totalGigs * 0.05),
        averageGigValue: totalEarnings / completedGigs,
        completionRate: (completedGigs / totalGigs) * 100,
        avgCompletionTime: 4.5,
        topCategories: [
            { name: 'DEVELOPMENT', count: 8, earnings: 1200 },
            { name: 'DESIGN', count: 5, earnings: 450 },
            { name: 'BLOCKCHAIN', count: 3, earnings: 900 },
        ],
    };
};

interface AnalyticsDashboardProps {
    data: AnalyticsData;
    compact?: boolean;
}

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({
    data,
    compact = false,
}) => {
    // Find max income for chart scaling
    const maxIncome = useMemo(() =>
        Math.max(...data.monthlyData.map(m => m.income)),
        [data.monthlyData]
    );

    // Calculate trend
    const trend = useMemo(() => {
        if (data.monthlyData.length < 2) return 0;
        const last = data.monthlyData[data.monthlyData.length - 1].income;
        const prev = data.monthlyData[data.monthlyData.length - 2].income;
        return prev > 0 ? ((last - prev) / prev) * 100 : 0;
    }, [data.monthlyData]);

    if (compact) {
        return (
            <div
                style={{
                    background: '#0a0a0a',
                    border: '1px solid #333333',
                    padding: 12,
                }}
            >
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 12,
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <HiOutlineChartBar size={16} color="#00FF00" />
                        <span
                            style={{
                                fontFamily: "'Space Mono', monospace",
                                fontSize: 10,
                                fontWeight: 700,
                                color: '#00FF00',
                                textTransform: 'uppercase',
                                letterSpacing: 2,
                            }}
                        >
                            QUICK STATS
                        </span>
                    </div>
                </div>
                <div style={{ display: 'flex', gap: 12 }}>
                    <StatMini label="EARNED" value={`${data.totalEarnings.toFixed(0)} XLM`} />
                    <StatMini label="RATE" value={`${data.completionRate.toFixed(0)}%`} />
                    <StatMini label="AVG" value={`${data.averageGigValue.toFixed(0)} XLM`} />
                </div>
            </div>
        );
    }

    return (
        <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
            style={{
                background: '#0a0a0a',
                border: '2px solid #333333',
                fontFamily: "'IBM Plex Mono', monospace",
            }}
        >
            {/* Header */}
            <div
                style={{
                    padding: '16px 20px',
                    borderBottom: '2px solid #00FF00',
                    background: '#000000',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <HiOutlineChartBar size={20} color="#00FF00" />
                    <span
                        style={{
                            fontFamily: "'Space Mono', monospace",
                            fontSize: 12,
                            fontWeight: 700,
                            color: '#ffffff',
                            textTransform: 'uppercase',
                            letterSpacing: 2,
                        }}
                    >
                        ANALYTICS DASHBOARD
                    </span>
                </div>
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                        padding: '4px 8px',
                        background: trend >= 0 ? 'rgba(0, 255, 0, 0.1)' : 'rgba(255, 0, 0, 0.1)',
                        border: `1px solid ${trend >= 0 ? '#00FF00' : '#ff0000'}`,
                    }}
                >
                    {trend >= 0 ? (
                        <HiOutlineArrowTrendingUp size={14} color="#00FF00" />
                    ) : (
                        <HiOutlineArrowTrendingDown size={14} color="#ff0000" />
                    )}
                    <span
                        style={{
                            fontFamily: "'Space Mono', monospace",
                            fontSize: 10,
                            fontWeight: 700,
                            color: trend >= 0 ? '#00FF00' : '#ff0000',
                        }}
                    >
                        {trend >= 0 ? '+' : ''}{trend.toFixed(1)}%
                    </span>
                </div>
            </div>

            {/* Main Stats Grid */}
            <motion.div
                variants={staggerItem}
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, 1fr)',
                    gap: 1,
                    background: '#333333',
                    margin: 0,
                }}
            >
                <StatCard
                    icon={<HiOutlineCurrencyDollar size={16} />}
                    label="EARNED"
                    value={`${data.totalEarnings.toFixed(0)}`}
                    unit="XLM"
                    color="#00FF00"
                />
                <StatCard
                    icon={<HiOutlineCheckCircle size={16} />}
                    label="RATE"
                    value={`${data.completionRate.toFixed(0)}`}
                    unit="%"
                    color="#00FF00"
                />
                <StatCard
                    icon={<HiOutlineChartBar size={16} />}
                    label="AVG VALUE"
                    value={`${data.averageGigValue.toFixed(0)}`}
                    unit="XLM"
                    color="#00ffff"
                />
                <StatCard
                    icon={<HiOutlineClock size={16} />}
                    label="TIME"
                    value={`${data.avgCompletionTime.toFixed(1)}`}
                    unit="DAYS"
                    color="#ffff00"
                />
            </motion.div>

            {/* Monthly Income Chart */}
            <motion.div variants={staggerItem} style={{ padding: 20 }}>
                <div
                    style={{
                        fontFamily: "'Space Mono', monospace",
                        fontSize: 10,
                        fontWeight: 700,
                        color: '#00FF00',
                        textTransform: 'uppercase',
                        letterSpacing: 2,
                        marginBottom: 16,
                        paddingBottom: 8,
                        borderBottom: '1px solid #333333',
                    }}
                >
                    MONTHLY INCOME
                </div>

                {/* Bar Chart */}
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                    }}
                >
                    {/* Value Labels Row */}
                    <div
                        style={{
                            display: 'flex',
                            gap: 8,
                        }}
                    >
                        {data.monthlyData.map((month, i) => {
                            const isLatest = i === data.monthlyData.length - 1;
                            return (
                                <div
                                    key={`label-${month.month}`}
                                    style={{
                                        flex: 1,
                                        textAlign: 'center',
                                        fontFamily: "'Space Mono', monospace",
                                        fontSize: 9,
                                        color: isLatest ? '#00FF00' : '#666666',
                                    }}
                                >
                                    {month.income}
                                </div>
                            );
                        })}
                    </div>

                    {/* Bars Row */}
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'flex-end',
                            gap: 8,
                            height: 100,
                            paddingBottom: 8,
                            borderBottom: '1px solid #333333',
                        }}
                    >
                        {data.monthlyData.map((month, i) => {
                            const height = maxIncome > 0 ? (month.income / maxIncome) * 100 : 0;
                            const isLatest = i === data.monthlyData.length - 1;

                            return (
                                <motion.div
                                    key={month.month}
                                    initial={{ height: 0 }}
                                    animate={{ height: `${height}%` }}
                                    transition={{ delay: i * 0.1, duration: 0.5 }}
                                    whileHover={{ background: '#00FF00' }}
                                    style={{
                                        flex: 1,
                                        background: isLatest ? '#00FF00' : '#333333',
                                        minHeight: 4,
                                        cursor: 'pointer',
                                        transition: 'background 0.15s ease',
                                    }}
                                />
                            );
                        })}
                    </div>
                </div>

                {/* Month Labels */}
                <div
                    style={{
                        display: 'flex',
                        gap: 8,
                        marginTop: 8,
                    }}
                >
                    {data.monthlyData.map((month, i) => (
                        <div
                            key={month.month}
                            style={{
                                flex: 1,
                                textAlign: 'center',
                                fontFamily: "'Space Mono', monospace",
                                fontSize: 9,
                                fontWeight: 700,
                                color: i === data.monthlyData.length - 1 ? '#00FF00' : '#666666',
                                letterSpacing: 1,
                            }}
                        >
                            {month.month}
                        </div>
                    ))}
                </div>
            </motion.div>

            {/* Gig Status Breakdown */}
            <motion.div
                variants={staggerItem}
                style={{
                    padding: '0 20px 20px 20px',
                }}
            >
                <div
                    style={{
                        fontFamily: "'Space Mono', monospace",
                        fontSize: 10,
                        fontWeight: 700,
                        color: '#00FF00',
                        textTransform: 'uppercase',
                        letterSpacing: 2,
                        marginBottom: 12,
                        paddingBottom: 8,
                        borderBottom: '1px solid #333333',
                    }}
                >
                    GIG STATUS
                </div>

                {/* Progress Bar */}
                <div style={{ marginBottom: 12 }}>
                    <div
                        style={{
                            display: 'flex',
                            height: 8,
                            background: '#1a1a1a',
                            overflow: 'hidden',
                        }}
                    >
                        <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${(data.completedGigs / data.totalGigs) * 100}%` }}
                            transition={{ duration: 0.5 }}
                            style={{ background: '#00FF00' }}
                        />
                        <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${(data.inProgressGigs / data.totalGigs) * 100}%` }}
                            transition={{ duration: 0.5, delay: 0.1 }}
                            style={{ background: '#ffff00' }}
                        />
                        <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${(data.disputedGigs / data.totalGigs) * 100}%` }}
                            transition={{ duration: 0.5, delay: 0.2 }}
                            style={{ background: '#ff0000' }}
                        />
                    </div>
                </div>

                {/* Legend */}
                <div style={{ display: 'flex', gap: 16 }}>
                    <StatusLegend color="#00FF00" label="COMPLETED" value={data.completedGigs} />
                    <StatusLegend color="#ffff00" label="IN PROGRESS" value={data.inProgressGigs} />
                    <StatusLegend color="#ff0000" label="DISPUTED" value={data.disputedGigs} />
                </div>
            </motion.div>

            {/* Top Categories */}
            <motion.div
                variants={staggerItem}
                style={{
                    padding: '0 20px 20px 20px',
                }}
            >
                <div
                    style={{
                        fontFamily: "'Space Mono', monospace",
                        fontSize: 10,
                        fontWeight: 700,
                        color: '#00FF00',
                        textTransform: 'uppercase',
                        letterSpacing: 2,
                        marginBottom: 12,
                        paddingBottom: 8,
                        borderBottom: '1px solid #333333',
                    }}
                >
                    TOP CATEGORIES
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {data.topCategories.map((cat, i) => (
                        <CategoryRow
                            key={cat.name}
                            rank={i + 1}
                            name={cat.name}
                            count={cat.count}
                            earnings={cat.earnings}
                            maxEarnings={data.topCategories[0]?.earnings || 1}
                        />
                    ))}
                </div>
            </motion.div>
        </motion.div>
    );
};

// Sub-components
const StatCard: React.FC<{
    icon: React.ReactNode;
    label: string;
    value: string;
    unit: string;
    color: string;
}> = ({ icon, label, value, unit, color }) => (
    <motion.div
        whileHover={{ background: '#1a1a1a' }}
        style={{
            background: '#0a0a0a',
            padding: '12px 10px',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            cursor: 'default',
            overflow: 'hidden',
        }}
    >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, color }}>
            {icon}
            <span
                style={{
                    fontFamily: "'Space Mono', monospace",
                    fontSize: 8,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    letterSpacing: 1,
                    color: '#666666',
                }}
            >
                {label}
            </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 3 }}>
            <span
                style={{
                    fontFamily: "'Space Mono', monospace",
                    fontSize: 18,
                    fontWeight: 700,
                    color: color,
                }}
            >
                {value}
            </span>
            <span
                style={{
                    fontFamily: "'Space Mono', monospace",
                    fontSize: 9,
                    fontWeight: 700,
                    color: '#666666',
                }}
            >
                {unit}
            </span>
        </div>
    </motion.div>
);

const StatMini: React.FC<{ label: string; value: string }> = ({ label, value }) => (
    <div style={{ flex: 1, textAlign: 'center' }}>
        <div
            style={{
                fontFamily: "'Space Mono', monospace",
                fontSize: 9,
                color: '#666666',
                textTransform: 'uppercase',
                marginBottom: 4,
            }}
        >
            {label}
        </div>
        <div
            style={{
                fontFamily: "'Space Mono', monospace",
                fontSize: 14,
                fontWeight: 700,
                color: '#00FF00',
            }}
        >
            {value}
        </div>
    </div>
);

const StatusLegend: React.FC<{ color: string; label: string; value: number }> = ({
    color,
    label,
    value,
}) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <div style={{ width: 8, height: 8, background: color }} />
        <span
            style={{
                fontFamily: "'Space Mono', monospace",
                fontSize: 9,
                color: '#888888',
                textTransform: 'uppercase',
            }}
        >
            {label}
        </span>
        <span
            style={{
                fontFamily: "'Space Mono', monospace",
                fontSize: 10,
                fontWeight: 700,
                color: color,
            }}
        >
            {value}
        </span>
    </div>
);

const CategoryRow: React.FC<{
    rank: number;
    name: string;
    count: number;
    earnings: number;
    maxEarnings: number;
}> = ({ rank, name, count, earnings, maxEarnings }) => {
    const barWidth = (earnings / maxEarnings) * 100;
    const colors = ['#00FF00', '#00ffff', '#ffff00'];
    const color = colors[rank - 1] || '#666666';

    return (
        <motion.div
            whileHover={{ background: '#1a1a1a' }}
            style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '8px 12px',
                background: '#000000',
                border: '1px solid #333333',
                cursor: 'default',
            }}
        >
            <span
                style={{
                    fontFamily: "'Space Mono', monospace",
                    fontSize: 10,
                    fontWeight: 700,
                    color: color,
                    width: 20,
                }}
            >
                #{rank}
            </span>
            <div style={{ flex: 1 }}>
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        marginBottom: 4,
                    }}
                >
                    <span
                        style={{
                            fontFamily: "'Space Mono', monospace",
                            fontSize: 10,
                            fontWeight: 700,
                            color: '#ffffff',
                            textTransform: 'uppercase',
                        }}
                    >
                        {name}
                    </span>
                    <span
                        style={{
                            fontFamily: "'Space Mono', monospace",
                            fontSize: 10,
                            color: '#666666',
                        }}
                    >
                        {count} GIGS
                    </span>
                </div>
                <div
                    style={{
                        height: 4,
                        background: '#1a1a1a',
                        position: 'relative',
                    }}
                >
                    <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${barWidth}%` }}
                        transition={{ duration: 0.5, delay: rank * 0.1 }}
                        style={{
                            height: '100%',
                            background: color,
                        }}
                    />
                </div>
            </div>
            <span
                style={{
                    fontFamily: "'Space Mono', monospace",
                    fontSize: 12,
                    fontWeight: 700,
                    color: color,
                    minWidth: 60,
                    textAlign: 'right',
                }}
            >
                {earnings} XLM
            </span>
        </motion.div>
    );
};

export default AnalyticsDashboard;
