import React, { useState } from 'react';
import { isAllowed, setAllowed, getAddress, signTransaction } from '@stellar/freighter-api';
import { Horizon, TransactionBuilder, Networks, Operation, Asset, BASE_FEE, Transaction } from '@stellar/stellar-sdk';
import { X402Metadata } from '../utils/x402';

interface X402PaymentRequestProps {
  metadata: X402Metadata;
  onPay: () => Promise<void>;
}

export const X402PaymentRequest: React.FC<X402PaymentRequestProps> = ({ metadata, onPay }) => {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handlePay = async () => {
    setLoading(true);
    try {
      // 1. Check for Freighter
      const allowedResult = await isAllowed();
      if (!allowedResult.isAllowed) {
          alert("Please install Freighter Wallet");
          setAllowed(); // Trigger the popup
          return;
      }

      // 2. Get User's Public Key
      const addrResult = await getAddress();
      const publicKey = addrResult.address;
      if (!publicKey) throw new Error("No Public Key found");

      // 3. Build Transaction
      const server = new Horizon.Server("https://horizon-testnet.stellar.org");
      const account = await server.loadAccount(publicKey);

      const tx = new TransactionBuilder(account, {
        fee: BASE_FEE,
        networkPassphrase: Networks.TESTNET
      })
      .addOperation(Operation.payment({
        destination: metadata.destination,
        asset: Asset.native(),
        amount: metadata.amount
      }))
      .setTimeout(30)
      .build();

      // 4. Sign with Freighter
      const signResult = await signTransaction(tx.toXDR(), { networkPassphrase: Networks.TESTNET });

      // 5. Submit to Network
      const signedTx = new Transaction(signResult.signedTxXdr, Networks.TESTNET);
      const result = await server.submitTransaction(signedTx);
      console.log("Transaction Result:", result);

      // 6. Notify App / Agent
      console.log(`PAID: ${result.hash}`);
      setSuccess(true);
      if (onPay) await onPay(); // Trigger parent cleanup
      alert(`Paid! Tx Hash: ${result.hash}`);

    } catch (e) {
      console.error("Payment Error:", e);
      alert("Payment Failed. See console.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
        <div className="p-4 bg-green-900/30 border border-green-500/50 rounded-xl text-green-400">
            <h3 className="font-bold">✅ Payment Complete</h3>
            <p className="text-sm opacity-80">Content unlocked.</p>
        </div>
    );
  }

  return (
    <div className="max-w-sm w-full bg-gray-900 border border-red-500/30 rounded-xl p-6 shadow-xl relative overflow-hidden group">
      {/* Background Effect */}
      <div className="absolute inset-0 bg-gradient-to-br from-red-900/10 to-transparent pointer-events-none" />
      
      <div className="relative z-10 text-center">
        <div className="w-12 h-12 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl">
            🔒
        </div>
        
        <h3 className="text-xl font-bold mb-2">Payment Required</h3>
        <p className="text-gray-400 text-sm mb-6">
            The sender requires a payment of <strong className="text-white">{metadata.amount} {metadata.asset}</strong> to view this message.
        </p>

        <button 
            onClick={handlePay}
            disabled={loading}
            className="w-full py-3 bg-white text-black font-bold rounded hover:bg-gray-200 transition-colors disabled:opacity-50"
        >
            {loading ? "Processing..." : `Pay ${metadata.amount} ${metadata.asset}`}
        </button>
        
        <div className="mt-4 text-xs text-gray-500 font-mono">
            x402 Protocol • Stellar Testnet
        </div>
      </div>
    </div>
  );
};
