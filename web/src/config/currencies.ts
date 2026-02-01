import { Asset } from "@stellar/stellar-sdk";

// Supported currencies on Stellar
export interface StellarCurrency {
    code: string;
    name: string;
    icon: string;
    asset: Asset;
    decimals: number;
    isStablecoin: boolean;
}

// Testnet USDC issuer (Circle's testnet issuer)
const USDC_TESTNET_ISSUER = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";

// Mainnet USDC issuer (Circle's official issuer)
const USDC_MAINNET_ISSUER = "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN";

// Use testnet for development
const USDC_ISSUER = USDC_TESTNET_ISSUER;

export const SUPPORTED_CURRENCIES: Record<string, StellarCurrency> = {
    XLM: {
        code: "XLM",
        name: "Stellar Lumens",
        icon: "💎",
        asset: Asset.native(),
        decimals: 7,
        isStablecoin: false,
    },
    USDC: {
        code: "USDC",
        name: "USD Coin",
        icon: "💵",
        asset: new Asset("USDC", USDC_ISSUER),
        decimals: 7,
        isStablecoin: true,
    },
};

// Default currency
export const DEFAULT_CURRENCY = "XLM";

// Get currency by code
export function getCurrency(code: string): StellarCurrency | undefined {
    return SUPPORTED_CURRENCIES[code.toUpperCase()];
}

// Get all currency codes
export function getCurrencyCodes(): string[] {
    return Object.keys(SUPPORTED_CURRENCIES);
}

// Format amount with proper decimals
export function formatAmount(amount: string | number, currencyCode: string): string {
    const currency = getCurrency(currencyCode);
    const decimals = currency?.decimals ?? 7;
    const num = typeof amount === 'string' ? parseFloat(amount) : amount;
    return num.toFixed(Math.min(decimals, 2));
}

// Get Asset for Stellar SDK operations
export function getAsset(currencyCode: string): Asset {
    const currency = getCurrency(currencyCode);
    return currency?.asset ?? Asset.native();
}

// Check if user has trustline for non-native assets
export async function checkTrustline(
    server: any,
    accountId: string,
    currencyCode: string
): Promise<boolean> {
    if (currencyCode === "XLM") return true; // Native asset doesn't need trustline

    const currency = getCurrency(currencyCode);
    if (!currency) return false;

    try {
        const account = await server.loadAccount(accountId);
        const balance = account.balances.find(
            (b: any) =>
                b.asset_code === currency.code &&
                b.asset_issuer === currency.asset.getIssuer()
        );
        return !!balance;
    } catch {
        return false;
    }
}

// Get balance for a specific currency
export async function getBalance(
    server: any,
    accountId: string,
    currencyCode: string
): Promise<string> {
    try {
        const account = await server.loadAccount(accountId);

        if (currencyCode === "XLM") {
            const xlm = account.balances.find((b: any) => b.asset_type === "native");
            return xlm ? parseFloat(xlm.balance).toFixed(2) : "0";
        }

        const currency = getCurrency(currencyCode);
        if (!currency) return "0";

        const balance = account.balances.find(
            (b: any) =>
                b.asset_code === currency.code &&
                b.asset_issuer === currency.asset.getIssuer()
        );
        return balance ? parseFloat(balance.balance).toFixed(2) : "0";
    } catch {
        return "0";
    }
}

// Get all balances for supported currencies
export async function getAllBalances(
    server: any,
    accountId: string
): Promise<Record<string, string>> {
    const balances: Record<string, string> = {};

    try {
        const account = await server.loadAccount(accountId);

        for (const [code, currency] of Object.entries(SUPPORTED_CURRENCIES)) {
            if (code === "XLM") {
                const xlm = account.balances.find((b: any) => b.asset_type === "native");
                balances[code] = xlm ? parseFloat(xlm.balance).toFixed(2) : "0";
            } else {
                const balance = account.balances.find(
                    (b: any) =>
                        b.asset_code === currency.code &&
                        b.asset_issuer === currency.asset.getIssuer()
                );
                balances[code] = balance ? parseFloat(balance.balance).toFixed(2) : "0";
            }
        }
    } catch {
        // Return zeros if account not found
        for (const code of Object.keys(SUPPORTED_CURRENCIES)) {
            balances[code] = "0";
        }
    }

    return balances;
}
