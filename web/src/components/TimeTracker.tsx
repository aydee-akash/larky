import React, { useState, useEffect } from 'react';

export type TimerStatus = 'idle' | 'running' | 'paused' | 'stopped' | 'paid';

export interface TimeSession {
    id: string;
    gigId: string;
    hourlyRate: string;
    startedAt: Date;
    pausedAt?: Date;
    stoppedAt?: Date;
    totalSeconds: number;
    status: TimerStatus;
    amountEarned: string;
}

interface TimeTrackerProps {
    session?: TimeSession;
    hourlyRate: string;
    onStart: (rate: string) => void;
    onPause: () => void;
    onResume: () => void;
    onStop: () => void;
    onPay?: () => void;
    isEmployer?: boolean;
}

function formatTime(totalSeconds: number): string {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

function calculateEarnings(seconds: number, hourlyRate: string): string {
    const hours = seconds / 3600;
    return (hours * parseFloat(hourlyRate)).toFixed(4);
}

export const TimeTracker: React.FC<TimeTrackerProps> = ({
    session,
    hourlyRate,
    onStart,
    onPause,
    onResume,
    onStop,
    onPay,
    isEmployer = false,
}) => {
    const [elapsedSeconds, setElapsedSeconds] = useState(0);
    const [editRate, setEditRate] = useState(hourlyRate);
    const [showRateInput, setShowRateInput] = useState(false);

    // Calculate elapsed time for running timers
    useEffect(() => {
        if (!session) {
            setElapsedSeconds(0);
            return;
        }

        if (session.status === 'stopped' || session.status === 'paid') {
            setElapsedSeconds(session.totalSeconds);
            return;
        }

        if (session.status === 'paused') {
            setElapsedSeconds(session.totalSeconds);
            return;
        }

        // Running - update every second
        const startTime = session.startedAt.getTime();
        const updateTimer = () => {
            const now = Date.now();
            const elapsed = Math.floor((now - startTime) / 1000);
            setElapsedSeconds(elapsed);
        };

        updateTimer();
        const interval = setInterval(updateTimer, 1000);
        return () => clearInterval(interval);
    }, [session]);

    const status = session?.status || 'idle';
    const currentEarnings = calculateEarnings(elapsedSeconds, session?.hourlyRate || hourlyRate);

    const handleStart = () => {
        if (showRateInput) {
            onStart(editRate);
            setShowRateInput(false);
        } else {
            setShowRateInput(true);
        }
    };

    return (
        <div style={{
            background: '#0a0a0a',
            padding: 16,
            border: status === 'running'
                ? '2px solid #00FF00'
                : status === 'paused'
                    ? '2px solid #ffff00'
                    : '1px solid #333333',
            fontFamily: "'IBM Plex Mono', monospace",
        }}>
            {/* Header */}
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 12,
                paddingBottom: 12,
                borderBottom: '1px solid #333333',
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{
                        fontFamily: "'Space Mono', monospace",
                        fontSize: 12,
                        fontWeight: 700,
                        color: status === 'running' ? '#00FF00' :
                               status === 'paused' ? '#ffff00' :
                               status === 'stopped' ? '#ff0000' :
                               status === 'paid' ? '#00FF00' : '#666666',
                    }}>
                        {status === 'running' ? '[>]' :
                         status === 'paused' ? '[||]' :
                         status === 'stopped' ? '[X]' :
                         status === 'paid' ? '[OK]' : '[--]'}
                    </span>
                    <span style={{
                        fontFamily: "'Space Mono', monospace",
                        fontWeight: 700,
                        fontSize: 11,
                        textTransform: 'uppercase',
                        letterSpacing: 1,
                        color: '#ffffff',
                    }}>
                        TIME TRACKER
                    </span>
                </div>
                <div style={{
                    fontSize: 10,
                    padding: '4px 8px',
                    border: `1px solid ${
                        status === 'running' ? '#00FF00' :
                        status === 'paused' ? '#ffff00' :
                        status === 'stopped' ? '#ff0000' :
                        status === 'paid' ? '#00FF00' : '#666666'
                    }`,
                    color: status === 'running' ? '#00FF00' :
                           status === 'paused' ? '#ffff00' :
                           status === 'stopped' ? '#ff0000' :
                           status === 'paid' ? '#00FF00' : '#666666',
                    fontFamily: "'Space Mono', monospace",
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: 1,
                }}>
                    {status === 'idle' ? 'READY' :
                     status === 'running' ? 'RUNNING' :
                     status === 'paused' ? 'PAUSED' :
                     status === 'stopped' ? 'STOPPED' : 'PAID'}
                </div>
            </div>

            {/* Timer Display */}
            <div style={{
                textAlign: 'center',
                padding: '16px 0',
                background: '#000000',
                border: '1px solid #333333',
                marginBottom: 12,
            }}>
                <div style={{
                    fontSize: 32,
                    fontWeight: 700,
                    fontFamily: "'Space Mono', monospace",
                    letterSpacing: 4,
                    color: status === 'running' ? '#00FF00' :
                           status === 'paused' ? '#ffff00' : '#ffffff',
                }}>
                    {formatTime(elapsedSeconds)}
                </div>
                <div style={{
                    fontSize: 11,
                    color: '#666666',
                    marginTop: 8,
                    fontFamily: "'Space Mono', monospace",
                    textTransform: 'uppercase',
                    letterSpacing: 1,
                }}>
                    @ {session?.hourlyRate || hourlyRate} XLM/HOUR
                </div>
            </div>

            {/* Earnings Display */}
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: 12,
                background: '#000000',
                border: '1px solid #00FF00',
                marginBottom: 16,
            }}>
                <span style={{
                    fontSize: 10,
                    color: '#888888',
                    fontFamily: "'Space Mono', monospace",
                    textTransform: 'uppercase',
                    letterSpacing: 1,
                }}>
                    {status === 'paid' ? 'AMOUNT PAID' : 'CURRENT EARNINGS'}
                </span>
                <span style={{
                    fontSize: 18,
                    fontWeight: 700,
                    color: '#00FF00',
                    fontFamily: "'Space Mono', monospace",
                }}>
                    {status === 'stopped' || status === 'paid'
                        ? session?.amountEarned
                        : currentEarnings} XLM
                </span>
            </div>

            {/* Rate Input (when starting) */}
            {showRateInput && status === 'idle' && (
                <div style={{ marginBottom: 12 }}>
                    <label style={{
                        fontSize: 10,
                        color: '#888888',
                        display: 'block',
                        marginBottom: 6,
                        fontFamily: "'Space Mono', monospace",
                        textTransform: 'uppercase',
                        letterSpacing: 1,
                    }}>
                        HOURLY RATE (XLM)
                    </label>
                    <input
                        type="number"
                        value={editRate}
                        onChange={(e) => setEditRate(e.target.value)}
                        placeholder="e.g., 50"
                        style={{
                            width: '100%',
                            padding: '10px 12px',
                            border: '2px solid #333333',
                            background: '#000000',
                            fontSize: 14,
                            color: '#ffffff',
                            fontFamily: "'Space Mono', monospace",
                            outline: 'none',
                        }}
                        onFocus={(e) => e.target.style.borderColor = '#00FF00'}
                        onBlur={(e) => e.target.style.borderColor = '#333333'}
                    />
                </div>
            )}

            {/* Control Buttons */}
            <div style={{ display: 'flex', gap: 8 }}>
                {status === 'idle' && !isEmployer && (
                    <button
                        onClick={handleStart}
                        style={{
                            flex: 1,
                            padding: '12px 16px',
                            background: '#00FF00',
                            color: '#000000',
                            border: '2px solid #00FF00',
                            cursor: 'pointer',
                            fontSize: 11,
                            fontWeight: 700,
                            fontFamily: "'Space Mono', monospace",
                            textTransform: 'uppercase',
                            letterSpacing: 1,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 8,
                        }}
                    >
                        {showRateInput ? '[>] START TIMER' : '[+] SET RATE'}
                    </button>
                )}

                {status === 'running' && !isEmployer && (
                    <>
                        <button
                            onClick={onPause}
                            style={{
                                flex: 1,
                                padding: '12px 16px',
                                background: 'transparent',
                                color: '#ffff00',
                                border: '2px solid #ffff00',
                                cursor: 'pointer',
                                fontSize: 11,
                                fontWeight: 700,
                                fontFamily: "'Space Mono', monospace",
                                textTransform: 'uppercase',
                                letterSpacing: 1,
                            }}
                        >
                            [||] PAUSE
                        </button>
                        <button
                            onClick={onStop}
                            style={{
                                flex: 1,
                                padding: '12px 16px',
                                background: 'transparent',
                                color: '#ff0000',
                                border: '2px solid #ff0000',
                                cursor: 'pointer',
                                fontSize: 11,
                                fontWeight: 700,
                                fontFamily: "'Space Mono', monospace",
                                textTransform: 'uppercase',
                                letterSpacing: 1,
                            }}
                        >
                            [X] STOP
                        </button>
                    </>
                )}

                {status === 'paused' && !isEmployer && (
                    <>
                        <button
                            onClick={onResume}
                            style={{
                                flex: 1,
                                padding: '12px 16px',
                                background: '#00FF00',
                                color: '#000000',
                                border: '2px solid #00FF00',
                                cursor: 'pointer',
                                fontSize: 11,
                                fontWeight: 700,
                                fontFamily: "'Space Mono', monospace",
                                textTransform: 'uppercase',
                                letterSpacing: 1,
                            }}
                        >
                            {'[>]'} RESUME
                        </button>
                        <button
                            onClick={onStop}
                            style={{
                                flex: 1,
                                padding: '12px 16px',
                                background: 'transparent',
                                color: '#ff0000',
                                border: '2px solid #ff0000',
                                cursor: 'pointer',
                                fontSize: 11,
                                fontWeight: 700,
                                fontFamily: "'Space Mono', monospace",
                                textTransform: 'uppercase',
                                letterSpacing: 1,
                            }}
                        >
                            [X] STOP
                        </button>
                    </>
                )}

                {status === 'stopped' && isEmployer && onPay && (
                    <button
                        onClick={onPay}
                        style={{
                            flex: 1,
                            padding: '12px 16px',
                            background: '#00FF00',
                            color: '#000000',
                            border: '2px solid #00FF00',
                            cursor: 'pointer',
                            fontSize: 11,
                            fontWeight: 700,
                            fontFamily: "'Space Mono', monospace",
                            textTransform: 'uppercase',
                            letterSpacing: 1,
                        }}
                    >
                        [$] PAY {session?.amountEarned} XLM
                    </button>
                )}

                {status === 'paid' && (
                    <div style={{
                        flex: 1,
                        padding: '12px 16px',
                        background: 'rgba(0, 255, 0, 0.1)',
                        color: '#00FF00',
                        border: '2px solid #00FF00',
                        textAlign: 'center',
                        fontSize: 11,
                        fontWeight: 700,
                        fontFamily: "'Space Mono', monospace",
                        textTransform: 'uppercase',
                        letterSpacing: 1,
                    }}>
                        [OK] PAYMENT COMPLETE
                    </div>
                )}
            </div>
        </div>
    );
};

// Compact timer badge for chat messages
interface TimerBadgeProps {
    session: TimeSession;
    onClick?: () => void;
}

export const TimerBadge: React.FC<TimerBadgeProps> = ({ session, onClick }) => {
    const [elapsed, setElapsed] = useState(0);

    useEffect(() => {
        if (session.status !== 'running') {
            setElapsed(session.totalSeconds);
            return;
        }

        const startTime = session.startedAt.getTime();
        const update = () => {
            const now = Date.now();
            setElapsed(Math.floor((now - startTime) / 1000));
        };

        update();
        const interval = setInterval(update, 1000);
        return () => clearInterval(interval);
    }, [session]);

    const earnings = calculateEarnings(elapsed, session.hourlyRate);

    return (
        <div
            onClick={onClick}
            style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '6px 12px',
                background: '#000000',
                border: `1px solid ${
                    session.status === 'running' ? '#00FF00' :
                    session.status === 'paused' ? '#ffff00' : '#333333'
                }`,
                cursor: onClick ? 'pointer' : 'default',
                fontSize: 11,
                fontFamily: "'Space Mono', monospace",
            }}
        >
            <span style={{
                color: session.status === 'running' ? '#00FF00' :
                       session.status === 'paused' ? '#ffff00' : '#666666',
            }}>
                {session.status === 'running' ? '[>]' : session.status === 'paused' ? '[||]' : '[--]'}
            </span>
            <span style={{ fontWeight: 700, color: '#ffffff' }}>{formatTime(elapsed)}</span>
            <span style={{ color: '#00FF00', fontWeight: 700 }}>{earnings} XLM</span>
        </div>
    );
};

export default TimeTracker;
