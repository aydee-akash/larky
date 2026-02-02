import { useState, useEffect, useRef } from 'react'
import './App.css'
import { isConnected, requestAccess, signTransaction } from "@stellar/freighter-api";
import { TransactionBuilder, Networks, Operation, Horizon } from "@stellar/stellar-sdk";
import { Client, type Signer, IdentifierKind } from "@xmtp/browser-sdk";
import { Wallet } from "ethers";
import { MilestoneProgress, type Milestone, type MilestoneStatus } from './components/MilestoneProgress';
import { ReputationBadge, ReputationCard, type UserReputation } from './components/ReputationBadge';
import {
  FileUploadButton,
  FilePreview,
  FilePendingPreview,
  parseFileMessage,
  createFileMessage,
  type AttachedFile
} from './components/FileAttachment';
import { TimeTracker, type TimeSession } from './components/TimeTracker';
import {
  InvoiceBadge,
  parseInvoiceMessage,
  parseInvoiceExport,
  type InvoiceStatus
} from './components/InvoiceGenerator';
import {
  CurrencySelector,
  CurrencyBadge,
  BalanceDisplay
} from './components/CurrencySelector';
import { DisputePanel, type Dispute, type VoteChoice } from './components/DisputePanel';
import { JurorPoolCard, type JurorStats } from './components/JurorPoolCard';
import { GigTemplates, QuickTemplateSelector, GIG_TEMPLATES, type GigTemplate } from './components/GigTemplates';
import {
  NotificationProvider,
  NotificationBell,
  NotificationCenter,
  useNotifications,
  createNotification,
} from './components/NotificationSystem';
import {
  AnalyticsDashboard,
  generateSampleAnalytics,
  type AnalyticsData,
} from './components/AnalyticsDashboard';
import {
  SUPPORTED_CURRENCIES,
  DEFAULT_CURRENCY,
  getAsset,
  getAllBalances,
  checkTrustline
} from './config/currencies';

// Config
const server = new Horizon.Server("https://horizon-testnet.stellar.org");
const AGENT_ADDRESS = "0xf913c4dde49ac8CA1713e531D976f915DBc5AbEe"; // XMTP address
const AGENT_STELLAR_ADDRESS = "GDWGG4SFRAEDSPMWBZF3CE66GT5CIPFXPTWRO3Q5HHWTHXROMSXQYD5J"; // Stellar escrow address
const AGENT_INBOX_ID = "ed0eeb26bcc61b440f06f1a49b256ea1399a5bdc66019021f7245c089171675a";

// Types
interface Message {
  id: string;
  sender: 'me' | 'agent' | 'system';
  content: string;
  type?: 'text' | 'payment' | 'frame' | 'file' | 'invoice';
  timestamp: Date;
  frame?: PaymentFrame;
}

interface PaymentFrame {
  id: string;
  title: string;
  description: string;
  amount: string;
  currency: string;
  recipient: string;
  status: 'pending' | 'paid' | 'cancelled';
}

interface Contact {
  id: string;
  name: string;
  address: string;
  type: 'bot' | 'user' | 'group';
  lastMessage?: string;
  lastSeen?: Date;
  unread?: number;
  online?: boolean;
  members?: GroupMember[];
  escrow?: Escrow;
}

interface GroupMember {
  id: string;
  name: string;
  address: string;
  role: 'admin' | 'member';
  avatar?: string;
}

interface Escrow {
  id: string;
  amount: string;
  currency: string;
  status: 'locked' | 'released' | 'disputed';
  createdAt: Date;
  releasedAt?: Date;
  // Milestone support
  type?: 'simple' | 'milestone';
  gigId?: string;
  milestones?: Milestone[];
  currentMilestoneIndex?: number;
}

// Main App wrapper with NotificationProvider
function App() {
  return (
    <NotificationProvider>
      <AppContent />
    </NotificationProvider>
  );
}

// Helper functions for localStorage persistence
const loadFromStorage = <T,>(key: string, defaultValue: T): T => {
  try {
    const stored = localStorage.getItem(key);
    if (stored) {
      const parsed = JSON.parse(stored);
      // Restore Date objects for messages
      if (key === 'larky_messages' && Array.isArray(parsed)) {
        return parsed.map((m: any) => ({
          ...m,
          timestamp: new Date(m.timestamp)
        })) as T;
      }
      return parsed;
    }
  } catch (e) {
    console.error(`Failed to load ${key} from localStorage:`, e);
  }
  return defaultValue;
};

const saveToStorage = (key: string, value: any) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error(`Failed to save ${key} to localStorage:`, e);
  }
};

// Default contacts
const defaultContacts: Contact[] = [
  {
    id: 'agent-1',
    name: 'Larky Agent',
    address: AGENT_ADDRESS,
    type: 'bot',
    lastMessage: 'Ready to help with your projects!',
    online: true,
    unread: 0
  }
];

// Inner component that can use notifications
function AppContent() {
  const { addNotification } = useNotifications();

  // Connection State
  const [xmtpClient, setXmtpClient] = useState<Client | null>(null);
  const [chatConnected, setChatConnected] = useState(false);
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [xlmBalance, setXlmBalance] = useState<string>("0");
  const [balances, setBalances] = useState<Record<string, string>>({});
  const [myInboxId, setMyInboxId] = useState<string>("");
  const [userName, setUserName] = useState<string>(() => loadFromStorage('larky_username', 'You'));

  // UI State - with localStorage persistence
  const [activeContact, setActiveContact] = useState<Contact | null>(null);
  const [inputValue, setInputValue] = useState('');
  const [messages, setMessages] = useState<Message[]>(() => loadFromStorage('larky_messages', []));
  const [contacts, setContacts] = useState<Contact[]>(() => loadFromStorage('larky_contacts', defaultContacts));
  const [searchQuery, setSearchQuery] = useState('');
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);
  const [showEscrowModal, setShowEscrowModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showNotificationCenter, setShowNotificationCenter] = useState(false);
  
  // Payment Modal State
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentRecipient, setPaymentRecipient] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [paymentCurrency, setPaymentCurrency] = useState(DEFAULT_CURRENCY);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  // New Contact State
  const [newContactAddress, setNewContactAddress] = useState('');
  const [newContactName, setNewContactName] = useState('');

  // New Group State
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupMembers, setNewGroupMembers] = useState<string[]>([]);
  const [newGroupEscrow, setNewGroupEscrow] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState<GigTemplate | null>(null);

  // Milestone State
  const [milestoneInputs, setMilestoneInputs] = useState<Array<{title: string; percentage: string}>>([
    { title: 'Design', percentage: '30' },
    { title: 'Development', percentage: '50' },
    { title: 'Delivery', percentage: '20' }
  ]);

  // Reputation State
  const [userReputation, setUserReputation] = useState<UserReputation>({
    address: '',
    gigs_completed: 0,
    milestones_completed: 0,
    total_earned: '0',
    disputes_won: 0,
    disputes_lost: 0,
    rating_sum: 0,
    rating_count: 0,
    stars: 0
  });

  // File Attachment State
  const [pendingFile, setPendingFile] = useState<AttachedFile | null>(null);

  // Time Tracking State
  const [activeTimer, setActiveTimer] = useState<TimeSession | null>(null);
  const [defaultHourlyRate] = useState('50');

  // Dispute & Juror State
  const [activeDispute, setActiveDispute] = useState<Dispute | null>(null);
  const [jurorStats, setJurorStats] = useState<JurorStats | null>(null);
  const [pendingJurorVotes, setPendingJurorVotes] = useState(0);

  // Analytics State
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData>(() => generateSampleAnalytics());
  const [showAnalytics, setShowAnalytics] = useState(false);

  // Ref to track seen message IDs (persists across re-renders)
  const seenMessageIdsRef = useRef<Set<string>>(new Set());

  // Populate seenMessageIdsRef with existing messages from localStorage on mount
  useEffect(() => {
    messages.forEach(msg => {
      seenMessageIdsRef.current.add(msg.id);
      // Use content-only hash for deduplication (ignores sender format differences)
      const contentOnlyHash = `content:${msg.content.substring(0, 150)}`;
      seenMessageIdsRef.current.add(contentOnlyHash);
      // For FRAME messages, also add the frame ID if available
      if (msg.frame?.id) {
        seenMessageIdsRef.current.add(`frame:${msg.frame.id}`);
      }
    });
  }, []); // Only run once on mount

  // Persist messages to localStorage
  useEffect(() => {
    if (messages.length > 0) {
      saveToStorage('larky_messages', messages);
    }
  }, [messages]);

  // Persist contacts to localStorage
  useEffect(() => {
    saveToStorage('larky_contacts', contacts);
  }, [contacts]);

  // Persist username to localStorage
  useEffect(() => {
    saveToStorage('larky_username', userName);
  }, [userName]);

  // Restore activeContact from contacts on load
  useEffect(() => {
    const agentContact = contacts.find(c => c.id === 'agent-1');
    if (agentContact && !activeContact) {
      setActiveContact(agentContact);
    }
  }, []);

  // Check existing wallet connection
  useEffect(() => {
    checkWalletConnection();
  }, []);

  // Update reputation when wallet address changes
  useEffect(() => {
    if (walletAddress) {
      setUserReputation(prev => ({ ...prev, address: walletAddress }));
    }
  }, [walletAddress]);

  // Setup message streaming when XMTP connects
  useEffect(() => {
    if (!xmtpClient) return;

    const streamMessages = async () => {
      try {
        const stream = xmtpClient.conversations.streamAllMessages();
        for await (const msg of await stream) {
          if (msg.senderInboxId === xmtpClient.inboxId) continue;

          const content = typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content);

          // Deduplicate messages using ref (persists across re-renders)
          // Use message ID, content-only hash, and frame ID for thorough deduplication
          const msgId = msg.id || `${Date.now()}-${Math.random()}`;
          const contentOnlyHash = `content:${content.substring(0, 150)}`;

          // Check for duplicates before processing
          if (seenMessageIdsRef.current.has(msgId) || seenMessageIdsRef.current.has(contentOnlyHash)) continue;

          // For FRAME messages, also check gigId to prevent duplicate proposals
          const isFrame = content.includes("[FRAME:");
          if (isFrame) {
            const parts = content.split("|");
            const gigId = parts[3]?.trim();
            if (gigId && seenMessageIdsRef.current.has(`frame:${gigId}`)) continue;
            if (gigId) seenMessageIdsRef.current.add(`frame:${gigId}`);
          }

          seenMessageIdsRef.current.add(msgId);
          seenMessageIdsRef.current.add(contentOnlyHash);
          const isFile = content.includes("[FILE:");
          const isInvoice = content.includes("[INVOICE:") || content.includes("[INVOICE_EXPORT:");

          let msgType: 'text' | 'frame' | 'file' | 'invoice' = 'text';
          if (isFrame) msgType = 'frame';
          else if (isFile) msgType = 'file';
          else if (isInvoice) msgType = 'invoice';

          let newMsg: Message = {
            id: msg.id || Date.now().toString(),
            sender: 'agent',
            content: content,
            type: msgType,
            timestamp: new Date()
          };

          // Parse frame data if present
          if (isFrame) {
            const parts = content.split("|");
            if (parts.length >= 3) {
              // Extract amount and currency from parts[2] (e.g., "100 XLM")
              const amountPart = parts[2]?.replace(']', '').trim() || '50 XLM';
              const amountMatch = amountPart.match(/(\d+(?:\.\d+)?)\s*(\w+)/);
              const amount = amountMatch?.[1] || '50';
              const currency = amountMatch?.[2] || 'XLM';

              // Extract gigId from parts[3]
              const gigId = parts[3]?.trim() || `gig-${Date.now()}`;

              // Parse milestones from parts[4] if available
              let milestones: Milestone[] = [];
              if (parts[4]) {
                try {
                  const milestonesJson = parts[4].replace(']', '').trim();
                  const parsedMilestones = JSON.parse(milestonesJson);
                  const totalAmount = parseFloat(amount);
                  milestones = parsedMilestones.map((m: any, idx: number) => ({
                    id: `${gigId}-m${idx}`,
                    title: m.title,
                    amount: ((m.percentage / 100) * totalAmount).toFixed(4),
                    percentage: m.percentage,
                    status: idx === 0 ? 'in_progress' as MilestoneStatus : 'locked' as MilestoneStatus
                  }));
                } catch (e) {
                  console.error("Failed to parse milestones:", e);
                }
              }

              newMsg.frame = {
                id: gigId,
                title: parts[1]?.trim() || 'Gig Proposal',
                description: 'AI-generated proposal',
                amount: amount,
                currency: currency,
                recipient: AGENT_STELLAR_ADDRESS, // Use agent's Stellar address for escrow
                status: 'pending'
              };

              // Update contact's escrow with milestones
              if (milestones.length > 0) {
                setContacts(prev => prev.map(c =>
                  c.id === 'agent-1' ? {
                    ...c,
                    escrow: {
                      amount: amount,
                      currency: currency,
                      type: 'milestone',
                      gigId: gigId,
                      milestones: milestones,
                      currentMilestoneIndex: 0
                    }
                  } : c
                ));
              }
            }
          }

          // Add message only if not already in state (prevents localStorage duplicates)
          setMessages(prev => {
            if (prev.some(m => m.id === newMsg.id)) return prev;
            return [...prev, newMsg];
          });

          // Send notification for new message
          if (isFrame) {
            addNotification(createNotification.paymentReceived(
              newMsg.frame?.amount || '0',
              newMsg.frame?.currency || 'XLM',
              'Larky Agent'
            ));
          } else {
            addNotification(createNotification.message(
              'Larky Agent',
              content,
              'agent-1'
            ));
          }

          // Update contact's last message
          setContacts(prev => prev.map(c =>
            c.id === 'agent-1' ? { ...c, lastMessage: content.substring(0, 40) + '...' } : c
          ));
        }
      } catch (e) {
        console.error("Stream error:", e);
      }
    };

    streamMessages();
  }, [xmtpClient, walletAddress]);

  const checkWalletConnection = async () => {
    try {
      if (await isConnected()) {
        const result = await requestAccess();
        let addr = '';
        if (result && typeof result === 'object' && 'address' in result) {
          addr = result.address;
        } else if (typeof result === 'string') {
          addr = result;
        }
        if (addr) setWalletAddress(addr);
      }
    } catch (e) { console.error(e); }
  };

  const connectXMTP = async () => {
    console.log("🔗 Connecting to XMTP...");
    try {
      // Show loading feedback
      setMessages(prev => [...prev, {
        id: `system-connecting-${Date.now()}`,
        sender: 'system',
        content: '⏳ Connecting to XMTP V3 Network...',
        type: 'text',
        timestamp: new Date()
      }]);
      
      const wallet = Wallet.createRandom();
      console.log("📱 Created wallet:", wallet.address);
      
      const signer: Signer = {
        type: "EOA",
        getIdentifier: () => ({
          identifier: wallet.address,
          identifierKind: IdentifierKind.Ethereum,
        }),
        signMessage: async (message: string): Promise<Uint8Array> => {
          const signature = await wallet.signMessage(message);
          return Uint8Array.from(Buffer.from(signature.slice(2), "hex"));
        },
      };
      
      console.log("🔐 Creating XMTP client...");
      const client = await Client.create(signer, { env: "dev" });
      console.log("✅ XMTP connected! Inbox ID:", client.inboxId);
      
      setXmtpClient(client);
      setChatConnected(true);
      setMyInboxId(client.inboxId?.toString() || "");
      
      // Success message
      setMessages(prev => [...prev, {
        id: 'system-1',
        sender: 'system',
        content: `🔐 Connected to XMTP V3 Network!\n   Inbox ID: ${client.inboxId?.toString().slice(0, 20)}...\n   Your messages are end-to-end encrypted.`,
        type: 'text',
        timestamp: new Date()
      }]);
      
    } catch (e: any) {
      console.error("❌ XMTP Connection Failed:", e);
      setMessages(prev => [...prev, {
        id: `error-xmtp-${Date.now()}`,
        sender: 'system',
        content: `❌ XMTP connection failed: ${e.message}`,
        type: 'text',
        timestamp: new Date()
      }]);
      alert("XMTP Connection failed: " + e.message);
    }
  };

  // Helper function to send XMTP messages using V3 API
  const sendXmtpMessage = async (recipientAddress: string, message: string): Promise<boolean> => {
    if (!xmtpClient) {
      console.error("XMTP client not connected");
      return false;
    }
    try {
      // XMTP V3: Use createDmWithIdentifier for Ethereum addresses
      const identifier = {
        identifier: recipientAddress,
        identifierKind: IdentifierKind.Ethereum
      };
      const conv = await xmtpClient.conversations.createDmWithIdentifier(identifier);
      // Use sendText for plain text messages (not send which expects EncodedContent)
      await (conv as any).sendText(message);
      console.log("✅ XMTP message sent to:", recipientAddress);
      return true;
    } catch (e) {
      console.error("❌ XMTP send failed:", e);
      return false;
    }
  };

  const connectWallet = async () => {
    console.log("💎 Connecting to Stellar Wallet...");
    try {
      const connected = await isConnected();
      console.log("Freighter isConnected:", connected);
      
      if (connected) {
        console.log("Requesting access...");
        const result = await requestAccess();
        console.log("Access result:", result);
        
        let addr = '';
        if (result && typeof result === 'object' && 'address' in result) {
          addr = result.address;
        } else if (typeof result === 'string') {
          addr = result;
        }
        
        if (addr) {
          console.log("Got wallet address:", addr);
          setWalletAddress(addr);
          
          // Fetch all balances from Stellar testnet
          try {
            const allBalances = await getAllBalances(server, addr);
            setBalances(allBalances);
            setXlmBalance(allBalances.XLM || "0");
            console.log("✅ Balances:", allBalances);

            // Format balance display
            const balanceLines = Object.entries(allBalances)
              .filter(([, amt]) => parseFloat(amt) > 0)
              .map(([code, amt]) => `   ${SUPPORTED_CURRENCIES[code]?.icon || '?'} ${amt} ${code}`)
              .join('\n');

            setMessages(prev => [...prev, {
              id: `system-wallet-${Date.now()}`,
              sender: 'system',
              content: `💎 Stellar wallet connected!\n   Address: ${addr.slice(0, 8)}...${addr.slice(-4)}\n${balanceLines || '   Balance: 0 XLM'}\n   (Testnet)`,
              type: 'text',
              timestamp: new Date()
            }]);
          } catch (balanceErr) {
            console.log("Account not found on testnet - may need funding");
            setXlmBalance("0");
            setBalances({ XLM: "0", USDC: "0" });
            setMessages(prev => [...prev, {
              id: `system-wallet-${Date.now()}`,
              sender: 'system',
              content: `💎 Wallet connected: ${addr.slice(0, 8)}...${addr.slice(-4)}\n⚠️ Account not found on testnet. Fund at: friendbot.stellar.org`,
              type: 'text',
              timestamp: new Date()
            }]);
          }
        } else {
          console.error("No address returned from Freighter");
          alert("Failed to get wallet address. Please try again.");
        }
      } else {
        console.log("Freighter not connected");
        alert("Please install Freighter Wallet extension!\n\nDownload at: https://freighter.app");
      }
    } catch (e: any) {
      console.error("❌ Wallet connection error:", e);
      alert("Wallet connection failed: " + e.message);
    }
  };

  const handleSend = async () => {
    // Need either text or file to send
    if (!inputValue.trim() && !pendingFile) return;

    // Check XMTP connection first
    if (!xmtpClient) {
      setMessages(prev => [...prev, {
        id: `error-${Date.now()}`,
        sender: 'system',
        content: '⚠️ Please connect to XMTP first (click the chat card in sidebar)',
        type: 'text',
        timestamp: new Date()
      }]);
      return;
    }

    let messageContent = inputValue;
    let messageType: 'text' | 'file' = 'text';

    // If we have a file, create file message
    if (pendingFile) {
      const fileMessage = createFileMessage(pendingFile);
      messageContent = inputValue.trim()
        ? `${inputValue}\n\n${fileMessage}`
        : fileMessage;
      messageType = 'file';
    }

    const msg: Message = {
      id: Date.now().toString(),
      sender: 'me',
      content: messageContent,
      type: messageType,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, msg]);
    setInputValue('');
    setPendingFile(null);

    if (activeContact) {
      try {
        console.log("📤 Sending message to:", activeContact.address);

        // XMTP V3: Use createDmWithIdentifier for Ethereum addresses
        const identifier = {
          identifier: activeContact.address,
          identifierKind: IdentifierKind.Ethereum
        };
        const conv = await xmtpClient.conversations.createDmWithIdentifier(identifier);
        console.log("📬 Conversation created:", conv.id);

        // Use sendText for plain text messages
        await (conv as any).sendText(messageContent);
        console.log("✅ Message sent!");
      } catch (e: any) {
        console.error("❌ Send failed:", e);
        setMessages(prev => [...prev, {
          id: `error-${Date.now()}`,
          sender: 'system',
          content: `⚠️ Failed to send: ${e.message || 'Unknown error'}`,
          type: 'text',
          timestamp: new Date()
        }]);
      }
    }
  };

  const handlePayment = async (frame?: PaymentFrame) => {
    if (!walletAddress) {
      alert("Please connect your wallet first!");
      return;
    }

    const amount = frame?.amount || paymentAmount;
    const recipient = frame?.recipient || paymentRecipient;
    const currency = frame?.currency || paymentCurrency;

    if (!amount || !recipient) {
      alert("Please enter amount and recipient");
      return;
    }

    // Check trustline for non-native assets
    if (currency !== 'XLM') {
      const hasTrustline = await checkTrustline(server, recipient, currency);
      if (!hasTrustline) {
        alert(`Recipient doesn't have a trustline for ${currency}. They need to add one first.`);
        return;
      }
    }

    setIsProcessingPayment(true);

    try {
      const account = await server.loadAccount(walletAddress);
      const asset = getAsset(currency);

      const tx = new TransactionBuilder(account, {
        fee: "100",
        networkPassphrase: Networks.TESTNET
      })
        .addOperation(Operation.payment({
          destination: recipient,
          asset: asset,
          amount: amount
        }))
        .setTimeout(30)
        .build();

      const signedResult = await signTransaction(tx.toXDR(), { networkPassphrase: Networks.TESTNET });

      if (signedResult.signedTxXdr) {
        const txToSubmit = TransactionBuilder.fromXDR(signedResult.signedTxXdr, Networks.TESTNET);
        const result = await server.submitTransaction(txToSubmit);

        const hash = result.hash;
        const currencyIcon = SUPPORTED_CURRENCIES[currency]?.icon || '💰';

        // Add success message
        setMessages(prev => [...prev, {
          id: `payment-${Date.now()}`,
          sender: 'me',
          content: `Payment sent: ${currencyIcon} ${amount} ${currency} -> ${recipient.slice(0, 8)}...\nTx: ${hash.slice(0, 12)}...`,
          type: 'payment',
          timestamp: new Date()
        }]);

        // Send notification
        addNotification(createNotification.paymentSent(amount, currency, recipient.slice(0, 8) + '...'));

        // Send proof to agent with currency
        if (xmtpClient && activeContact) {
          await sendXmtpMessage(activeContact.address, `PAID:${hash}:${amount}:${currency}`);
        }

        // Refresh balances
        const newBalances = await getAllBalances(server, walletAddress);
        setBalances(newBalances);
        setXlmBalance(newBalances.XLM || "0");

        setShowPaymentModal(false);
        setPaymentAmount('');
        setPaymentRecipient('');
        setPaymentNote('');
        setPaymentCurrency(DEFAULT_CURRENCY);
      }
    } catch (e: any) {
      console.error("Payment failed:", e);
      setMessages(prev => [...prev, {
        id: `error-${Date.now()}`,
        sender: 'system',
        content: `❌ Payment failed: ${e.message || 'Unknown error'}`,
        type: 'text',
        timestamp: new Date()
      }]);
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const addNewContact = () => {
    if (!newContactAddress || !newContactName) return;
    
    const newContact: Contact = {
      id: `user-${Date.now()}`,
      name: newContactName,
      address: newContactAddress,
      type: 'user',
      online: false
    };
    
    setContacts(prev => [...prev, newContact]);
    setActiveContact(newContact);
    setShowNewChatModal(false);
    setNewContactAddress('');
    setNewContactName('');
  };

  const logout = () => {
    // Clear all state to allow logging in as a different identity
    setXmtpClient(null);
    setChatConnected(false);
    setWalletAddress(null);
    setXlmBalance("0");
    setMyInboxId("");
    setActiveContact(null);
    setMessages([]);
    setContacts(defaultContacts);

    // Clear deduplication tracking
    seenMessageIdsRef.current.clear();

    // Clear localStorage
    localStorage.removeItem('larky_messages');
    localStorage.removeItem('larky_contacts');

    // Show logout message
    alert("Logged out! Chat history cleared. You can now connect with a different wallet/identity.");
  };

  const filteredContacts = contacts.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.address.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="app-container">
      {/* ===== SIDEBAR ===== */}
      <div className="sidebar">
        <div className="sidebar-header">
          <div className="sidebar-logo">
            <div className="sidebar-logo-icon">🐦</div>
            <span className="sidebar-logo-text">Larky</span>
            <span className="sidebar-logo-badge">BETA</span>
          </div>
          
          {/* Logout button - only show when connected */}
          {(chatConnected || walletAddress) && (
            <button
              onClick={logout}
              style={{
                background: 'transparent',
                border: '1px solid #ff0000',
                color: '#ff0000',
                padding: '4px 8px',
                marginTop: 8,
                marginBottom: 12,
                fontSize: 10,
                fontFamily: "'Space Mono', monospace",
                fontWeight: 700,
                textTransform: 'uppercase' as const,
                letterSpacing: 1,
                cursor: 'pointer',
              }}
              title="Logout to switch identity"
            >
              [X] EXIT
            </button>
          )}
          
          <div className="connection-cards">
            <div 
              className={`connection-card ${chatConnected ? 'connected' : ''}`}
              onClick={!chatConnected ? connectXMTP : undefined}
            >
              <div className="connection-icon xmtp">💬</div>
              <div className="connection-info">
                <div className="connection-label">XMTP Chat</div>
                <div className="connection-status">
                  <span className={`dot ${chatConnected ? 'active' : ''}`}></span>
                  {chatConnected ? `Connected • ${myInboxId.slice(0, 8)}...` : 'Click to connect'}
                </div>
              </div>
            </div>
            
            <div
              className={`connection-card ${walletAddress ? 'connected' : ''}`}
              onClick={!walletAddress ? connectWallet : undefined}
            >
              <div className="connection-icon stellar">💎</div>
              <div className="connection-info">
                <div className="connection-label">
                  Stellar Wallet
                  {walletAddress && <span style={{marginLeft: 8, color: '#10b981', fontSize: 12}}>{xlmBalance} XLM</span>}
                </div>
                <div className="connection-status">
                  <span className={`dot ${walletAddress ? 'active' : ''}`}></span>
                  {walletAddress ? `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}` : 'Click to connect'}
                </div>
              </div>
              {walletAddress && (
                <div style={{ marginLeft: 'auto' }}>
                  <ReputationBadge
                    reputation={userReputation}
                    size="small"
                    onClick={() => setShowProfileModal(true)}
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="sidebar-search">
          <div className="search-input-wrapper">
            <span className="search-icon">🔍</span>
            <input
              type="text"
              className="search-input"
              placeholder="Search chats..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="chat-list">
          <div className="chat-list-header">
            <span>Conversations</span>
            <span>{contacts.length}</span>
          </div>
          
          {filteredContacts.map(contact => (
            <div
              key={contact.id}
              className={`chat-item ${activeContact?.id === contact.id ? 'active' : ''}`}
              onClick={() => setActiveContact(contact)}
            >
              <div className={`chat-avatar ${contact.type}`}>
                {contact.type === 'bot' ? '🤖' : contact.type === 'group' ? '👥' : contact.name.charAt(0)}
                {contact.online && <span className="chat-avatar-status"></span>}
              </div>
              <div className="chat-content">
                <div className="chat-name">
                  {contact.name}
                  {contact.type === 'bot' && <span className="badge">AI</span>}
                </div>
                <div className="chat-preview">{contact.lastMessage || 'No messages yet'}</div>
              </div>
              <div className="chat-meta">
                {contact.lastSeen && <div className="chat-time">{formatTime(contact.lastSeen)}</div>}
                {contact.unread && contact.unread > 0 && (
                  <span className="chat-unread">{contact.unread}</span>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="new-chat-section">
          <button className="new-chat-btn" onClick={() => setShowCreateGroupModal(true)} style={{marginBottom: 8, background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)'}}>
            <span>👥</span> Create Group
          </button>
          <button className="new-chat-btn" onClick={() => setShowNewChatModal(true)}>
            <span>➕</span> New Conversation
          </button>
        </div>
      </div>

      {/* ===== MAIN CHAT AREA ===== */}
      <div className="chat-main">
        {activeContact ? (
          <>
            <div className="chat-header">
              <div className="chat-header-avatar">
                {activeContact.type === 'bot' ? '🤖' : activeContact.name.charAt(0)}
              </div>
              <div className="chat-header-info">
                <div className="chat-header-name">
                  {activeContact.name}
                  {activeContact.type === 'bot' && <span className="verified">✓</span>}
                </div>
                <div className="chat-header-status">
                  <span className={`dot ${activeContact.online ? 'active' : ''}`} style={{width: 6, height: 6, borderRadius: '50%', background: activeContact.online ? '#10b981' : '#718096'}}></span>
                  {activeContact.online ? 'Online • AI-Powered' : 'Offline'}
                </div>
              </div>
              <div className="chat-header-actions">
                <button className="header-action-btn" onClick={() => setShowPaymentModal(true)}>[$]</button>
                <NotificationBell onClick={() => setShowNotificationCenter(true)} />
                <button className="header-action-btn" onClick={() => setShowProfileModal(true)}>[U]</button>
              </div>
            </div>

            <div className="messages-container">
              {messages.length === 0 ? (
                <div style={{textAlign: 'center', color: 'var(--text-muted)', marginTop: '20%'}}>
                  <div style={{fontSize: 48, marginBottom: 16}}>💬</div>
                  <div style={{fontSize: 18, marginBottom: 8}}>Start a conversation</div>
                  <div style={{fontSize: 14}}>Send a message to begin chatting with {activeContact.name}</div>
                </div>
              ) : (
                messages.map(msg => (
                  <div key={msg.id} className={`message-group ${msg.sender === 'me' ? 'sent' : ''}`}>
                    {msg.sender !== 'me' && (
                      <div className="message-avatar">
                        {msg.sender === 'system' ? '🔔' : '🤖'}
                      </div>
                    )}
                    <div className="message-content">
                      {msg.type === 'frame' && msg.frame ? (
                        <div className="payment-frame">
                          <div className="payment-frame-header">
                            <div className="payment-frame-icon">📋</div>
                            <div>
                              <div className="payment-frame-title">{msg.frame.title}</div>
                              <div className="payment-frame-subtitle">Gig Proposal</div>
                            </div>
                          </div>
                          <div className="payment-frame-body">
                            <div className="payment-frame-amount">{msg.frame.amount}</div>
                            <div className="payment-frame-currency">XLM (Stellar Lumens)</div>
                            <div className="payment-frame-details">
                              <div className="payment-detail-row">
                                <span className="payment-detail-label">Network</span>
                                <span className="payment-detail-value">Stellar Testnet</span>
                              </div>
                              <div className="payment-detail-row">
                                <span className="payment-detail-label">Status</span>
                                <span className="payment-detail-value" style={{color: msg.frame.status === 'paid' ? '#10b981' : '#f59e0b'}}>
                                  {msg.frame.status === 'paid' ? '✓ Paid' : '⏳ Pending'}
                                </span>
                              </div>
                            </div>
                            <button 
                              className="payment-frame-btn"
                              onClick={() => handlePayment(msg.frame)}
                              disabled={msg.frame.status === 'paid' || !walletAddress}
                            >
                              {msg.frame.status === 'paid' ? '✓ Payment Complete' : `Pay ${msg.frame.amount} XLM`}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          {/* Check for file or invoice message */}
                          {(() => {
                            // Check for file message
                            const fileData = parseFileMessage(msg.content);
                            if (fileData) {
                              const textPart = msg.content.split('[FILE:')[0].trim();
                              return (
                                <>
                                  {textPart && <div className="message-bubble" style={{marginBottom: 8}}>{textPart}</div>}
                                  <FilePreview file={fileData} isOwn={msg.sender === 'me'} />
                                </>
                              );
                            }

                            // Check for invoice message
                            const invoiceData = parseInvoiceMessage(msg.content);
                            if (invoiceData) {
                              const textPart = msg.content.split('[INVOICE:')[0].trim();
                              return (
                                <>
                                  {textPart && <div className="message-bubble" style={{marginBottom: 8}}>{textPart}</div>}
                                  <InvoiceBadge
                                    invoiceNumber={invoiceData.number}
                                    total={invoiceData.total}
                                    status={invoiceData.status as InvoiceStatus}
                                  />
                                </>
                              );
                            }

                            // Check for invoice export message
                            const exportData = parseInvoiceExport(msg.content);
                            if (exportData) {
                              const textPart = msg.content.split('[INVOICE_EXPORT:')[0].trim();
                              return (
                                <>
                                  {textPart && <div className="message-bubble" style={{marginBottom: 8}}>{textPart}</div>}
                                  <div style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 10,
                                    padding: '10px 14px',
                                    background: 'var(--bg-card)',
                                    border: '1px solid var(--primary)',
                                    borderRadius: 'var(--radius-md)',
                                  }}>
                                    <span style={{ fontSize: 20 }}>📊</span>
                                    <div>
                                      <div style={{ fontWeight: 600, fontSize: 13 }}>Export Ready</div>
                                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                                        {exportData.count} invoices | {exportData.total} XLM
                                      </div>
                                    </div>
                                  </div>
                                </>
                              );
                            }

                            return <div className="message-bubble">{msg.content}</div>;
                          })()}
                          <div className="message-time">{formatTime(msg.timestamp)}</div>
                        </>
                      )}
                    </div>
                    {msg.sender === 'me' && (
                      <div className="message-avatar" style={{background: 'linear-gradient(135deg, #6366f1, #818cf8)'}}>
                        {walletAddress ? walletAddress.charAt(0).toUpperCase() : '👤'}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="chat-input-area">
              {/* Pending File Preview */}
              {pendingFile && (
                <div style={{ padding: '8px 16px', borderBottom: '1px solid var(--border-color)' }}>
                  <FilePendingPreview
                    file={pendingFile}
                    onRemove={() => setPendingFile(null)}
                  />
                </div>
              )}
              <div className="chat-input-wrapper">
                <div className="chat-input-actions">
                  <FileUploadButton
                    onFileSelect={(file) => setPendingFile(file)}
                    disabled={!!pendingFile}
                  />
                  <button className="input-action-btn payment" onClick={() => setShowPaymentModal(true)}>💰</button>
                </div>
                <input
                  type="text"
                  className="chat-input"
                  placeholder={pendingFile ? `Send "${pendingFile.name}"...` : "Type a message..."}
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                />
                <button
                  className="send-btn"
                  onClick={handleSend}
                  disabled={!inputValue.trim() && !pendingFile}
                >
                  ➤
                </button>
              </div>
            </div>
          </>
        ) : (
          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', flexDirection: 'column', color: 'var(--text-muted)'}}>
            <div style={{fontSize: 64, marginBottom: 24}}>🐦</div>
            <div style={{fontSize: 24, fontWeight: 600, marginBottom: 8, color: 'var(--text-primary)'}}>Welcome to Larky</div>
            <div style={{fontSize: 15, marginBottom: 24}}>Select a conversation or start a new one</div>
            <button className="btn btn-primary" onClick={() => setActiveContact(contacts[0])}>
              Chat with Larky Agent
            </button>
          </div>
        )}
      </div>

      {/* ===== RIGHT PANEL ===== */}
      {activeContact && (
        <div className="right-panel">
          <div className="panel-header">
            <div className="panel-avatar" onClick={() => setShowProfileModal(true)} style={{cursor: 'pointer'}}>
              {activeContact.type === 'bot' ? '🤖' : activeContact.type === 'group' ? '👥' : activeContact.name.charAt(0)}
            </div>
            <div className="panel-name">{activeContact.name}</div>
            <div className="panel-role">
              {activeContact.type === 'bot' ? 'AI Agent • Gig Negotiator' :
               activeContact.type === 'group' ? `Group • ${activeContact.members?.length || 0} members` :
               'Contact'}
            </div>
          </div>

          {/* Analytics Dashboard Toggle */}
          <div className="panel-section">
            <div
              className="panel-section-title"
              onClick={() => setShowAnalytics(!showAnalytics)}
              style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
            >
              <span>📊 Analytics Dashboard</span>
              <span style={{
                fontFamily: "'Space Mono', monospace",
                fontSize: 12,
                color: 'var(--neon)'
              }}>
                {showAnalytics ? '[-]' : '[+]'}
              </span>
            </div>
            {showAnalytics ? (
              <AnalyticsDashboard data={analyticsData} />
            ) : (
              <AnalyticsDashboard data={analyticsData} compact />
            )}
          </div>

          {/* Time Tracking Section */}
          {activeContact.type === 'bot' && (
            <div className="panel-section">
              <div className="panel-section-title">⏱️ Time Tracking</div>
              <TimeTracker
                session={activeTimer || undefined}
                hourlyRate={defaultHourlyRate}
                onStart={(rate) => {
                  // Send start timer command
                  if (xmtpClient && activeContact) {
                    sendXmtpMessage(activeContact.address, `start timer at ${rate} XLM/hour`);
                    // Optimistic update
                    setActiveTimer({
                      id: `temp-${Date.now()}`,
                      gigId: '',
                      hourlyRate: rate,
                      startedAt: new Date(),
                      totalSeconds: 0,
                      status: 'running',
                      amountEarned: '0',
                    });
                  }
                }}
                onPause={() => {
                  if (xmtpClient && activeContact) {
                    sendXmtpMessage(activeContact.address, 'pause timer');
                    if (activeTimer) {
                      setActiveTimer({ ...activeTimer, status: 'paused' });
                    }
                  }
                }}
                onResume={() => {
                  if (xmtpClient && activeContact) {
                    sendXmtpMessage(activeContact.address, 'resume timer');
                    if (activeTimer) {
                      setActiveTimer({ ...activeTimer, status: 'running' });
                    }
                  }
                }}
                onStop={() => {
                  if (xmtpClient && activeContact) {
                    sendXmtpMessage(activeContact.address, 'stop timer');
                    if (activeTimer) {
                      setActiveTimer({ ...activeTimer, status: 'stopped' });
                    }
                  }
                }}
                isEmployer={false}
              />
              <div style={{
                marginTop: 12,
                padding: 10,
                background: 'var(--bg-hover)',
                borderRadius: 'var(--radius-md)',
                fontSize: 12,
                color: 'var(--text-muted)',
              }}>
                <strong>Hourly Gig Tips:</strong>
                <ul style={{ margin: '8px 0 0 16px', padding: 0 }}>
                  <li>Start timer before beginning work</li>
                  <li>Pause during breaks</li>
                  <li>Stop when done - auto-calculates XLM</li>
                </ul>
              </div>
            </div>
          )}

          {/* Active Dispute Section */}
          {activeDispute && (
            <div className="panel-section">
              <div className="panel-section-title">⚖️ Active Dispute</div>
              <DisputePanel
                dispute={activeDispute}
                userAddress={myInboxId || walletAddress || ''}
                isJuror={activeDispute.jurors.some(j => j.address === (myInboxId || walletAddress))}
                onSubmitEvidence={(evidence) => {
                  if (xmtpClient && activeContact) {
                    sendXmtpMessage(activeContact.address, `my evidence is ${evidence}`);
                  }
                }}
                onVote={(vote: VoteChoice) => {
                  if (xmtpClient && activeContact) {
                    sendXmtpMessage(activeContact.address, `I vote for ${vote}`);
                  }
                }}
              />
            </div>
          )}

          {/* Juror Pool Section */}
          {activeContact.type === 'bot' && (
            <div className="panel-section">
              <div className="panel-section-title">⚖️ Juror Pool</div>
              <JurorPoolCard
                jurorStats={jurorStats || undefined}
                userReputation={{
                  gigsCompleted: userReputation.gigs_completed,
                  stars: userReputation.stars,
                  disputesWon: userReputation.disputes_won,
                  disputesLost: userReputation.disputes_lost,
                }}
                pendingVotes={pendingJurorVotes}
                onJoinPool={(stakeAmount, currency) => {
                  if (xmtpClient && activeContact) {
                    sendXmtpMessage(activeContact.address, `become a juror with ${stakeAmount} ${currency}`);
                    // Optimistic update
                    setJurorStats({
                      id: `jp-${Date.now()}`,
                      address: myInboxId || walletAddress || '',
                      stellarAddress: walletAddress || '',
                      stakeAmount: String(stakeAmount),
                      currency,
                      status: 'active',
                      casesJudged: 0,
                      correctVotes: 0,
                      incorrectVotes: 0,
                      totalRewards: '0',
                      totalSlashed: '0',
                      stakedAt: new Date().toISOString(),
                      lastActive: new Date().toISOString(),
                    });
                  }
                }}
                onLeavePool={() => {
                  if (xmtpClient && activeContact) {
                    sendXmtpMessage(activeContact.address, 'leave jury pool');
                    setJurorStats(null);
                  }
                }}
              />
            </div>
          )}

          {/* Group Escrow Section */}
          {activeContact.type === 'group' && activeContact.escrow && (
            <div className="panel-section">
              <div className="panel-section-title">🔒 Group Escrow</div>
              {activeContact.escrow.type === 'milestone' && activeContact.escrow.milestones ? (
                <MilestoneProgress
                  escrow={{
                    id: activeContact.escrow.id,
                    gigId: activeContact.escrow.gigId || '',
                    totalAmount: activeContact.escrow.amount,
                    currency: activeContact.escrow.currency,
                    milestones: activeContact.escrow.milestones,
                    currentMilestoneIndex: activeContact.escrow.currentMilestoneIndex || 0,
                  }}
                  isEmployer={true}
                  onApprove={(milestoneId) => {
                    // Send approval message to agent
                    if (xmtpClient && activeContact) {
                      const milestone = activeContact.escrow?.milestones?.find(m => m.id === milestoneId);
                      sendXmtpMessage(AGENT_ADDRESS, `MILESTONE_APPROVE:${milestoneId}`);
                      // Send notification
                      if (milestone) {
                        addNotification(createNotification.milestoneApproved(
                          milestone.title,
                          milestone.amount,
                          activeContact.escrow?.currency || 'XLM'
                        ));
                      }
                      // Update local state
                      setContacts(prev => prev.map(c => {
                        if (c.id === activeContact.id && c.escrow?.milestones) {
                          const updatedMilestones = c.escrow.milestones.map(m =>
                            m.id === milestoneId ? {...m, status: 'released' as MilestoneStatus} : m
                          );
                          const nextIdx = updatedMilestones.findIndex(m => m.status === 'locked');
                          if (nextIdx >= 0) {
                            updatedMilestones[nextIdx] = {...updatedMilestones[nextIdx], status: 'in_progress'};
                          }
                          return {...c, escrow: {...c.escrow, milestones: updatedMilestones}};
                        }
                        return c;
                      }));
                    }
                  }}
                  onDispute={(milestoneId) => {
                    if (xmtpClient && activeContact) {
                      const milestone = activeContact.escrow?.milestones?.find(m => m.id === milestoneId);
                      sendXmtpMessage(AGENT_ADDRESS, `MILESTONE_DISPUTE:${milestoneId}`);
                      // Send notification
                      if (milestone) {
                        addNotification(createNotification.disputeOpened(
                          `Dispute opened for milestone: ${milestone.title}`
                        ));
                      }
                      setContacts(prev => prev.map(c => {
                        if (c.id === activeContact.id && c.escrow?.milestones) {
                          return {...c, escrow: {...c.escrow, milestones: c.escrow.milestones.map(m =>
                            m.id === milestoneId ? {...m, status: 'disputed' as MilestoneStatus} : m
                          )}};
                        }
                        return c;
                      }));
                    }
                  }}
                />
              ) : (
                <>
                  <div style={{
                    background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.1) 0%, rgba(16, 185, 129, 0.1) 100%)',
                    border: '1px solid rgba(245, 158, 11, 0.3)',
                    borderRadius: 'var(--radius-md)',
                    padding: 16,
                    textAlign: 'center',
                    marginBottom: 12
                  }}>
                    <div style={{fontSize: 28, fontWeight: 700, color: '#f59e0b'}}>{activeContact.escrow.amount} XLM</div>
                    <div style={{fontSize: 12, color: 'var(--text-muted)', marginTop: 4}}>
                      {activeContact.escrow.status === 'locked' ? '🔒 Locked' :
                       activeContact.escrow.status === 'released' ? '✅ Released' : '⚠️ Disputed'}
                    </div>
                  </div>
                  <button
                    className="btn btn-primary"
                    style={{width: '100%'}}
                    onClick={() => setShowEscrowModal(true)}
                  >
                    Manage Escrow
                  </button>
                </>
              )}
            </div>
          )}

          {/* Group Members Section */}
          {activeContact.type === 'group' && activeContact.members && (
            <div className="panel-section">
              <div className="panel-section-title">👥 Members</div>
              <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
                {activeContact.members.map(member => (
                  <div key={member.id} style={{
                    display: 'flex', alignItems: 'center', gap: 12,
                    padding: 10, background: 'var(--bg-card)', borderRadius: 'var(--radius-md)'
                  }}>
                    <div style={{
                      width: 36, height: 36, borderRadius: '50%',
                      background: member.role === 'admin' ? 'linear-gradient(135deg, var(--primary), var(--secondary))' : 'var(--bg-hover)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14
                    }}>
                      {member.name.charAt(0)}
                    </div>
                    <div style={{flex: 1}}>
                      <div style={{fontSize: 14, fontWeight: 500}}>{member.name}</div>
                      <div style={{fontSize: 11, color: 'var(--text-muted)'}}>{member.role}</div>
                    </div>
                    {member.role !== 'admin' && (
                      <button style={{
                        padding: '4px 10px', fontSize: 12, 
                        background: 'var(--secondary)', color: 'white',
                        border: 'none', borderRadius: 'var(--radius-full)', cursor: 'pointer'
                      }}>
                        Pay
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Stats Section */}
          <div className="panel-section">
            <div className="panel-section-title">Statistics</div>
            <div className="panel-stats">
              <div className="stat-card">
                <div className="stat-value">{messages.filter(m => m.sender === 'me').length}</div>
                <div className="stat-label">Messages Sent</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{messages.filter(m => m.type === 'payment').length}</div>
                <div className="stat-label">Payments</div>
              </div>
            </div>
          </div>

          <div className="panel-section">
            <div className="panel-section-title">Quick Actions</div>
            <div className="panel-actions">
              <button className="panel-action-btn" onClick={() => setShowPaymentModal(true)}>
                <span className="icon">💰</span> Send Payment
              </button>
              {activeContact.type === 'group' && (
                <button className="panel-action-btn" onClick={() => setShowEscrowModal(true)}>
                  <span className="icon">🔒</span> Create Escrow
                </button>
              )}
              <button className="panel-action-btn">
                <span className="icon">📋</span> View History
              </button>
              <button className="panel-action-btn">
                <span className="icon">⭐</span> Rate
              </button>
            </div>
          </div>

          <div className="panel-section">
            <div className="panel-section-title">Info</div>
            <div style={{fontSize: 12, color: 'var(--text-muted)', wordBreak: 'break-all'}}>
              <div style={{marginBottom: 8}}>
                <strong>ID:</strong><br/>
                {activeContact.address.slice(0, 20)}...
              </div>
              {activeContact.type === 'bot' && (
                <div>
                  <strong>Inbox ID:</strong><br/>
                  {AGENT_INBOX_ID.slice(0, 20)}...
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===== NEW CHAT MODAL ===== */}
      {showNewChatModal && (
        <div className="modal-overlay" onClick={() => setShowNewChatModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">New Conversation</h3>
              <button className="modal-close" onClick={() => setShowNewChatModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Contact Name</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Enter name..."
                  value={newContactName}
                  onChange={(e) => setNewContactName(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Ethereum Address or Inbox ID</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="0x... or inbox ID"
                  value={newContactAddress}
                  onChange={(e) => setNewContactAddress(e.target.value)}
                />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowNewChatModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={addNewContact}>Start Chat</button>
            </div>
          </div>
        </div>
      )}

      {/* ===== PAYMENT MODAL ===== */}
      {showPaymentModal && (
        <div className="modal-overlay" onClick={() => setShowPaymentModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Send Payment</h3>
              <button className="modal-close" onClick={() => setShowPaymentModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              {!walletAddress ? (
                <div style={{textAlign: 'center', padding: '20px 0'}}>
                  <div style={{fontSize: 48, marginBottom: 16}}>💎</div>
                  <div style={{marginBottom: 16}}>Connect your Stellar wallet to send payments</div>
                  <button className="btn btn-primary" onClick={connectWallet}>Connect Wallet</button>
                </div>
              ) : (
                <>
                  {/* Currency Selector */}
                  <div className="form-group">
                    <label className="form-label">Currency</label>
                    <CurrencySelector
                      selected={paymentCurrency}
                      onChange={setPaymentCurrency}
                      balances={balances}
                      showBalances={true}
                      compact={false}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Recipient Address</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="G..."
                      value={paymentRecipient}
                      onChange={(e) => setPaymentRecipient(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Amount ({paymentCurrency})</label>
                    <input
                      type="number"
                      className="form-input"
                      placeholder="0.00"
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(e.target.value)}
                    />
                    {balances[paymentCurrency] && (
                      <div style={{fontSize: 12, color: 'var(--text-muted)', marginTop: 4}}>
                        Available: {balances[paymentCurrency]} {paymentCurrency}
                      </div>
                    )}
                  </div>
                  <div className="form-group">
                    <label className="form-label">Note (optional)</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="What's this for?"
                      value={paymentNote}
                      onChange={(e) => setPaymentNote(e.target.value)}
                    />
                  </div>
                  <div style={{background: 'var(--bg-card)', padding: 12, borderRadius: 8, marginTop: 16}}>
                    <div style={{display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 8}}>
                      <span style={{color: 'var(--text-muted)'}}>Network</span>
                      <span>Stellar Testnet</span>
                    </div>
                    <div style={{display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 8}}>
                      <span style={{color: 'var(--text-muted)'}}>Currency</span>
                      <CurrencyBadge amount={paymentAmount || '0'} currency={paymentCurrency} size="small" />
                    </div>
                    <div style={{display: 'flex', justifyContent: 'space-between', fontSize: 13}}>
                      <span style={{color: 'var(--text-muted)'}}>Fee</span>
                      <span>0.00001 XLM</span>
                    </div>
                  </div>
                </>
              )}
            </div>
            {walletAddress && (
              <div className="modal-footer">
                <button className="btn btn-secondary" onClick={() => setShowPaymentModal(false)}>Cancel</button>
                <button
                  className="btn btn-success"
                  onClick={() => handlePayment()}
                  disabled={isProcessingPayment || !paymentAmount || !paymentRecipient}
                >
                  {isProcessingPayment ? 'Processing...' : `Send ${paymentAmount || '0'} ${paymentCurrency}`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===== CREATE GROUP MODAL ===== */}
      {showCreateGroupModal && (
        <div className="modal-overlay" onClick={() => setShowCreateGroupModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{maxWidth: 720}}>
            <div className="modal-header">
              <h3 className="modal-title">[G] CREATE GIG GROUP</h3>
              <button className="modal-close" onClick={() => setShowCreateGroupModal(false)}>X</button>
            </div>
            <div className="modal-body">
              {/* Gig Templates Section */}
              <div className="form-group">
                <label className="form-label" style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                  <span>GIG TEMPLATES</span>
                  {selectedTemplate && (
                    <button
                      onClick={() => {
                        setSelectedTemplate(null);
                        setNewGroupEscrow('');
                        setMilestoneInputs([
                          { title: 'Design', percentage: '30' },
                          { title: 'Development', percentage: '50' },
                          { title: 'Delivery', percentage: '20' }
                        ]);
                      }}
                      style={{
                        background: 'transparent',
                        border: '1px solid #666666',
                        color: '#666666',
                        padding: '2px 8px',
                        fontFamily: "'Space Mono', monospace",
                        fontSize: 9,
                        cursor: 'pointer',
                        textTransform: 'uppercase',
                      }}
                    >
                      CLEAR
                    </button>
                  )}
                </label>
                <GigTemplates
                  selectedId={selectedTemplate?.id}
                  onSelect={(template) => {
                    setSelectedTemplate(template);
                    setNewGroupName(template.name);
                    setNewGroupEscrow(template.amount);
                    setMilestoneInputs(
                      template.milestones.map(m => ({
                        title: m.title,
                        percentage: m.percentage.toString()
                      }))
                    );
                  }}
                />
              </div>

              <div style={{
                height: 1,
                background: 'var(--border-color)',
                margin: '20px 0',
              }} />

              <div className="form-group">
                <label className="form-label">Group Name</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g., Website Project Team"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Total Escrow Amount (XLM)</label>
                <input
                  type="number"
                  className="form-input"
                  placeholder="100"
                  value={newGroupEscrow}
                  onChange={(e) => setNewGroupEscrow(e.target.value)}
                />
                {selectedTemplate && (
                  <div style={{
                    fontSize: 10,
                    color: '#00FF00',
                    marginTop: 4,
                    fontFamily: "'Space Mono', monospace",
                  }}>
                    Template: {selectedTemplate.name} • {selectedTemplate.deliveryDays} days delivery
                  </div>
                )}
              </div>

              {/* Milestone Configuration */}
              {newGroupEscrow && parseFloat(newGroupEscrow) > 0 && (
                <div className="form-group">
                  <label className="form-label">Milestone Split</label>
                  <div style={{background: 'var(--bg-card)', padding: 12, borderRadius: 'var(--radius-md)', marginBottom: 8}}>
                    {milestoneInputs.map((m, i) => (
                      <div key={i} style={{display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8}}>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Milestone title"
                          value={m.title}
                          onChange={(e) => {
                            const updated = [...milestoneInputs];
                            updated[i] = {...updated[i], title: e.target.value};
                            setMilestoneInputs(updated);
                          }}
                          style={{flex: 1}}
                        />
                        <input
                          type="number"
                          className="form-input"
                          placeholder="%"
                          value={m.percentage}
                          onChange={(e) => {
                            const updated = [...milestoneInputs];
                            updated[i] = {...updated[i], percentage: e.target.value};
                            setMilestoneInputs(updated);
                          }}
                          style={{width: 70}}
                        />
                        <span style={{color: 'var(--text-muted)', fontSize: 12}}>%</span>
                        {milestoneInputs.length > 2 && (
                          <button
                            onClick={() => setMilestoneInputs(prev => prev.filter((_, idx) => idx !== i))}
                            style={{
                              background: 'rgba(239, 68, 68, 0.2)',
                              border: 'none',
                              borderRadius: 'var(--radius-full)',
                              color: '#ef4444',
                              padding: '4px 8px',
                              cursor: 'pointer',
                              fontSize: 12
                            }}
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    ))}
                    <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12}}>
                      <button
                        onClick={() => setMilestoneInputs(prev => [...prev, {title: '', percentage: ''}])}
                        style={{
                          background: 'var(--bg-hover)',
                          border: '1px dashed var(--border-color)',
                          borderRadius: 'var(--radius-md)',
                          color: 'var(--text-muted)',
                          padding: '6px 12px',
                          cursor: 'pointer',
                          fontSize: 12
                        }}
                      >
                        + Add Milestone
                      </button>
                      <div style={{
                        fontSize: 12,
                        color: milestoneInputs.reduce((sum, m) => sum + (parseInt(m.percentage) || 0), 0) === 100
                          ? '#10b981' : '#ef4444'
                      }}>
                        Total: {milestoneInputs.reduce((sum, m) => sum + (parseInt(m.percentage) || 0), 0)}%
                        {milestoneInputs.reduce((sum, m) => sum + (parseInt(m.percentage) || 0), 0) !== 100 && ' (must be 100%)'}
                      </div>
                    </div>
                  </div>
                  <div style={{fontSize: 12, color: 'var(--text-muted)'}}>
                    Split your escrow into milestones. Funds are released as each milestone is approved.
                  </div>
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Add Members (XMTP addresses)</label>
                {newGroupMembers.length > 0 && (
                  <div style={{display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12}}>
                    {newGroupMembers.map((addr, i) => (
                      <div 
                        key={i}
                        onClick={() => setNewGroupMembers(prev => prev.filter((_, idx) => idx !== i))}
                        style={{
                          padding: '8px 14px',
                          background: 'var(--primary)',
                          border: '1px solid var(--primary)',
                          borderRadius: 'var(--radius-full)',
                          cursor: 'pointer',
                          fontSize: 13
                        }}
                      >
                        ✓ {addr.slice(0, 8)}...{addr.slice(-4)} ✕
                      </div>
                    ))}
                  </div>
                )}
                <div style={{display: 'flex', gap: 8}}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Enter member address (0x...)"
                    id="member-address-input"
                    style={{flex: 1}}
                  />
                  <button 
                    className="btn btn-secondary"
                    onClick={() => {
                      const input = document.getElementById('member-address-input') as HTMLInputElement;
                      if (input.value && input.value.length > 10) {
                        setNewGroupMembers(prev => [...prev, input.value]);
                        input.value = '';
                      }
                    }}
                  >
                    Add
                  </button>
                </div>
                <div style={{fontSize: 12, color: 'var(--text-muted)', marginTop: 6}}>
                  Add Ethereum addresses or XMTP inbox IDs of group members
                </div>
              </div>

              <div style={{background: 'var(--bg-card)', padding: 16, borderRadius: 'var(--radius-md)', marginTop: 16}}>
                <div style={{fontWeight: 600, marginBottom: 8}}>Group Features</div>
                <div style={{fontSize: 13, color: 'var(--text-muted)'}}>
                  <div style={{marginBottom: 4}}>✓ End-to-end encrypted group messaging</div>
                  <div style={{marginBottom: 4}}>✓ Shared escrow for project funds</div>
                  <div style={{marginBottom: 4}}>✓ Split payments between members</div>
                  <div>✓ AI agent assistance in group</div>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => {
                setShowCreateGroupModal(false);
                setSelectedTemplate(null);
                setNewGroupName('');
                setNewGroupEscrow('');
                setNewGroupMembers([]);
                setMilestoneInputs([
                  { title: 'Design', percentage: '30' },
                  { title: 'Development', percentage: '50' },
                  { title: 'Delivery', percentage: '20' }
                ]);
              }}>CANCEL</button>
              <button
                className="btn btn-primary"
                onClick={async () => {
                  // Create real XMTP group if connected
                  if (xmtpClient && newGroupMembers.length > 0) {
                    try {
                      const group = await (xmtpClient.conversations as any).createGroup(newGroupMembers);
                      const groupId = group.id || `group-${Date.now()}`;
                      
                      const newGroup: Contact = {
                        id: groupId,
                        name: newGroupName || 'New Group',
                        address: groupId,
                        type: 'group',
                        online: true,
                        members: [
                          { id: 'me', name: userName, address: myInboxId || '', role: 'admin' as const },
                          ...newGroupMembers.map((addr, i) => ({
                            id: `member-${i}`,
                            name: `${addr.slice(0, 6)}...${addr.slice(-4)}`,
                            address: addr,
                            role: 'member' as const
                          }))
                        ],
                        escrow: newGroupEscrow ? {
                          id: `escrow-${Date.now()}`,
                          amount: newGroupEscrow,
                          currency: 'XLM',
                          status: 'locked' as const,
                          createdAt: new Date(),
                          type: 'milestone' as const,
                          gigId: `gig-${Date.now()}`,
                          currentMilestoneIndex: 0,
                          milestones: milestoneInputs
                            .filter(m => m.title && m.percentage)
                            .map((m, idx) => ({
                              id: `ms-${Date.now()}-${idx}`,
                              idx,
                              title: m.title,
                              amount: ((parseFloat(newGroupEscrow) * parseInt(m.percentage)) / 100).toFixed(2),
                              percentage: parseInt(m.percentage),
                              status: idx === 0 ? 'in_progress' as MilestoneStatus : 'locked' as MilestoneStatus
                            }))
                        } : undefined
                      };
                      
                      setContacts(prev => [...prev, newGroup]);
                      setActiveContact(newGroup);
                      
                      // Send initial message
                      await group.sendText(`Group "${newGroupName}" created!`);
                      
                      setMessages(prev => [...prev, {
                        id: `system-group-${Date.now()}`,
                        sender: 'system',
                        content: `Group "${newGroup.name}" created with ${newGroupMembers.length} members${newGroupEscrow ? ` and ${newGroupEscrow} XLM escrow` : ''}`,
                        type: 'text',
                        timestamp: new Date()
                      }]);

                      // Send notifications
                      addNotification(createNotification.system(
                        'Group Created',
                        `"${newGroup.name}" with ${newGroupMembers.length} members`
                      ));
                      if (newGroupEscrow) {
                        addNotification(createNotification.escrowCreated(newGroupEscrow, 'XLM'));
                      }
                    } catch (e: any) {
                      console.error("Group creation failed:", e);
                      alert("Group creation failed: " + e.message);
                    }
                  } else if (newGroupMembers.length === 0) {
                    alert("Please add at least one member address");
                    return;
                  } else {
                    alert("Please connect to XMTP first");
                    return;
                  }
                  
                  setShowCreateGroupModal(false);
                  setNewGroupName('');
                  setNewGroupMembers([]);
                  setNewGroupEscrow('');
                  setSelectedTemplate(null);
                  setMilestoneInputs([
                    { title: 'Design', percentage: '30' },
                    { title: 'Development', percentage: '50' },
                    { title: 'Delivery', percentage: '20' }
                  ]);
                }}
                disabled={!newGroupName}
              >
                CREATE GIG
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== ESCROW MODAL ===== */}
      {showEscrowModal && activeContact?.escrow && (
        <div className="modal-overlay" onClick={() => setShowEscrowModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">🔒 Escrow Management</h3>
              <button className="modal-close" onClick={() => setShowEscrowModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div style={{textAlign: 'center', marginBottom: 24}}>
                <div style={{
                  fontSize: 48,
                  fontWeight: 700,
                  background: 'linear-gradient(135deg, var(--secondary) 0%, #fbbf24 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  backgroundClip: 'text'
                }}>
                  {activeContact.escrow.amount} XLM
                </div>
                <div style={{color: 'var(--text-muted)', fontSize: 14}}>
                  {activeContact.escrow.status === 'locked' ? '🔒 Locked in Escrow' : 
                   activeContact.escrow.status === 'released' ? '✅ Released' : '⚠️ Disputed'}
                </div>
              </div>

              <div style={{background: 'var(--bg-card)', padding: 16, borderRadius: 'var(--radius-md)', marginBottom: 16}}>
                <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: 8}}>
                  <span style={{color: 'var(--text-muted)'}}>Created</span>
                  <span>{activeContact.escrow.createdAt.toLocaleDateString()}</span>
                </div>
                <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: 8}}>
                  <span style={{color: 'var(--text-muted)'}}>Group</span>
                  <span>{activeContact.name}</span>
                </div>
                <div style={{display: 'flex', justifyContent: 'space-between'}}>
                  <span style={{color: 'var(--text-muted)'}}>Members</span>
                  <span>{activeContact.members?.length || 0}</span>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Release To</label>
                <select className="form-input" style={{cursor: 'pointer'}}>
                  <option value="">Select recipient...</option>
                  {activeContact.members?.map(m => (
                    <option key={m.id} value={m.id}>{m.name} ({m.role})</option>
                  ))}
                  <option value="split">Split Equally</option>
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-danger" onClick={() => {
                setContacts(prev => prev.map(c => 
                  c.id === activeContact.id && c.escrow 
                    ? {...c, escrow: {...c.escrow, status: 'disputed'}} 
                    : c
                ));
                setShowEscrowModal(false);
              }}>
                Dispute
              </button>
              <button className="btn btn-success" onClick={() => {
                setContacts(prev => prev.map(c => 
                  c.id === activeContact.id && c.escrow 
                    ? {...c, escrow: {...c.escrow, status: 'released', releasedAt: new Date()}} 
                    : c
                ));
                setMessages(prev => [...prev, {
                  id: `escrow-release-${Date.now()}`,
                  sender: 'system',
                  content: `✅ Escrow of ${activeContact.escrow?.amount} XLM has been released!`,
                  type: 'payment',
                  timestamp: new Date()
                }]);
                setShowEscrowModal(false);
              }}>
                Release Funds
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== PROFILE MODAL ===== */}
      {showProfileModal && (
        <div className="modal-overlay" onClick={() => setShowProfileModal(false)}>
          <div className="modal profile-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">[P] YOUR PROFILE</h3>
              <button className="modal-close" onClick={() => setShowProfileModal(false)}>X</button>
            </div>
            <div className="modal-body">
              <div className="profile-layout">
                {/* Left Column - Avatar & Quick Stats */}
                <div className="profile-avatar-section">
                  <div className="profile-avatar">
                    {userName.charAt(0).toUpperCase()}
                  </div>
                  <div className="profile-tier-badge">
                    [{userReputation.gigs_completed >= 50 ? 'L' :
                      userReputation.gigs_completed >= 20 ? 'E' :
                      userReputation.gigs_completed >= 10 ? 'T' :
                      userReputation.gigs_completed >= 3 ? 'R' : 'N'}] {
                      userReputation.gigs_completed >= 50 ? 'LEGEND' :
                      userReputation.gigs_completed >= 20 ? 'EXPERT' :
                      userReputation.gigs_completed >= 10 ? 'TRUSTED' :
                      userReputation.gigs_completed >= 3 ? 'RISING' : 'NEWCOMER'
                    }
                  </div>
                  <div className="profile-quick-stats">
                    <div className="profile-quick-stat">
                      <span>GIGS</span>
                      <span className="profile-quick-stat-value">{userReputation.gigs_completed}</span>
                    </div>
                    <div className="profile-quick-stat">
                      <span>EARNED</span>
                      <span className="profile-quick-stat-value">{parseFloat(userReputation.total_earned).toFixed(2)}</span>
                    </div>
                    <div className="profile-quick-stat">
                      <span>WIN RATE</span>
                      <span className="profile-quick-stat-value">
                        {userReputation.disputes_won + userReputation.disputes_lost > 0
                          ? Math.round((userReputation.disputes_won / (userReputation.disputes_won + userReputation.disputes_lost)) * 100) + '%'
                          : 'N/A'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Middle Column - Account Info */}
                <div className="profile-info-section">
                  <div className="profile-section-header">ACCOUNT DETAILS</div>

                  <div className="profile-info-box">
                    <div className="profile-info-label">Display Name</div>
                    <input
                      type="text"
                      className="form-input"
                      value={userName}
                      onChange={(e) => setUserName(e.target.value)}
                      style={{marginBottom: 0}}
                    />
                  </div>

                  {myInboxId && (
                    <div className="profile-info-box">
                      <div className="profile-info-label">XMTP Inbox ID</div>
                      <div className="profile-info-value truncated">
                        {myInboxId.slice(0, 20)}...{myInboxId.slice(-16)}
                      </div>
                    </div>
                  )}

                  {walletAddress && (
                    <div className="profile-info-box">
                      <div className="profile-info-label">Stellar Wallet</div>
                      <div className="profile-info-value truncated">
                        {walletAddress.slice(0, 12)}...{walletAddress.slice(-12)}
                      </div>
                    </div>
                  )}

                  <div className="profile-info-box">
                    <div className="profile-info-label">Milestones Completed</div>
                    <div className="profile-info-value" style={{color: 'var(--neon)', fontFamily: 'var(--font-display)', fontSize: 18}}>
                      {userReputation.milestones_completed}
                    </div>
                  </div>
                </div>

                {/* Right Column - Reputation Stats */}
                <div className="profile-reputation-section">
                  <div className="profile-section-header">ON-CHAIN REPUTATION</div>

                  <div className="profile-star-rating">
                    <div className="profile-stars" style={{color: userReputation.rating_count > 0 ? 'var(--neon)' : 'var(--text-muted)'}}>
                      [{'*'.repeat(Math.round(userReputation.stars)) + '-'.repeat(5 - Math.round(userReputation.stars))}]
                    </div>
                    <div className="profile-rating-text">
                      {userReputation.rating_count > 0
                        ? `${userReputation.stars.toFixed(1)}/5 FROM ${userReputation.rating_count} REVIEWS`
                        : 'NO RATINGS YET'}
                    </div>
                  </div>

                  <div className="profile-stats-grid">
                    <div className="profile-stat-box">
                      <div className="profile-stat-value">{userReputation.disputes_won}</div>
                      <div className="profile-stat-label">Disputes Won</div>
                    </div>
                    <div className="profile-stat-box">
                      <div className="profile-stat-value" style={{color: userReputation.disputes_lost > 0 ? '#ff0000' : 'var(--neon)'}}>
                        {userReputation.disputes_lost}
                      </div>
                      <div className="profile-stat-label">Disputes Lost</div>
                    </div>
                  </div>

                  <div className="profile-progress-section">
                    <div className="profile-progress-header">
                      <span className="profile-progress-title">NEXT TIER PROGRESS</span>
                      <span className="profile-progress-value">
                        {userReputation.gigs_completed >= 50 ? 'MAX' :
                          userReputation.gigs_completed >= 20 ? `${userReputation.gigs_completed}/50` :
                          userReputation.gigs_completed >= 10 ? `${userReputation.gigs_completed}/20` :
                          userReputation.gigs_completed >= 3 ? `${userReputation.gigs_completed}/10` :
                          `${userReputation.gigs_completed}/3`} GIGS
                      </span>
                    </div>
                    <div className="profile-progress-bar">
                      {(() => {
                        const target = userReputation.gigs_completed >= 50 ? 50 :
                          userReputation.gigs_completed >= 20 ? 50 :
                          userReputation.gigs_completed >= 10 ? 20 :
                          userReputation.gigs_completed >= 3 ? 10 : 3;
                        const progress = Math.min(100, (userReputation.gigs_completed / target) * 100);
                        const filled = Math.round(progress / 10);
                        return '[' + '='.repeat(filled) + '-'.repeat(10 - filled) + ']';
                      })()}
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowProfileModal(false)}>CANCEL</button>
              <button className="btn btn-primary" onClick={() => setShowProfileModal(false)}>SAVE CHANGES</button>
            </div>
          </div>
        </div>
      )}

      {/* Notification Center */}
      <NotificationCenter
        isOpen={showNotificationCenter}
        onClose={() => setShowNotificationCenter(false)}
      />
    </div>
  );
}

export default App;
