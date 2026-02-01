import React from 'react';
import { LarkyFrameContent } from '../types/frames';
import clsx from 'clsx';

interface LarkyFrameRendererProps {
  frame: LarkyFrameContent;
  onAction: (frame: LarkyFrameContent) => void;
}

export const LarkyFrameRenderer: React.FC<LarkyFrameRendererProps> = ({ frame, onAction }) => {
  const isDark = true; // Assuming dark mode for now

  return (
    <div className={clsx(
      "max-w-sm w-full rounded-xl overflow-hidden border border-gray-700 shadow-xl my-2",
      isDark ? "bg-gray-800 text-white" : "bg-white text-black"
    )}>
      {/* Header Image */}
      {frame.metadata.imageUrl && (
        <div className="h-40 w-full overflow-hidden relative">
           <img 
            src={frame.metadata.imageUrl} 
            alt={frame.title}
            className="w-full h-full object-cover"
           />
           <div className="absolute top-2 right-2 bg-black/50 px-2 py-1 rounded text-xs uppercase font-bold tracking-wider backdrop-blur-sm">
             {frame.type}
           </div>
        </div>
      )}

      {/* Content Body */}
      <div className="p-4">
        <h3 className="font-bold text-lg mb-1">{frame.title}</h3>
        <p className="text-sm text-gray-400 mb-4">{frame.description}</p>
        
        {/* Protocol Details (e.g. Price) */}
        {frame.protocol.amount && (
            <div className="flex items-center gap-2 mb-4 bg-gray-900/50 p-2 rounded">
                <span className="text-xl">💰</span>
                <span className="font-mono font-bold text-green-400">
                    {frame.protocol.amount} {frame.protocol.asset || 'XLM'}
                </span>
            </div>
        )}

        {/* Action Button */}
        {frame.type === "gig" ? (
             <div className="flex gap-2">
                 <button
                  onClick={() => onAction(frame)}
                  className="flex-1 py-3 px-4 bg-green-600 hover:bg-green-500 rounded-lg font-bold text-sm transition-all"
                >
                  Deposit Escrow
                </button>
                 <button
                  className="py-3 px-4 bg-gray-700 hover:bg-gray-600 rounded-lg font-bold text-sm transition-all opacity-50 cursor-not-allowed"
                >
                  Release
                </button>
             </div>
        ) : frame.type === "poll" ? (
             <div className="flex flex-col gap-2">
                 {(frame.protocol.parameters || ['Yes', 'No']).map((opt: string, i: number) => (
                    <button
                        key={i}
                        onClick={() => onAction({...frame, actionLabel: opt})}
                        className="w-full py-2 px-4 bg-gray-700 hover:bg-purple-600 rounded-lg font-bold text-sm text-left transition-all active:scale-95 flex justify-between group"
                    >
                        <span>{opt}</span>
                        <span className="opacity-0 group-hover:opacity-100 transition-opacity">Vote</span>
                    </button>
                 ))}
             </div>
        ) : frame.type === "mint" ? (
            <button
            onClick={() => onAction(frame)}
            className="w-full py-3 px-4 bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-400 hover:to-purple-500 rounded-lg font-bold text-sm transition-all active:scale-95 shadow-lg shadow-pink-900/20 flex items-center justify-center gap-2"
            >
            <span>Mint NFT</span>
            <span className="bg-black/20 px-2 py-0.5 rounded text-xs">{frame.protocol.amount} {frame.protocol.asset}</span>
            </button>
        ) : (
            <button
            onClick={() => onAction(frame)}
            className="w-full py-3 px-4 bg-purple-600 hover:bg-purple-500 rounded-lg font-bold text-sm transition-all active:scale-95 shadow-lg shadow-purple-900/20"
            >
            {frame.actionLabel}
            </button>
        )}
      </div>
      
      {/* Footer / Branding */}
      <div className="px-4 py-2 bg-black/20 text-xs text-gray-500 border-t border-gray-700 font-mono">
        larky.app/frame
      </div>
    </div>
  );
};
