export interface CurrencyInfo {
  code: string;
  label: string;
  symbol: string;
  rateFromUSD: number;
  decimals: number;
}

export const SUPPORTED_CURRENCIES: CurrencyInfo[] = [
  { code: 'USD', label: 'US Dollar', symbol: '$', rateFromUSD: 1, decimals: 0 },
  { code: 'KES', label: 'Kenyan Shilling', symbol: 'KES ', rateFromUSD: 131.313, decimals: 0 },
  { code: 'EUR', label: 'Euro', symbol: '€', rateFromUSD: 0.92, decimals: 0 },
  { code: 'GBP', label: 'British Pound', symbol: '£', rateFromUSD: 0.79, decimals: 0 },
  { code: 'NGN', label: 'Nigerian Naira', symbol: '₦', rateFromUSD: 1620, decimals: 0 },
  { code: 'ZAR', label: 'South African Rand', symbol: 'R ', rateFromUSD: 18.1, decimals: 0 },
  { code: 'INR', label: 'Indian Rupee', symbol: '₹', rateFromUSD: 84.5, decimals: 0 },
  { code: 'CAD', label: 'Canadian Dollar', symbol: 'CA$', rateFromUSD: 1.4, decimals: 0 },
  { code: 'AUD', label: 'Australian Dollar', symbol: 'A$', rateFromUSD: 1.54, decimals: 0 },
  { code: 'AED', label: 'UAE Dirham', symbol: 'AED ', rateFromUSD: 3.67, decimals: 0 },
  { code: 'GHS', label: 'Ghanaian Cedi', symbol: 'GH₵', rateFromUSD: 15.8, decimals: 0 },
  { code: 'UGX', label: 'Ugandan Shilling', symbol: 'UGX ', rateFromUSD: 3680, decimals: 0 },
  { code: 'TZS', label: 'Tanzanian Shilling', symbol: 'TZS ', rateFromUSD: 2680, decimals: 0 },
];

export function formatProPrice(currencyCode: string): { formatted: string; note: string } {
  const found = SUPPORTED_CURRENCIES.find((c) => c.code === currencyCode) || SUPPORTED_CURRENCIES[0];
  if (found.code === 'KES') {
    return {
      formatted: 'KES 13,000',
      note: '≈ $99 USD / month',
    };
  }
  const converted = Math.round(99 * found.rateFromUSD);
  const formattedNumber = converted.toLocaleString('en-US');
  return {
    formatted: `${found.symbol}${formattedNumber}`,
    note: found.code === 'USD' ? 'KES 13,000 / month via M-Pesa' : '≈ $99 USD / KES 13,000 / month',
  };
}
