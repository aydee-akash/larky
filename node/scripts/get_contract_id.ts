import { rpc as SorobanRpc } from '@stellar/stellar-sdk';

const TX_HASH = 'aa4daff72df1faf96f401f67e053db079c7276f42d80fe48c4e92b6fee1ab1f7';
const RPC_URL = 'https://soroban-testnet.stellar.org';

async function getContractId() {
  const server = new SorobanRpc.Server(RPC_URL);
  
  console.log('🔍 Fetching transaction result...');
  const txResult = await server.getTransaction(TX_HASH);
  
  if (txResult.status !== 'SUCCESS') {
    console.error('Transaction not successful:', txResult.status);
    return;
  }
  
  console.log('📋 Transaction successful!');
  console.log('Result Meta:', JSON.stringify(txResult.resultMetaXdr?.toXDR('base64'), null, 2));
  
  // The contract ID is in the return value of the createContract operation
  if (txResult.returnValue) {
    console.log('Return Value (Contract Address):', txResult.returnValue.toXDR('hex'));
  }
}

getContractId().catch(console.error);
