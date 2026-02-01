import React, { useState } from 'react';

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

// Parse invoice message from chat content
export function parseInvoiceMessage(content: string): { id: string; number: string; total: string; status: string } | null {
    if (!content.startsWith('[INVOICE:')) return null;

    try {
        const match = content.match(/\[INVOICE:([^|]+)\|([^|]+)\|([^|]+)\|([^\]]+)\]/);
        if (!match) return null;

        return {
            id: match[1],
            number: match[2],
            total: match[3],
            status: match[4]
        };
    } catch {
        return null;
    }
}

// Parse invoice export message
export function parseInvoiceExport(content: string): { address: string; count: string; total: string; format: string } | null {
    if (!content.startsWith('[INVOICE_EXPORT:')) return null;

    try {
        const match = content.match(/\[INVOICE_EXPORT:([^|]+)\|([^|]+)\|([^|]+)\|([^\]]+)\]/);
        if (!match) return null;

        return {
            address: match[1],
            count: match[2],
            total: match[3],
            format: match[4]
        };
    } catch {
        return null;
    }
}

interface InvoiceCardProps {
    invoice: Invoice;
    onDownloadPDF?: () => void;
    onMarkPaid?: (txHash: string) => void;
    isOwn?: boolean;
}

export const InvoiceCard: React.FC<InvoiceCardProps> = ({
    invoice,
    onDownloadPDF,
    onMarkPaid,
    isOwn = false
}) => {
    const [showDetails, setShowDetails] = useState(false);

    const statusColors: Record<InvoiceStatus, { bg: string; text: string; border: string }> = {
        draft: { bg: 'rgba(107, 114, 128, 0.2)', text: '#6b7280', border: '#6b7280' },
        sent: { bg: 'rgba(59, 130, 246, 0.2)', text: '#3b82f6', border: '#3b82f6' },
        paid: { bg: 'rgba(16, 185, 129, 0.2)', text: '#10b981', border: '#10b981' },
        cancelled: { bg: 'rgba(239, 68, 68, 0.2)', text: '#ef4444', border: '#ef4444' }
    };

    const statusIcons: Record<InvoiceStatus, string> = {
        draft: '📝',
        sent: '📤',
        paid: '✅',
        cancelled: '❌'
    };

    const colors = statusColors[invoice.status];

    return (
        <div style={{
            background: 'var(--bg-card)',
            borderRadius: 'var(--radius-lg)',
            border: `1px solid ${colors.border}`,
            overflow: 'hidden',
            maxWidth: 400,
        }}>
            {/* Header */}
            <div style={{
                padding: '16px',
                background: colors.bg,
                borderBottom: `1px solid ${colors.border}`,
            }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 24 }}>🧾</span>
                        <div>
                            <div style={{ fontWeight: 700, fontSize: 16 }}>{invoice.invoice_number}</div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                                {new Date(invoice.created_at).toLocaleDateString()}
                            </div>
                        </div>
                    </div>
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '4px 10px',
                        borderRadius: 'var(--radius-full)',
                        background: colors.bg,
                        border: `1px solid ${colors.border}`,
                    }}>
                        <span>{statusIcons[invoice.status]}</span>
                        <span style={{ fontSize: 12, fontWeight: 600, color: colors.text }}>
                            {invoice.status.toUpperCase()}
                        </span>
                    </div>
                </div>
            </div>

            {/* Amount */}
            <div style={{
                padding: '20px 16px',
                textAlign: 'center',
                background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.05) 0%, rgba(16, 185, 129, 0.05) 100%)',
            }}>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>Total Amount</div>
                <div style={{ fontSize: 32, fontWeight: 700, color: '#f59e0b' }}>
                    {invoice.total} <span style={{ fontSize: 16 }}>{invoice.currency}</span>
                </div>
                {invoice.tax_rate > 0 && (
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                        Includes {invoice.tax_rate}% tax ({invoice.tax_amount} {invoice.currency})
                    </div>
                )}
            </div>

            {/* From/To */}
            <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                    <div>
                        <div style={{ color: 'var(--text-muted)', fontSize: 11 }}>From</div>
                        <div style={{ fontWeight: 500 }}>
                            {invoice.from_name || `${invoice.from_address.slice(0, 8)}...`}
                        </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                        <div style={{ color: 'var(--text-muted)', fontSize: 11 }}>To</div>
                        <div style={{ fontWeight: 500 }}>
                            {invoice.to_name || `${invoice.to_address.slice(0, 8)}...`}
                        </div>
                    </div>
                </div>
            </div>

            {/* Toggle Details */}
            <button
                onClick={() => setShowDetails(!showDetails)}
                style={{
                    width: '100%',
                    padding: '10px 16px',
                    background: 'none',
                    border: 'none',
                    borderBottom: showDetails ? '1px solid var(--border-color)' : 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: 13,
                    color: 'var(--text-secondary)',
                }}
            >
                <span>{invoice.line_items.length} line item{invoice.line_items.length !== 1 ? 's' : ''}</span>
                <span>{showDetails ? '▲' : '▼'}</span>
            </button>

            {/* Line Items */}
            {showDetails && (
                <div style={{ padding: '12px 16px' }}>
                    {invoice.line_items.map((item, idx) => (
                        <div
                            key={idx}
                            style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'flex-start',
                                padding: '8px 0',
                                borderBottom: idx < invoice.line_items.length - 1 ? '1px solid var(--border-color)' : 'none',
                                fontSize: 13,
                            }}
                        >
                            <div style={{ flex: 1 }}>
                                <div style={{ fontWeight: 500 }}>{item.description}</div>
                                {item.quantity !== 1 && (
                                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                        {item.quantity} x {item.rate} {invoice.currency}
                                    </div>
                                )}
                            </div>
                            <div style={{ fontWeight: 600, color: '#f59e0b' }}>
                                {item.amount} {invoice.currency}
                            </div>
                        </div>
                    ))}

                    {/* Subtotal & Tax */}
                    <div style={{
                        marginTop: 12,
                        paddingTop: 12,
                        borderTop: '2px solid var(--border-color)',
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                            <span>Subtotal</span>
                            <span>{invoice.subtotal} {invoice.currency}</span>
                        </div>
                        {invoice.tax_rate > 0 && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                                <span>Tax ({invoice.tax_rate}%)</span>
                                <span>{invoice.tax_amount} {invoice.currency}</span>
                            </div>
                        )}
                        <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: 15,
                            fontWeight: 700,
                            marginTop: 8,
                        }}>
                            <span>Total</span>
                            <span style={{ color: '#f59e0b' }}>{invoice.total} {invoice.currency}</span>
                        </div>
                    </div>
                </div>
            )}

            {/* TX Hash if paid */}
            {invoice.tx_hash && (
                <div style={{
                    padding: '8px 16px',
                    background: 'rgba(16, 185, 129, 0.1)',
                    fontSize: 11,
                    color: '#10b981',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                }}>
                    <span>TX:</span>
                    <code style={{ fontFamily: 'monospace' }}>
                        {invoice.tx_hash.slice(0, 16)}...{invoice.tx_hash.slice(-8)}
                    </code>
                </div>
            )}

            {/* Notes */}
            {invoice.notes && (
                <div style={{
                    padding: '12px 16px',
                    background: 'var(--bg-hover)',
                    fontSize: 12,
                    color: 'var(--text-secondary)',
                }}>
                    <strong>Notes:</strong> {invoice.notes}
                </div>
            )}

            {/* Actions */}
            <div style={{
                padding: '12px 16px',
                display: 'flex',
                gap: 8,
            }}>
                {onDownloadPDF && (
                    <button
                        onClick={onDownloadPDF}
                        style={{
                            flex: 1,
                            padding: '10px 16px',
                            background: 'var(--primary)',
                            color: 'white',
                            border: 'none',
                            borderRadius: 'var(--radius-full)',
                            cursor: 'pointer',
                            fontSize: 13,
                            fontWeight: 500,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                        }}
                    >
                        📄 Download PDF
                    </button>
                )}

                {invoice.status === 'sent' && !isOwn && onMarkPaid && (
                    <button
                        onClick={() => onMarkPaid('')}
                        style={{
                            flex: 1,
                            padding: '10px 16px',
                            background: 'linear-gradient(135deg, #f59e0b, #10b981)',
                            color: 'white',
                            border: 'none',
                            borderRadius: 'var(--radius-full)',
                            cursor: 'pointer',
                            fontSize: 13,
                            fontWeight: 500,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                        }}
                    >
                        💰 Pay {invoice.total} {invoice.currency}
                    </button>
                )}
            </div>
        </div>
    );
};

// Mini invoice badge for chat messages
interface InvoiceBadgeProps {
    invoiceNumber: string;
    total: string;
    status: InvoiceStatus;
    onClick?: () => void;
}

export const InvoiceBadge: React.FC<InvoiceBadgeProps> = ({
    invoiceNumber,
    total,
    status,
    onClick
}) => {
    const statusColors: Record<InvoiceStatus, string> = {
        draft: '#6b7280',
        sent: '#3b82f6',
        paid: '#10b981',
        cancelled: '#ef4444'
    };

    const statusIcons: Record<InvoiceStatus, string> = {
        draft: '📝',
        sent: '📤',
        paid: '✅',
        cancelled: '❌'
    };

    return (
        <div
            onClick={onClick}
            style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 14px',
                background: 'var(--bg-card)',
                border: `1px solid ${statusColors[status]}`,
                borderRadius: 'var(--radius-md)',
                cursor: onClick ? 'pointer' : 'default',
            }}
        >
            <span style={{ fontSize: 20 }}>🧾</span>
            <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{invoiceNumber}</div>
                <div style={{ fontSize: 12, color: statusColors[status] }}>
                    {statusIcons[status]} {total} XLM
                </div>
            </div>
        </div>
    );
};

// Invoice generator form
interface InvoiceGeneratorProps {
    onGenerate: (options: { taxRate: number; notes?: string }) => void;
    isGenerating?: boolean;
}

export const InvoiceGeneratorForm: React.FC<InvoiceGeneratorProps> = ({
    onGenerate,
    isGenerating = false
}) => {
    const [taxRate, setTaxRate] = useState(0);
    const [notes, setNotes] = useState('');

    const handleSubmit = () => {
        onGenerate({ taxRate, notes: notes || undefined });
    };

    return (
        <div style={{
            background: 'var(--bg-card)',
            borderRadius: 'var(--radius-lg)',
            padding: 16,
            border: '1px solid var(--border-color)',
        }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                <span style={{ fontSize: 24 }}>🧾</span>
                <span style={{ fontWeight: 600, fontSize: 16 }}>Generate Invoice</span>
            </div>

            <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>
                    Tax Rate (%)
                </label>
                <input
                    type="number"
                    min="0"
                    max="100"
                    value={taxRate}
                    onChange={(e) => setTaxRate(parseFloat(e.target.value) || 0)}
                    placeholder="0"
                    style={{
                        width: '100%',
                        padding: '8px 12px',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-input)',
                        fontSize: 14,
                    }}
                />
            </div>

            <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>
                    Notes (optional)
                </label>
                <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Payment terms, thank you message, etc."
                    rows={2}
                    style={{
                        width: '100%',
                        padding: '8px 12px',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-input)',
                        fontSize: 14,
                        resize: 'vertical',
                    }}
                />
            </div>

            <button
                onClick={handleSubmit}
                disabled={isGenerating}
                style={{
                    width: '100%',
                    padding: '12px 16px',
                    background: isGenerating ? 'var(--bg-hover)' : 'var(--primary)',
                    color: isGenerating ? 'var(--text-muted)' : 'white',
                    border: 'none',
                    borderRadius: 'var(--radius-full)',
                    cursor: isGenerating ? 'not-allowed' : 'pointer',
                    fontSize: 14,
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                }}
            >
                {isGenerating ? (
                    <>Generating...</>
                ) : (
                    <>🧾 Generate Invoice</>
                )}
            </button>
        </div>
    );
};

// Export summary card
interface ExportSummaryProps {
    totalInvoiced: string;
    totalPaid: string;
    totalPending: string;
    invoiceCount: number;
    paidCount: number;
    onExportCSV?: () => void;
    onExportJSON?: () => void;
    onExportPDF?: () => void;
}

export const ExportSummaryCard: React.FC<ExportSummaryProps> = ({
    totalInvoiced,
    totalPaid,
    totalPending,
    invoiceCount,
    paidCount,
    onExportCSV,
    onExportJSON,
    onExportPDF
}) => {
    return (
        <div style={{
            background: 'var(--bg-card)',
            borderRadius: 'var(--radius-lg)',
            border: '1px solid var(--border-color)',
            overflow: 'hidden',
        }}>
            {/* Header */}
            <div style={{
                padding: '16px',
                background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.1) 0%, rgba(16, 185, 129, 0.1) 100%)',
                borderBottom: '1px solid var(--border-color)',
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 24 }}>📊</span>
                    <span style={{ fontWeight: 600, fontSize: 16 }}>Invoice Summary</span>
                </div>
            </div>

            {/* Stats */}
            <div style={{ padding: '16px' }}>
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: 12,
                    marginBottom: 16,
                }}>
                    <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: 20, fontWeight: 700 }}>{totalInvoiced}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Total XLM</div>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: 20, fontWeight: 700, color: '#10b981' }}>{totalPaid}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Paid XLM</div>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: 20, fontWeight: 700, color: '#f59e0b' }}>{totalPending}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Pending XLM</div>
                    </div>
                </div>

                <div style={{
                    display: 'flex',
                    justifyContent: 'center',
                    gap: 24,
                    padding: '12px',
                    background: 'var(--bg-hover)',
                    borderRadius: 'var(--radius-md)',
                    marginBottom: 16,
                }}>
                    <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: 24, fontWeight: 700 }}>{invoiceCount}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Total Invoices</div>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: 24, fontWeight: 700, color: '#10b981' }}>{paidCount}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Paid</div>
                    </div>
                </div>

                {/* Export Buttons */}
                <div style={{ display: 'flex', gap: 8 }}>
                    {onExportCSV && (
                        <button
                            onClick={onExportCSV}
                            style={{
                                flex: 1,
                                padding: '10px 12px',
                                background: 'var(--bg-hover)',
                                border: '1px solid var(--border-color)',
                                borderRadius: 'var(--radius-md)',
                                cursor: 'pointer',
                                fontSize: 12,
                                fontWeight: 500,
                            }}
                        >
                            📄 CSV
                        </button>
                    )}
                    {onExportJSON && (
                        <button
                            onClick={onExportJSON}
                            style={{
                                flex: 1,
                                padding: '10px 12px',
                                background: 'var(--bg-hover)',
                                border: '1px solid var(--border-color)',
                                borderRadius: 'var(--radius-md)',
                                cursor: 'pointer',
                                fontSize: 12,
                                fontWeight: 500,
                            }}
                        >
                            📋 JSON
                        </button>
                    )}
                    {onExportPDF && (
                        <button
                            onClick={onExportPDF}
                            style={{
                                flex: 1,
                                padding: '10px 12px',
                                background: 'var(--primary)',
                                color: 'white',
                                border: 'none',
                                borderRadius: 'var(--radius-md)',
                                cursor: 'pointer',
                                fontSize: 12,
                                fontWeight: 500,
                            }}
                        >
                            📑 PDF
                        </button>
                    )}
                </div>
            </div>

            {/* Tax tip */}
            <div style={{
                padding: '12px 16px',
                background: 'rgba(245, 158, 11, 0.1)',
                fontSize: 12,
                color: '#f59e0b',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
            }}>
                <span>💡</span>
                <span>Keep these records for your crypto tax reporting!</span>
            </div>
        </div>
    );
};

export default InvoiceCard;
