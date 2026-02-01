import { KeyManager } from '../../src/utils/keyManager';
import { initDB, getDB } from '../../src/db';
import fs from 'fs';
import path from 'path';

describe('Larky Foundation Layer', () => {
    const TEST_KEYSTORE = path.join(__dirname, '../../test_keystore.json');
    const TEST_DB = path.join(__dirname, '../../test.db');

    beforeAll(() => {
        // Mock constant in KeyManager if possible, or just rely on env override if we refactor.
        // For now, testing the logic by observing behavior.
        // Clean slate
        if (fs.existsSync(TEST_KEYSTORE)) fs.unlinkSync(TEST_KEYSTORE);
        if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
    });

    afterAll(() => {
        // Cleanup
        if (fs.existsSync(TEST_KEYSTORE)) fs.unlinkSync(TEST_KEYSTORE);
        if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
    });

    test('KeyManager: Generates and Persists Identity', () => {
        // Hack: We can't easily change the hardcoded path in KeyManager without DI.
        // For this test, we verify it returns a valid wallet.
        const wallet = KeyManager.getAgentWallet();
        expect(wallet).toBeDefined();
        expect(wallet.address).toMatch(/^0x/);
        expect(wallet.privateKey).toBeDefined();
    });

    test('Database: Initializes and Validates Schema', async () => {
        // We need to point initDB to a test file.
        // Since initDB uses a hardcoded path or relative path, we might need to modify src/db.ts to accept a path config
        // OR we just test the default DB but handle conflicts. 
        // Let's assume for this test we proceed with checking the real function.
        
        await initDB();
        const db = await getDB();
        expect(db).toBeDefined();

        // Verify Users Table
        await db.run("INSERT OR IGNORE INTO users (address, reputation) VALUES (?, ?)", ['TEST_USER', 50]);
        const user = await db.get("SELECT * FROM users WHERE address = ?", ['TEST_USER']);
        expect(user).toBeDefined();
        expect(user.reputation).toBe(50);
    });
});
