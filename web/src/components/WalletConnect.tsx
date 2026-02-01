import React, { useState, useEffect } from 'react';
import { isAllowed, setAllowed, getAddress } from '@stellar/freighter-api';

export const WalletConnect: React.FC = () => {
  const [address, setAddress] = useState<string>("");
  const [error, setError] = useState<string>("");

  useEffect(() => {
    checkConnection();
  }, []);

  const checkConnection = async () => {
    const result = await isAllowed();
    if (result.isAllowed) {
      const addrResult = await getAddress();
      setAddress(addrResult.address);
    }
  };

  const connectWallet = async () => {
    try {
      const allowed = await setAllowed();
      if (allowed.isAllowed) {
        const addrResult = await getAddress();
        setAddress(addrResult.address);
      }
    } catch (e) {
      setError("Failed to connect to Freighter.");
      console.error(e);
    }
  };

  return (
    <div className="p-4 border rounded-lg bg-gray-900 text-white">
      {address ? (
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-green-500 rounded-full"></div>
          <span className="font-mono text-sm">
            {address.substring(0, 4)}...{address.substring(address.length - 4)}
          </span>
        </div>
      ) : (
        <button 
          onClick={connectWallet}
          className="px-4 py-2 bg-purple-600 hover:bg-purple-500 rounded font-bold transition-colors"
        >
          Connect Freighter
        </button>
      )}
      {error && <p className="text-red-400 text-xs mt-2">{error}</p>}
    </div>
  );
};
