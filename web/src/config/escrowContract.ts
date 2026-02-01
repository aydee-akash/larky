// Larky GigEscrow Contract Configuration
// Deployed to Stellar Testnet

export const ESCROW_CONTRACT = {
  // Contract ID (derived from deployment TX)
  contractId: 'CDYPTSH4SCNXMJTSGTAIRIPI7E6SMWK5TXN4L4NN2P7MGNVIMB7IALHO',
  
  // Contract WASM Hash
  wasmHash: 'd6485a0e832ed406a6d508d420f079d71c24ada47cac0ce494c35a626cf063be',
  
  // Deployment Transaction
  deploymentTx: 'aa4daff72df1faf96f401f67e053db079c7276f42d80fe48c4e92b6fee1ab1f7',
  
  // Admin Account (deployer)
  adminPublicKey: 'GDWGG4SFRAEDSPMWBZF3CE66GT5CIPFXPTWRO3Q5HHWTHXROMSXQYD5J',
  
  // Network
  network: 'testnet',
  rpcUrl: 'https://soroban-testnet.stellar.org',
  networkPassphrase: 'Test SDF Network ; September 2015',
  
  // Explorer Links
  explorerTx: 'https://stellar.expert/explorer/testnet/tx/aa4daff72df1faf96f401f67e053db079c7276f42d80fe48c4e92b6fee1ab1f7',
  explorerContract: 'https://stellar.expert/explorer/testnet/contract/CDYPTSH4SCNXMJTSGTAIRIPI7E6SMWK5TXN4L4NN2P7MGNVIMB7IALHO'
};

// Contract Functions
export const ESCROW_FUNCTIONS = {
  init: 'init',           // (admin: Address) - One-time setup
  initialize: 'initialize', // (employer, worker, amount) - Create escrow
  release: 'release',     // () - Release funds to worker
  refund: 'refund',       // () - Refund to employer
  forceRefund: 'force_refund', // () - Admin dispute resolution
  setPause: 'set_pause',  // (paused: bool) - Pause/unpause
  setAdmin: 'set_admin',  // (new_admin: Address) - Rotate admin
  getStatus: 'get_status', // () -> Status enum
  isPaused: 'is_paused'   // () -> bool
};

export default ESCROW_CONTRACT;
