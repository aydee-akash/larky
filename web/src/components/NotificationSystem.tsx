import React, { useState, useEffect, useCallback, createContext, useContext } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { notification as notificationAnimation } from '../styles/animations';

// Notification Types
export type NotificationType = 'message' | 'payment' | 'escrow' | 'milestone' | 'dispute' | 'system';

export interface Notification {
    id: string;
    type: NotificationType;
    title: string;
    message: string;
    timestamp: Date;
    read: boolean;
    data?: {
        contactId?: string;
        amount?: string;
        currency?: string;
        milestoneTitle?: string;
        senderName?: string;
    };
}

// Notification Config
const notificationConfig: Record<NotificationType, { symbol: string; color: string; label: string }> = {
    message: { symbol: '[M]', color: '#ffffff', label: 'MESSAGE' },
    payment: { symbol: '[$]', color: '#00FF00', label: 'PAYMENT' },
    escrow: { symbol: '[E]', color: '#00ffff', label: 'ESCROW' },
    milestone: { symbol: '[*]', color: '#ffff00', label: 'MILESTONE' },
    dispute: { symbol: '[!]', color: '#ff0000', label: 'DISPUTE' },
    system: { symbol: '[S]', color: '#888888', label: 'SYSTEM' },
};

// Context for global notification access
interface NotificationContextType {
    notifications: Notification[];
    unreadCount: number;
    addNotification: (notification: Omit<Notification, 'id' | 'timestamp' | 'read'>) => void;
    markAsRead: (id: string) => void;
    markAllAsRead: () => void;
    clearNotification: (id: string) => void;
    clearAll: () => void;
}

const NotificationContext = createContext<NotificationContextType | null>(null);

export const useNotifications = () => {
    const context = useContext(NotificationContext);
    if (!context) {
        throw new Error('useNotifications must be used within a NotificationProvider');
    }
    return context;
};

// Provider Component
interface NotificationProviderProps {
    children: React.ReactNode;
    maxNotifications?: number;
    toastDuration?: number;
}

export const NotificationProvider: React.FC<NotificationProviderProps> = ({
    children,
    maxNotifications = 50,
    toastDuration = 5000,
}) => {
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [toasts, setToasts] = useState<Notification[]>([]);

    const unreadCount = notifications.filter(n => !n.read).length;

    const addNotification = useCallback((notification: Omit<Notification, 'id' | 'timestamp' | 'read'>) => {
        const newNotification: Notification = {
            ...notification,
            id: `notif-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            timestamp: new Date(),
            read: false,
        };

        // Add to notifications list
        setNotifications(prev => {
            const updated = [newNotification, ...prev];
            return updated.slice(0, maxNotifications);
        });

        // Add to toasts for popup display
        setToasts(prev => [...prev, newNotification]);

        // Auto-remove toast after duration
        setTimeout(() => {
            setToasts(prev => prev.filter(t => t.id !== newNotification.id));
        }, toastDuration);

        // Play notification sound (optional)
        // playNotificationSound(notification.type);
    }, [maxNotifications, toastDuration]);

    const markAsRead = useCallback((id: string) => {
        setNotifications(prev =>
            prev.map(n => n.id === id ? { ...n, read: true } : n)
        );
    }, []);

    const markAllAsRead = useCallback(() => {
        setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    }, []);

    const clearNotification = useCallback((id: string) => {
        setNotifications(prev => prev.filter(n => n.id !== id));
    }, []);

    const clearAll = useCallback(() => {
        setNotifications([]);
    }, []);

    const dismissToast = useCallback((id: string) => {
        setToasts(prev => prev.filter(t => t.id !== id));
    }, []);

    return (
        <NotificationContext.Provider
            value={{
                notifications,
                unreadCount,
                addNotification,
                markAsRead,
                markAllAsRead,
                clearNotification,
                clearAll,
            }}
        >
            {children}
            <NotificationToasts toasts={toasts} onDismiss={dismissToast} />
        </NotificationContext.Provider>
    );
};

// Toast Notifications (popup alerts)
interface NotificationToastsProps {
    toasts: Notification[];
    onDismiss: (id: string) => void;
}

const NotificationToasts: React.FC<NotificationToastsProps> = ({ toasts, onDismiss }) => {
    return (
        <div
            style={{
                position: 'fixed',
                top: 20,
                right: 20,
                zIndex: 9999,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                maxWidth: 360,
                pointerEvents: 'none',
            }}
        >
            <AnimatePresence>
                {toasts.map((toast) => (
                    <NotificationToast
                        key={toast.id}
                        notification={toast}
                        onDismiss={() => onDismiss(toast.id)}
                    />
                ))}
            </AnimatePresence>
        </div>
    );
};

interface NotificationToastProps {
    notification: Notification;
    onDismiss: () => void;
}

const NotificationToast: React.FC<NotificationToastProps> = ({ notification, onDismiss }) => {
    const config = notificationConfig[notification.type];

    return (
        <motion.div
            variants={notificationAnimation}
            initial="hidden"
            animate="visible"
            exit="exit"
            style={{
                background: '#0a0a0a',
                border: `2px solid ${config.color}`,
                padding: 0,
                pointerEvents: 'auto',
                cursor: 'pointer',
                fontFamily: "'IBM Plex Mono', monospace",
            }}
            onClick={onDismiss}
        >
            {/* Header */}
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 12px',
                    borderBottom: `1px solid ${config.color}`,
                    background: '#000000',
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                        style={{
                            fontFamily: "'Space Mono', monospace",
                            fontSize: 12,
                            fontWeight: 700,
                            color: config.color,
                        }}
                    >
                        {config.symbol}
                    </span>
                    <span
                        style={{
                            fontFamily: "'Space Mono', monospace",
                            fontSize: 10,
                            fontWeight: 700,
                            color: config.color,
                            textTransform: 'uppercase',
                            letterSpacing: 1,
                        }}
                    >
                        {config.label}
                    </span>
                </div>
                <motion.button
                    whileHover={{ color: '#ff0000' }}
                    onClick={(e) => {
                        e.stopPropagation();
                        onDismiss();
                    }}
                    style={{
                        background: 'none',
                        border: 'none',
                        color: '#666666',
                        fontFamily: "'Space Mono', monospace",
                        fontSize: 14,
                        cursor: 'pointer',
                        padding: 0,
                    }}
                >
                    X
                </motion.button>
            </div>

            {/* Body */}
            <div style={{ padding: '12px' }}>
                <div
                    style={{
                        fontFamily: "'Space Mono', monospace",
                        fontSize: 12,
                        fontWeight: 700,
                        color: '#ffffff',
                        marginBottom: 4,
                        textTransform: 'uppercase',
                    }}
                >
                    {notification.title}
                </div>
                <div
                    style={{
                        fontSize: 11,
                        color: '#888888',
                        lineHeight: 1.4,
                    }}
                >
                    {notification.message}
                </div>
                {notification.data?.amount && (
                    <div
                        style={{
                            marginTop: 8,
                            padding: '6px 10px',
                            background: '#000000',
                            border: '1px solid #00FF00',
                            display: 'inline-block',
                        }}
                    >
                        <span
                            style={{
                                fontFamily: "'Space Mono', monospace",
                                fontSize: 14,
                                fontWeight: 700,
                                color: '#00FF00',
                            }}
                        >
                            {notification.data.amount} {notification.data.currency || 'XLM'}
                        </span>
                    </div>
                )}
            </div>

            {/* Progress bar for auto-dismiss */}
            <motion.div
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: 5, ease: 'linear' }}
                style={{
                    height: 2,
                    background: config.color,
                    transformOrigin: 'left',
                }}
            />
        </motion.div>
    );
};

// Notification Center (dropdown panel)
interface NotificationCenterProps {
    isOpen: boolean;
    onClose: () => void;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({ isOpen, onClose }) => {
    const { notifications, unreadCount, markAsRead, markAllAsRead, clearNotification, clearAll } = useNotifications();

    if (!isOpen) return null;

    return (
        <>
            {/* Backdrop */}
            <div
                style={{
                    position: 'fixed',
                    inset: 0,
                    zIndex: 998,
                }}
                onClick={onClose}
            />

            {/* Panel */}
            <motion.div
                initial={{ opacity: 0, y: -10, x: 10 }}
                animate={{ opacity: 1, y: 0, x: 0 }}
                exit={{ opacity: 0, y: -10 }}
                style={{
                    position: 'fixed',
                    top: 60,
                    right: 20,
                    width: 380,
                    maxHeight: 'calc(100vh - 100px)',
                    background: '#0a0a0a',
                    border: '2px solid #333333',
                    zIndex: 999,
                    display: 'flex',
                    flexDirection: 'column',
                    fontFamily: "'IBM Plex Mono', monospace",
                }}
            >
                {/* Header */}
                <div
                    style={{
                        padding: '16px',
                        borderBottom: '2px solid #00FF00',
                        background: '#000000',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <span
                            style={{
                                fontFamily: "'Space Mono', monospace",
                                fontSize: 14,
                                fontWeight: 700,
                                color: '#00FF00',
                            }}
                        >
                            [N]
                        </span>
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
                            NOTIFICATIONS
                        </span>
                        {unreadCount > 0 && (
                            <span
                                style={{
                                    background: '#00FF00',
                                    color: '#000000',
                                    fontFamily: "'Space Mono', monospace",
                                    fontSize: 10,
                                    fontWeight: 700,
                                    padding: '2px 8px',
                                }}
                            >
                                {unreadCount}
                            </span>
                        )}
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                        {unreadCount > 0 && (
                            <motion.button
                                whileHover={{ color: '#00FF00' }}
                                onClick={markAllAsRead}
                                style={{
                                    background: 'none',
                                    border: '1px solid #333333',
                                    color: '#666666',
                                    fontFamily: "'Space Mono', monospace",
                                    fontSize: 9,
                                    padding: '4px 8px',
                                    cursor: 'pointer',
                                    textTransform: 'uppercase',
                                }}
                            >
                                MARK READ
                            </motion.button>
                        )}
                        {notifications.length > 0 && (
                            <motion.button
                                whileHover={{ color: '#ff0000' }}
                                onClick={clearAll}
                                style={{
                                    background: 'none',
                                    border: '1px solid #333333',
                                    color: '#666666',
                                    fontFamily: "'Space Mono', monospace",
                                    fontSize: 9,
                                    padding: '4px 8px',
                                    cursor: 'pointer',
                                    textTransform: 'uppercase',
                                }}
                            >
                                CLEAR
                            </motion.button>
                        )}
                        <motion.button
                            whileHover={{ color: '#ff0000' }}
                            onClick={onClose}
                            style={{
                                background: 'none',
                                border: 'none',
                                color: '#666666',
                                fontFamily: "'Space Mono', monospace",
                                fontSize: 14,
                                cursor: 'pointer',
                                padding: '0 4px',
                            }}
                        >
                            X
                        </motion.button>
                    </div>
                </div>

                {/* Notifications List */}
                <div
                    style={{
                        flex: 1,
                        overflowY: 'auto',
                    }}
                >
                    {notifications.length === 0 ? (
                        <div
                            style={{
                                padding: 40,
                                textAlign: 'center',
                                color: '#666666',
                            }}
                        >
                            <div
                                style={{
                                    fontFamily: "'Space Mono', monospace",
                                    fontSize: 24,
                                    marginBottom: 12,
                                }}
                            >
                                [ ]
                            </div>
                            <div
                                style={{
                                    fontSize: 11,
                                    textTransform: 'uppercase',
                                    letterSpacing: 1,
                                }}
                            >
                                No notifications yet
                            </div>
                        </div>
                    ) : (
                        notifications.map((notification) => (
                            <NotificationItem
                                key={notification.id}
                                notification={notification}
                                onRead={() => markAsRead(notification.id)}
                                onClear={() => clearNotification(notification.id)}
                            />
                        ))
                    )}
                </div>
            </motion.div>
        </>
    );
};

interface NotificationItemProps {
    notification: Notification;
    onRead: () => void;
    onClear: () => void;
}

const NotificationItem: React.FC<NotificationItemProps> = ({ notification, onRead, onClear }) => {
    const config = notificationConfig[notification.type];

    const formatTime = (date: Date) => {
        const now = new Date();
        const diff = now.getTime() - date.getTime();
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);

        if (minutes < 1) return 'NOW';
        if (minutes < 60) return `${minutes}M AGO`;
        if (hours < 24) return `${hours}H AGO`;
        return `${days}D AGO`;
    };

    return (
        <motion.div
            whileHover={{ background: '#1a1a1a' }}
            onClick={onRead}
            style={{
                padding: '12px 16px',
                borderBottom: '1px solid #222222',
                cursor: 'pointer',
                background: notification.read ? 'transparent' : 'rgba(0, 255, 0, 0.02)',
                borderLeft: notification.read ? 'none' : `3px solid ${config.color}`,
            }}
        >
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    marginBottom: 6,
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                        style={{
                            fontFamily: "'Space Mono', monospace",
                            fontSize: 10,
                            fontWeight: 700,
                            color: config.color,
                        }}
                    >
                        {config.symbol}
                    </span>
                    <span
                        style={{
                            fontFamily: "'Space Mono', monospace",
                            fontSize: 11,
                            fontWeight: 700,
                            color: notification.read ? '#888888' : '#ffffff',
                            textTransform: 'uppercase',
                        }}
                    >
                        {notification.title}
                    </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                        style={{
                            fontSize: 9,
                            color: '#666666',
                            fontFamily: "'Space Mono', monospace",
                        }}
                    >
                        {formatTime(notification.timestamp)}
                    </span>
                    <motion.button
                        whileHover={{ color: '#ff0000' }}
                        onClick={(e) => {
                            e.stopPropagation();
                            onClear();
                        }}
                        style={{
                            background: 'none',
                            border: 'none',
                            color: '#444444',
                            fontFamily: "'Space Mono', monospace",
                            fontSize: 10,
                            cursor: 'pointer',
                            padding: 0,
                        }}
                    >
                        X
                    </motion.button>
                </div>
            </div>
            <div
                style={{
                    fontSize: 10,
                    color: notification.read ? '#666666' : '#888888',
                    lineHeight: 1.4,
                    marginLeft: 18,
                }}
            >
                {notification.message}
            </div>
            {notification.data?.amount && (
                <div
                    style={{
                        marginTop: 8,
                        marginLeft: 18,
                    }}
                >
                    <span
                        style={{
                            fontFamily: "'Space Mono', monospace",
                            fontSize: 12,
                            fontWeight: 700,
                            color: '#00FF00',
                            padding: '2px 8px',
                            border: '1px solid #00FF00',
                            background: '#000000',
                        }}
                    >
                        {notification.data.amount} {notification.data.currency || 'XLM'}
                    </span>
                </div>
            )}
        </motion.div>
    );
};

// Notification Bell Button
interface NotificationBellProps {
    onClick: () => void;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({ onClick }) => {
    const { unreadCount } = useNotifications();

    return (
        <motion.button
            whileHover={{ borderColor: '#00FF00' }}
            whileTap={{ scale: 0.98 }}
            onClick={onClick}
            style={{
                position: 'relative',
                background: '#000000',
                border: '1px solid #333333',
                width: 40,
                height: 40,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                fontFamily: "'Space Mono', monospace",
                fontSize: 14,
                color: unreadCount > 0 ? '#00FF00' : '#666666',
            }}
        >
            [N]
            {unreadCount > 0 && (
                <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    style={{
                        position: 'absolute',
                        top: -4,
                        right: -4,
                        background: '#00FF00',
                        color: '#000000',
                        fontFamily: "'Space Mono', monospace",
                        fontSize: 9,
                        fontWeight: 700,
                        minWidth: 16,
                        height: 16,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '0 4px',
                    }}
                >
                    {unreadCount > 99 ? '99+' : unreadCount}
                </motion.div>
            )}
        </motion.button>
    );
};

// Helper function to create common notifications
export const createNotification = {
    message: (senderName: string, preview: string, contactId?: string) => ({
        type: 'message' as NotificationType,
        title: 'New Message',
        message: `${senderName}: ${preview.slice(0, 50)}${preview.length > 50 ? '...' : ''}`,
        data: { senderName, contactId },
    }),

    paymentReceived: (amount: string, currency: string, senderName?: string) => ({
        type: 'payment' as NotificationType,
        title: 'Payment Received',
        message: senderName ? `${senderName} sent you a payment` : 'You received a payment',
        data: { amount, currency, senderName },
    }),

    paymentSent: (amount: string, currency: string, recipientName?: string) => ({
        type: 'payment' as NotificationType,
        title: 'Payment Sent',
        message: recipientName ? `Payment sent to ${recipientName}` : 'Your payment was successful',
        data: { amount, currency },
    }),

    escrowCreated: (amount: string, currency: string) => ({
        type: 'escrow' as NotificationType,
        title: 'Escrow Created',
        message: 'Funds have been locked in escrow',
        data: { amount, currency },
    }),

    escrowReleased: (amount: string, currency: string) => ({
        type: 'escrow' as NotificationType,
        title: 'Escrow Released',
        message: 'Escrow funds have been released',
        data: { amount, currency },
    }),

    milestoneApproved: (milestoneTitle: string, amount: string, currency: string) => ({
        type: 'milestone' as NotificationType,
        title: 'Milestone Approved',
        message: `"${milestoneTitle}" has been approved`,
        data: { milestoneTitle, amount, currency },
    }),

    milestoneSubmitted: (milestoneTitle: string) => ({
        type: 'milestone' as NotificationType,
        title: 'Milestone Submitted',
        message: `"${milestoneTitle}" is pending approval`,
        data: { milestoneTitle },
    }),

    disputeOpened: (reason: string) => ({
        type: 'dispute' as NotificationType,
        title: 'Dispute Opened',
        message: reason.slice(0, 60) + (reason.length > 60 ? '...' : ''),
    }),

    disputeResolved: (outcome: string) => ({
        type: 'dispute' as NotificationType,
        title: 'Dispute Resolved',
        message: outcome,
    }),

    system: (title: string, message: string) => ({
        type: 'system' as NotificationType,
        title,
        message,
    }),
};

export default NotificationProvider;
