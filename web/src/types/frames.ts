// Larky Frame Schemas

export interface LarkyFrameContent {
  id: string; // UUID
  type: "gig" | "bet" | "poll" | "mint" | "bounty" | "payment";
  title: string; // e.g., "Bet: ETH > 3000"
  description: string;
  actionLabel: string; // e.g., "Take Bet (100 XLM)"
  
  // The Protocol Payload (Soroban/Stellar)
  protocol: {
    network: "testnet";
    contractAddress?: string; // Soroban Contract ID
    functionName?: string;    // e.g., "accept_bet"
    parameters?: any[];       // e.g., [100, "XLM"]
    paymentAddress?: string;  // Fallback for simple payments
    amount?: string;
    asset?: string;
  };
  
  // Visuals
  metadata: {
    imageUrl?: string;
    colors?: { bg: string; text: string };
  };
}
