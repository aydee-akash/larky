import React from 'react';
import { motion } from 'framer-motion';
import { SUPPORTED_CURRENCIES, type StellarCurrency } from '../config/currencies';

interface CurrencySelectorProps {
    selected: string;
    onChange: (currencyCode: string) => void;
    balances?: Record<string, string>;
    disabled?: boolean;
    showBalances?: boolean;
    compact?: boolean;
}

export function CurrencySelector({
    selected,
    onChange,
    balances,
    disabled = false,
    showBalances = true,
    compact = false,
}: CurrencySelectorProps) {
    const currencies = Object.values(SUPPORTED_CURRENCIES);

    if (compact) {
        return (
            <select
                value={selected}
                onChange={(e) => onChange(e.target.value)}
                disabled={disabled}
                style={{
                    width: 'auto',
                    minWidth: 100,
                    padding: '8px 12px',
                    cursor: disabled ? 'not-allowed' : 'pointer',
                    background: '#000000',
                    border: '2px solid #333333',
                    color: '#ffffff',
                    fontFamily: "'Space Mono', monospace",
                    fontSize: 12,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: 1,
                    outline: 'none',
                }}
            >
                {currencies.map((currency) => (
                    <option
                        key={currency.code}
                        value={currency.code}
                        style={{
                            background: '#0a0a0a',
                            color: '#ffffff',
                        }}
                    >
                        {currency.code}
                        {showBalances && balances?.[currency.code]
                            ? ` (${balances[currency.code]})`
                            : ''}
                    </option>
                ))}
            </select>
        );
    }

    return (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {currencies.map((currency) => (
                <CurrencyOption
                    key={currency.code}
                    currency={currency}
                    isSelected={selected === currency.code}
                    balance={balances?.[currency.code]}
                    onClick={() => !disabled && onChange(currency.code)}
                    disabled={disabled}
                    showBalance={showBalances}
                />
            ))}
        </div>
    );
}

interface CurrencyOptionProps {
    currency: StellarCurrency;
    isSelected: boolean;
    balance?: string;
    onClick: () => void;
    disabled?: boolean;
    showBalance?: boolean;
}

function CurrencyOption({
    currency,
    isSelected,
    balance,
    onClick,
    disabled,
    showBalance,
}: CurrencyOptionProps) {
    return (
        <motion.button
            type="button"
            onClick={onClick}
            disabled={disabled}
            whileHover={!disabled ? { borderColor: '#00FF00' } : undefined}
            whileTap={!disabled ? { scale: 0.98 } : undefined}
            style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '12px 16px',
                border: isSelected
                    ? '2px solid #00FF00'
                    : '2px solid #333333',
                background: isSelected
                    ? 'rgba(0, 255, 0, 0.05)'
                    : '#000000',
                cursor: disabled ? 'not-allowed' : 'pointer',
                opacity: disabled ? 0.5 : 1,
                transition: 'all 0.15s ease',
                flex: 1,
                minWidth: 140,
                fontFamily: "'IBM Plex Mono', monospace",
            }}
        >
            <div style={{
                fontFamily: "'Space Mono', monospace",
                fontSize: 14,
                fontWeight: 700,
                color: isSelected ? '#00FF00' : '#ffffff',
                border: `1px solid ${isSelected ? '#00FF00' : '#333333'}`,
                padding: '4px 8px',
            }}>
                [{currency.code}]
            </div>
            <div style={{ textAlign: 'left' }}>
                <div style={{
                    fontFamily: "'Space Mono', monospace",
                    fontWeight: 700,
                    fontSize: 12,
                    color: isSelected ? '#00FF00' : '#ffffff',
                    textTransform: 'uppercase',
                    letterSpacing: 1,
                }}>
                    {currency.name}
                </div>
                {showBalance && balance && (
                    <div style={{
                        fontSize: 10,
                        color: '#666666',
                        textTransform: 'uppercase',
                    }}>
                        {balance} AVAILABLE
                    </div>
                )}
                {currency.isStablecoin && (
                    <div style={{
                        fontSize: 9,
                        color: '#00FF00',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: 1,
                    }}>
                        STABLECOIN
                    </div>
                )}
            </div>
        </motion.button>
    );
}

// Badge component for displaying currency in messages
interface CurrencyBadgeProps {
    amount: string;
    currency: string;
    size?: 'small' | 'medium' | 'large';
}

export function CurrencyBadge({ amount, currency, size = 'medium' }: CurrencyBadgeProps) {
    const currencyInfo = SUPPORTED_CURRENCIES[currency] || SUPPORTED_CURRENCIES.XLM;

    const sizes = {
        small: { fontSize: 10, padding: '2px 6px' },
        medium: { fontSize: 12, padding: '4px 10px' },
        large: { fontSize: 16, padding: '8px 16px' },
    };

    const style = sizes[size];

    return (
        <span
            style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: style.padding,
                background: '#000000',
                border: `1px solid ${currencyInfo.isStablecoin ? '#00FF00' : '#ffffff'}`,
                fontFamily: "'Space Mono', monospace",
                fontSize: style.fontSize,
                fontWeight: 700,
                color: currencyInfo.isStablecoin ? '#00FF00' : '#ffffff',
                textTransform: 'uppercase',
                letterSpacing: 1,
            }}
        >
            {amount} {currency}
        </span>
    );
}

// Display component for multi-currency balances
interface BalanceDisplayProps {
    balances: Record<string, string>;
    compact?: boolean;
}

export function BalanceDisplay({ balances, compact = false }: BalanceDisplayProps) {
    if (compact) {
        return (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {Object.entries(balances).map(([code, amount]) => (
                    <CurrencyBadge key={code} amount={amount} currency={code} size="small" />
                ))}
            </div>
        );
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                padding: 12,
                background: '#0a0a0a',
                border: '1px solid #333333',
                fontFamily: "'IBM Plex Mono', monospace",
            }}
        >
            <div style={{
                fontFamily: "'Space Mono', monospace",
                fontSize: 10,
                color: '#00FF00',
                marginBottom: 4,
                textTransform: 'uppercase',
                letterSpacing: 2,
                paddingBottom: 8,
                borderBottom: '1px solid #333333',
            }}>
                BALANCES
            </div>
            {Object.entries(balances).map(([code, amount]) => {
                const currency = SUPPORTED_CURRENCIES[code];
                return (
                    <motion.div
                        key={code}
                        whileHover={{ x: 4, borderLeftColor: '#00FF00' }}
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '8px',
                            background: '#000000',
                            borderLeft: '2px solid #333333',
                        }}
                    >
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                        }}>
                            <span style={{
                                fontFamily: "'Space Mono', monospace",
                                fontWeight: 700,
                                color: '#ffffff',
                                fontSize: 12,
                            }}>
                                [{code}]
                            </span>
                            <span style={{
                                fontSize: 11,
                                color: '#666666',
                                textTransform: 'uppercase',
                            }}>
                                {currency?.name || code}
                            </span>
                        </div>
                        <span style={{
                            fontFamily: "'Space Mono', monospace",
                            fontWeight: 700,
                            fontSize: 12,
                            color: parseFloat(amount) > 0 ? '#00FF00' : '#666666',
                        }}>
                            {amount}
                        </span>
                    </motion.div>
                );
            })}
        </motion.div>
    );
}
