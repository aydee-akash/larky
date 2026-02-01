import { Keypair, TransactionBuilder, Networks, Asset, Operation } from '@stellar/stellar-sdk';

describe('Larky Financial Layer (E2E)', () => {
    test('Transaction: Build, Sign, and Verify Payment XDR', () => {
        // 1. Generate Real Keys
        const sender = Keypair.random();
        const receiver = Keypair.random();

        // 2. Mock Server State (Sequence Number)
        // In real E2E we'd fetch this, but for cryptographic validation we can mock.
        const accountConfig = {
            accountId: () => sender.publicKey(),
            sequenceNumber: () => "123456",
            incrementSequenceNumber: () => {}
        } as any;

        // 3. Build Transaction
        const tx = new TransactionBuilder(accountConfig, {
            fee: "100",
            networkPassphrase: Networks.TESTNET
        })
        .addOperation(Operation.payment({
            destination: receiver.publicKey(),
            asset: Asset.native(),
            amount: "100"
        }))
        .setTimeout(30)
        .build();

        // 4. Sign
        tx.sign(sender);

        // 5. Real Validation
        // Check Signature
        expect(tx.signatures.length).toBe(1);
        // Verify via Stellar SDK util
        // Check Signature
        expect(tx.signatures.length).toBe(1);
        
        // Manual Verification compatible with SDK v11+
        const hash = tx.hash();
        const signature = tx.signatures[0].signature();
        expect(sender.verify(hash, signature)).toBe(true);
        expect(receiver.verify(hash, signature)).toBe(false);

        // Check XDR
        const xdr = tx.toEnvelope().toXDR('base64');
        expect(xdr).toBeTruthy();
        expect(xdr.length).toBeGreaterThan(100);

        console.log("✅ Verified Valid Stellar Transaction XDR:", xdr.substring(0, 20) + "...");
    });
});
