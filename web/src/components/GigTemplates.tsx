import React from 'react';
import { motion } from 'framer-motion';
import { staggerContainer, staggerItem } from '../styles/animations';

export interface GigTemplate {
    id: string;
    name: string;
    category: string;
    amount: string;
    currency: string;
    deliveryDays: number;
    description: string;
    milestones: Array<{
        title: string;
        percentage: number;
    }>;
}

export const GIG_TEMPLATES: GigTemplate[] = [
    {
        id: 'logo-design',
        name: 'Logo Design',
        category: 'DESIGN',
        amount: '50',
        currency: 'XLM',
        deliveryDays: 3,
        description: 'Professional logo design with 3 concepts and 2 revisions',
        milestones: [
            { title: 'Initial Concepts', percentage: 30 },
            { title: 'Revisions', percentage: 40 },
            { title: 'Final Files', percentage: 30 },
        ],
    },
    {
        id: 'landing-page',
        name: 'Landing Page',
        category: 'DEVELOPMENT',
        amount: '200',
        currency: 'XLM',
        deliveryDays: 7,
        description: 'Responsive landing page with modern design and animations',
        milestones: [
            { title: 'Design Mockup', percentage: 25 },
            { title: 'Development', percentage: 50 },
            { title: 'Testing & Deploy', percentage: 25 },
        ],
    },
    {
        id: 'smart-contract-audit',
        name: 'Smart Contract Audit',
        category: 'BLOCKCHAIN',
        amount: '500',
        currency: 'XLM',
        deliveryDays: 14,
        description: 'Comprehensive security audit for Soroban/Stellar smart contracts',
        milestones: [
            { title: 'Initial Review', percentage: 20 },
            { title: 'Deep Analysis', percentage: 40 },
            { title: 'Report & Recommendations', percentage: 40 },
        ],
    },
    {
        id: 'ui-ux-design',
        name: 'UI/UX Design',
        category: 'DESIGN',
        amount: '150',
        currency: 'XLM',
        deliveryDays: 5,
        description: 'Complete UI/UX design for web or mobile application',
        milestones: [
            { title: 'Wireframes', percentage: 30 },
            { title: 'High-Fidelity Design', percentage: 50 },
            { title: 'Design System', percentage: 20 },
        ],
    },
    {
        id: 'api-integration',
        name: 'API Integration',
        category: 'DEVELOPMENT',
        amount: '100',
        currency: 'XLM',
        deliveryDays: 4,
        description: 'Connect and integrate third-party APIs into your application',
        milestones: [
            { title: 'Setup & Config', percentage: 30 },
            { title: 'Integration', percentage: 50 },
            { title: 'Testing', percentage: 20 },
        ],
    },
    {
        id: 'soroban-contract',
        name: 'Soroban Contract',
        category: 'BLOCKCHAIN',
        amount: '300',
        currency: 'XLM',
        deliveryDays: 10,
        description: 'Custom smart contract development for Stellar Soroban',
        milestones: [
            { title: 'Architecture', percentage: 20 },
            { title: 'Development', percentage: 50 },
            { title: 'Testing & Deployment', percentage: 30 },
        ],
    },
];

const categoryColors: Record<string, string> = {
    DESIGN: '#ff00ff',
    DEVELOPMENT: '#00ffff',
    BLOCKCHAIN: '#00FF00',
};

interface GigTemplatesProps {
    onSelect: (template: GigTemplate) => void;
    selectedId?: string;
    compact?: boolean;
}

export const GigTemplates: React.FC<GigTemplatesProps> = ({
    onSelect,
    selectedId,
    compact = false,
}) => {
    if (compact) {
        return (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {GIG_TEMPLATES.map((template) => (
                    <motion.button
                        key={template.id}
                        onClick={() => onSelect(template)}
                        whileHover={{ borderColor: '#00FF00' }}
                        whileTap={{ scale: 0.98 }}
                        style={{
                            padding: '6px 12px',
                            background: selectedId === template.id ? 'rgba(0, 255, 0, 0.1)' : '#000000',
                            border: `1px solid ${selectedId === template.id ? '#00FF00' : '#333333'}`,
                            color: selectedId === template.id ? '#00FF00' : '#ffffff',
                            fontFamily: "'Space Mono', monospace",
                            fontSize: 10,
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            letterSpacing: 1,
                            cursor: 'pointer',
                        }}
                    >
                        {template.name}
                    </motion.button>
                ))}
            </div>
        );
    }

    return (
        <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
            style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
                gap: 12,
            }}
        >
            {GIG_TEMPLATES.map((template) => (
                <GigTemplateCard
                    key={template.id}
                    template={template}
                    isSelected={selectedId === template.id}
                    onSelect={() => onSelect(template)}
                />
            ))}
        </motion.div>
    );
};

interface GigTemplateCardProps {
    template: GigTemplate;
    isSelected: boolean;
    onSelect: () => void;
}

const GigTemplateCard: React.FC<GigTemplateCardProps> = ({
    template,
    isSelected,
    onSelect,
}) => {
    const categoryColor = categoryColors[template.category] || '#00FF00';

    return (
        <motion.button
            variants={staggerItem}
            onClick={onSelect}
            whileHover={{ borderColor: '#00FF00', y: -2 }}
            whileTap={{ scale: 0.98 }}
            style={{
                display: 'flex',
                flexDirection: 'column',
                padding: 0,
                background: isSelected ? 'rgba(0, 255, 0, 0.05)' : '#000000',
                border: `2px solid ${isSelected ? '#00FF00' : '#333333'}`,
                cursor: 'pointer',
                textAlign: 'left',
                fontFamily: "'IBM Plex Mono', monospace",
                transition: 'all 0.15s ease',
            }}
        >
            {/* Header */}
            <div
                style={{
                    padding: '12px 16px',
                    borderBottom: `1px solid ${isSelected ? '#00FF00' : '#333333'}`,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                }}
            >
                <div>
                    <div
                        style={{
                            fontFamily: "'Space Mono', monospace",
                            fontSize: 12,
                            fontWeight: 700,
                            color: isSelected ? '#00FF00' : '#ffffff',
                            textTransform: 'uppercase',
                            letterSpacing: 1,
                            marginBottom: 4,
                        }}
                    >
                        {template.name}
                    </div>
                    <div
                        style={{
                            fontSize: 9,
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            letterSpacing: 1,
                            color: categoryColor,
                            padding: '2px 6px',
                            border: `1px solid ${categoryColor}`,
                            display: 'inline-block',
                        }}
                    >
                        {template.category}
                    </div>
                </div>
                <div
                    style={{
                        fontFamily: "'Space Mono', monospace",
                        fontSize: 16,
                        fontWeight: 700,
                        color: '#00FF00',
                    }}
                >
                    {template.amount}
                </div>
            </div>

            {/* Body */}
            <div style={{ padding: '12px 16px', flex: 1 }}>
                <div
                    style={{
                        fontSize: 10,
                        color: '#888888',
                        marginBottom: 12,
                        lineHeight: 1.4,
                    }}
                >
                    {template.description}
                </div>

                {/* Milestones Preview */}
                <div
                    style={{
                        display: 'flex',
                        gap: 4,
                        marginBottom: 12,
                    }}
                >
                    {template.milestones.map((m, i) => (
                        <div
                            key={i}
                            style={{
                                flex: m.percentage,
                                height: 4,
                                background: isSelected ? '#00FF00' : '#333333',
                                opacity: isSelected ? 0.3 + (i * 0.2) : 0.5,
                            }}
                        />
                    ))}
                </div>

                {/* Footer Stats */}
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 10,
                        color: '#666666',
                        textTransform: 'uppercase',
                        letterSpacing: 1,
                    }}
                >
                    <span>{template.milestones.length} MILESTONES</span>
                    <span>{template.deliveryDays} DAYS</span>
                </div>
            </div>

            {/* Selection Indicator */}
            {isSelected && (
                <div
                    style={{
                        padding: '8px 16px',
                        background: '#00FF00',
                        color: '#000000',
                        fontFamily: "'Space Mono', monospace",
                        fontSize: 10,
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: 2,
                        textAlign: 'center',
                    }}
                >
                    [X] SELECTED
                </div>
            )}
        </motion.button>
    );
};

// Quick template selector for inline use
interface QuickTemplateSelectorProps {
    onSelect: (template: GigTemplate) => void;
}

export const QuickTemplateSelector: React.FC<QuickTemplateSelectorProps> = ({ onSelect }) => {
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
                    fontFamily: "'Space Mono', monospace",
                    fontSize: 10,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: 2,
                    color: '#00FF00',
                    marginBottom: 12,
                    paddingBottom: 8,
                    borderBottom: '1px solid #333333',
                }}
            >
                QUICK TEMPLATES
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {GIG_TEMPLATES.slice(0, 3).map((template) => (
                    <motion.button
                        key={template.id}
                        onClick={() => onSelect(template)}
                        whileHover={{ borderColor: '#00FF00', background: 'rgba(0, 255, 0, 0.1)' }}
                        whileTap={{ scale: 0.98 }}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            padding: '8px 12px',
                            background: '#000000',
                            border: '1px solid #333333',
                            cursor: 'pointer',
                            fontFamily: "'IBM Plex Mono', monospace",
                        }}
                    >
                        <span
                            style={{
                                fontFamily: "'Space Mono', monospace",
                                fontSize: 11,
                                fontWeight: 700,
                                color: '#ffffff',
                                textTransform: 'uppercase',
                            }}
                        >
                            {template.name}
                        </span>
                        <span
                            style={{
                                fontFamily: "'Space Mono', monospace",
                                fontSize: 11,
                                fontWeight: 700,
                                color: '#00FF00',
                            }}
                        >
                            {template.amount} {template.currency}
                        </span>
                    </motion.button>
                ))}
            </div>
        </div>
    );
};

export default GigTemplates;
