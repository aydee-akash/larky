# 🐦 Larky

> **The Gig Economy Chat App — Powered by XMTP & Stellar**

<p align="center">
  <img src="docs/architecture_diagram.png" alt="Larky Architecture" width="600"/>
</p>

---

## 🎯 What is Larky?

**Larky** is a next-generation chat application that combines:

- **🔐 End-to-End Encrypted Messaging** — Built on XMTP V3
- **💰 Instant Stellar Payments** — Native XLM transfers
- **🤖 AI-Powered Negotiations** — LLM-driven gig proposals
- **👥 Group Chats with Escrow** — Team projects with locked funds
- **🔄 Login/Logout Flow** — Switch identities for multi-user demos

Think of it as **Telegram + Venmo + Fiverr** — all in one encrypted, decentralized platform.

---

## 🚀 Why Larky?

| Problem                            | Larky's Solution                               |
| ---------------------------------- | ---------------------------------------------- |
| Freelance platforms take 20%+ fees | **0% platform fee** — Pay directly via Stellar |
| Messages aren't private            | **E2E encrypted** with XMTP V3                 |
| Slow international payments        | **Instant XLM transfers** — 3-5 seconds        |
| Complex escrow setup               | **In-app escrow** — Lock funds with one click  |

---

## 🏗️ Architecture

<p align="center">
  <img src="docs/user_flow.png" alt="User Flow" width="700"/>
</p>

### Tech Stack

| Layer             | Technology                    |
| ----------------- | ----------------------------- |
| **Frontend**      | React 18, TypeScript, Vite    |
| **Chat Protocol** | XMTP V3 Browser SDK           |
| **Payments**      | Stellar SDK, Freighter Wallet |
| **Backend**       | Node.js, Express, TypeScript  |
| **AI**            | Groq (Llama 3.3 70B)          |
| **Database**      | SQLite (local)                |

---

## ⚡ Quick Start

### Prerequisites

- **Node.js 18+** and npm
- **[Freighter Wallet](https://freighter.app)** browser extension
- **GROQ API Key** (free at [console.groq.com](https://console.groq.com))

### Step 1: Clone the Repository

```bash
git clone https://github.com/your-username/larky.git
cd larky/larky-app
```

### Step 2: Install Dependencies

```bash
# Install frontend dependencies
cd web
npm install

# Install backend dependencies
cd ../node
npm install
```

### Step 3: Configure Environment

```bash
# Create backend .env file
cp .env.example .env

# Edit .env and add your GROQ API key
echo "GROQ_API_KEY=your_groq_api_key_here" > .env
```

### Step 4: Start the Backend (AI Agent)

```bash
cd node
npm run dev
# OR
npx ts-node src/agent.ts
```

You should see:

```
✅ Agent is online!
👂 Listening for messages...
```

### Step 5: Start the Frontend

```bash
# In a new terminal
cd web
npm run dev
```

Open **http://localhost:5174** in your browser.

### Step 6: Connect & Start Chatting

1. Click **"XMTP Chat"** card → Creates encrypted identity
2. Click **"Stellar Wallet"** card → Connect Freighter
3. Click **"Larky Agent"** in sidebar → Start chatting!

---

## 🎮 Features

### 💬 Chat with AI Agent

Send messages like:

- `"I need a website built"`
- `"How much for a logo design?"`

The agent returns **payment frames** with gig proposals.

### 💸 Send XLM Payments

1. Click **"Send Payment"** button
2. Enter recipient address and amount
3. Sign with Freighter
4. Transaction confirmed on Stellar testnet!

### 👥 Create Group Chats

1. Click **"Create Group"**
2. Add member addresses (XMTP inbox IDs)
3. Set optional escrow amount
4. Collaborate with E2E encryption!

### 🔐 Escrow System

- Lock funds when creating groups
- Release to specific members
- Dispute if needed

### 🔄 Multi-User Demo (Login/Logout)

1. Connect with Wallet A
2. Click **Logout** button
3. Reconnect with Wallet B
4. Chat between two identities!

---

## 📁 Project Structure

```
larky-app/
├── web/                    # React Frontend
│   ├── src/
│   │   ├── App.tsx        # Main application
│   │   └── App.css        # Design system
│   ├── package.json
│   └── vite.config.ts
│
├── node/                   # Node.js Backend
│   ├── src/
│   │   ├── agent.ts       # XMTP AI Agent
│   │   ├── ai.ts          # Groq LLM integration
│   │   └── db.ts          # SQLite database
│   ├── .env               # Environment config
│   └── package.json
│
└── docs/                   # Documentation
    ├── architecture_diagram.png
    └── user_flow.png
```

---

## 🔐 Soroban Escrow Contract

Larky includes a **deployed Soroban smart contract** for trustless escrow on Stellar testnet.

### Contract Details

| Field           | Value                                                              |
| --------------- | ------------------------------------------------------------------ |
| **Contract ID** | `CDYPTSH4SCNXMJTSGTAIRIPI7E6SMWK5TXN4L4NN2P7MGNVIMB7IALHO`         |
| **Network**     | Stellar Testnet                                                    |
| **WASM Hash**   | `d6485a0e832ed406a6d508d420f079d71c24ada47cac0ce494c35a626cf063be` |
| **Admin**       | `GDWGG4SFRAEDSPMWBZF3CE66GT5CIPFXPTWRO3Q5HHWTHXROMSXQYD5J`         |

### Explorer Links

- [View Deployment TX](https://stellar.expert/explorer/testnet/tx/aa4daff72df1faf96f401f67e053db079c7276f42d80fe48c4e92b6fee1ab1f7)
- [View Contract](https://stellar.expert/explorer/testnet/contract/CDYPTSH4SCNXMJTSGTAIRIPI7E6SMWK5TXN4L4NN2P7MGNVIMB7IALHO)

### Contract Functions

| Function                               | Description                    |
| -------------------------------------- | ------------------------------ |
| `init(admin)`                          | Initialize contract with admin |
| `initialize(employer, worker, amount)` | Create escrow engagement       |
| `release()`                            | Release funds to worker        |
| `refund()`                             | Refund to employer             |
| `force_refund()`                       | Admin dispute resolution       |
| `set_pause(bool)`                      | Emergency pause                |
| `get_status()`                         | Get escrow status              |

### Contract Source

```rust
// contracts/gig_escrow/src/lib.rs
pub enum Status {
    Pending = 0,
    Funded = 1,
    Released = 2,
    Refunded = 3,
}
```

---

## 🔧 Configuration

### Environment Variables

| Variable         | Description           | Required    |
| ---------------- | --------------------- | ----------- |
| `GROQ_API_KEY`   | Groq API key for LLM  | ✅          |
| `STELLAR_SECRET` | Backend wallet secret | ❌ Optional |

### Networks

| Network         | Purpose               |
| --------------- | --------------------- |
| XMTP Dev        | Development messaging |
| Stellar Testnet | Test payments         |

---

## 🧪 Testing

### Fund Your Testnet Wallet

1. Go to [friendbot.stellar.org](https://friendbot.stellar.org)
2. Enter your Freighter wallet address
3. Get 10,000 XLM testnet tokens!

### Verify Everything Works

1. Connect XMTP → Should show "Connected" with inbox ID
2. Connect Stellar → Should show balance (if funded)
3. Send message to agent → Should get response
4. Send payment → Should confirm with TX hash

---

## 🛣️ Roadmap

- [ ] Mainnet Stellar support
- [x] Smart contract escrows (Soroban) ✅ Deployed!
- [ ] Mobile app (React Native)
- [ ] Voice/video calls
- [ ] Multi-currency support

---

## 🤝 Contributing

PRs welcome! Please open an issue first to discuss changes.

---

## 📄 License

MIT License — see [LICENSE](LICENSE)

---

<p align="center">
  Built with ❤️ for the decentralized future
</p>
