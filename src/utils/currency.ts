export interface CurrencyInfo {
  code: string;
  label: string;
  symbol: string;
  rateFromUSD: number;
  decimals: number;
  paypalSupported: boolean;
}

export const PRO_PRICE_USD = 99;

export const SUPPORTED_CURRENCIES: CurrencyInfo[] = [
  { code: 'USD', label: 'US Dollar', symbol: '$', rateFromUSD: 1, decimals: 0, paypalSupported: true },
  { code: 'EUR', label: 'Euro', symbol: '€', rateFromUSD: 0.92, decimals: 0, paypalSupported: true },
  { code: 'GBP', label: 'British Pound', symbol: '£', rateFromUSD: 0.79, decimals: 0, paypalSupported: true },
  { code: 'CAD', label: 'Canadian Dollar', symbol: 'CA$', rateFromUSD: 1.4, decimals: 0, paypalSupported: true },
  { code: 'AUD', label: 'Australian Dollar', symbol: 'A$', rateFromUSD: 1.54, decimals: 0, paypalSupported: true },
  { code: 'KES', label: 'Kenyan Shilling', symbol: 'KES ', rateFromUSD: 131.313, decimals: 0, paypalSupported: false },
  { code: 'NGN', label: 'Nigerian Naira', symbol: '₦', rateFromUSD: 1620, decimals: 0, paypalSupported: false },
  { code: 'ZAR', label: 'South African Rand', symbol: 'R ', rateFromUSD: 18.1, decimals: 0, paypalSupported: false },
  { code: 'INR', label: 'Indian Rupee', symbol: '₹', rateFromUSD: 84.5, decimals: 0, paypalSupported: false },
  { code: 'AED', label: 'UAE Dirham', symbol: 'AED ', rateFromUSD: 3.67, decimals: 0, paypalSupported: false },
  { code: 'GHS', label: 'Ghanaian Cedi', symbol: 'GH₵', rateFromUSD: 15.8, decimals: 0, paypalSupported: false },
  { code: 'UGX', label: 'Ugandan Shilling', symbol: 'UGX ', rateFromUSD: 3680, decimals: 0, paypalSupported: false },
  { code: 'TZS', label: 'Tanzanian Shilling', symbol: 'TZS ', rateFromUSD: 2680, decimals: 0, paypalSupported: false },
];

export function formatProPrice(currencyCode: string): { formatted: string; note: string } {
  const found = SUPPORTED_CURRENCIES.find((c) => c.code === currencyCode) || SUPPORTED_CURRENCIES[0];
  if (found.code === 'KES') {
    return {
      formatted: 'KES 13,000',
      note: '≈ $99 USD / month via PayPal',
    };
  }
  const converted = Math.round(PRO_PRICE_USD * found.rateFromUSD);
  const formattedNumber = converted.toLocaleString('en-US');
  return {
    formatted: `${found.symbol}${formattedNumber}`,
    note: found.paypalSupported
      ? found.code === 'USD'
        ? 'Billed securely via PayPal'
        : `Billed in ${found.code} via PayPal (≈ $99 USD)`
      : 'Billed as $99.00 USD via PayPal',
  };
}

export function getPayPalCheckoutAmount(currencyCode: string): {
  currency: string;
  value: string;
  numericAmount: number;
  convertedFromDisplay: boolean;
} {
  const found = SUPPORTED_CURRENCIES.find((c) => c.code === currencyCode) || SUPPORTED_CURRENCIES[0];
  if (!found.paypalSupported) {
    return {
      currency: 'USD',
      value: PRO_PRICE_USD.toFixed(2),
      numericAmount: PRO_PRICE_USD,
      convertedFromDisplay: true,
    };
  }
  const amount = Math.round(PRO_PRICE_USD * found.rateFromUSD);
  return {
    currency: found.code,
    value: amount.toFixed(2),
    numericAmount: amount,
    convertedFromDisplay: false,
  };
}
