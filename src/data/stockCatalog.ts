import { Region } from '../types';

export interface StockSuggestion {
  symbol: string;
  displaySymbol: string;
  name: string;
  exchange: string;
  assetClass: string;
  price: number;
}

export const STOCK_CATALOG: Record<Region, StockSuggestion[]> = {
  india: [
    { symbol: 'RELIANCE.NS', displaySymbol: 'RELIANCE', name: 'Reliance Industries Ltd.', exchange: 'NSE', assetClass: 'Energy & Retail', price: 1228.8 },
    { symbol: 'TCS.NS', displaySymbol: 'TCS', name: 'Tata Consultancy Services Ltd.', exchange: 'NSE', assetClass: 'IT Services', price: 2474.9 },
    { symbol: 'HDFCBANK.NS', displaySymbol: 'HDFCBANK', name: 'HDFC Bank Ltd.', exchange: 'NSE', assetClass: 'Banking', price: 859.8 },
    { symbol: 'INFY.NS', displaySymbol: 'INFY', name: 'Infosys Ltd.', exchange: 'NSE', assetClass: 'IT Services', price: 1894.4 },
    { symbol: 'ICICIBANK.NS', displaySymbol: 'ICICIBANK', name: 'ICICI Bank Ltd.', exchange: 'NSE', assetClass: 'Banking', price: 1296.75 },
    { symbol: 'SBIN.NS', displaySymbol: 'SBIN', name: 'State Bank of India', exchange: 'NSE', assetClass: 'PSU Banking', price: 842.3 },
    { symbol: 'BHARTIARTL.NS', displaySymbol: 'BHARTIARTL', name: 'Bharti Airtel Ltd.', exchange: 'NSE', assetClass: 'Telecom', price: 1648.9 },
    { symbol: 'ITC.NS', displaySymbol: 'ITC', name: 'ITC Ltd.', exchange: 'NSE', assetClass: 'FMCG', price: 482.6 },
    { symbol: 'LT.NS', displaySymbol: 'LT', name: 'Larsen & Toubro Ltd.', exchange: 'NSE', assetClass: 'Infrastructure', price: 3642.1 },
    { symbol: 'KOTAKBANK.NS', displaySymbol: 'KOTAKBANK', name: 'Kotak Mahindra Bank Ltd.', exchange: 'NSE', assetClass: 'Banking', price: 1784.5 },
    { symbol: 'HINDUNILVR.NS', displaySymbol: 'HINDUNILVR', name: 'Hindustan Unilever Ltd.', exchange: 'NSE', assetClass: 'FMCG', price: 2498.0 },
    { symbol: 'AXISBANK.NS', displaySymbol: 'AXISBANK', name: 'Axis Bank Ltd.', exchange: 'NSE', assetClass: 'Banking', price: 1168.4 },
    { symbol: 'BAJFINANCE.NS', displaySymbol: 'BAJFINANCE', name: 'Bajaj Finance Ltd.', exchange: 'NSE', assetClass: 'NBFC', price: 6890.0 },
    { symbol: 'MARUTI.NS', displaySymbol: 'MARUTI', name: 'Maruti Suzuki India Ltd.', exchange: 'NSE', assetClass: 'Automobile', price: 11420.5 },
    { symbol: 'TATAMOTORS.NS', displaySymbol: 'TATAMOTORS', name: 'Tata Motors Ltd.', exchange: 'NSE', assetClass: 'Automobile', price: 792.4 },
    { symbol: 'M&M.NS', displaySymbol: 'M&M', name: 'Mahindra & Mahindra Ltd.', exchange: 'NSE', assetClass: 'Automobile', price: 3045.8 },
    { symbol: 'SUNPHARMA.NS', displaySymbol: 'SUNPHARMA', name: 'Sun Pharmaceutical Industries', exchange: 'NSE', assetClass: 'Pharma', price: 1842.2 },
    { symbol: 'HCLTECH.NS', displaySymbol: 'HCLTECH', name: 'HCL Technologies Ltd.', exchange: 'NSE', assetClass: 'IT Services', price: 1912.6 },
    { symbol: 'WIPRO.NS', displaySymbol: 'WIPRO', name: 'Wipro Ltd.', exchange: 'NSE', assetClass: 'IT Services', price: 302.4 },
    { symbol: 'TITAN.NS', displaySymbol: 'TITAN', name: 'Titan Company Ltd.', exchange: 'NSE', assetClass: 'Consumer', price: 3398.5 },
    { symbol: 'ASIANPAINT.NS', displaySymbol: 'ASIANPAINT', name: 'Asian Paints Ltd.', exchange: 'NSE', assetClass: 'Consumer', price: 2345.0 },
    { symbol: 'ADANIENT.NS', displaySymbol: 'ADANIENT', name: 'Adani Enterprises Ltd.', exchange: 'NSE', assetClass: 'Conglomerate', price: 2418.7 },
    { symbol: 'NTPC.NS', displaySymbol: 'NTPC', name: 'NTPC Ltd.', exchange: 'NSE', assetClass: 'Power & Energy', price: 342.8 },
    { symbol: 'POWERGRID.NS', displaySymbol: 'POWERGRID', name: 'Power Grid Corp of India', exchange: 'NSE', assetClass: 'Power & Energy', price: 318.9 },
    { symbol: 'ZOMATO.NS', displaySymbol: 'ZOMATO', name: 'Zomato Ltd.', exchange: 'NSE', assetClass: 'Consumer Tech', price: 274.5 },
    { symbol: 'NIFTYBEES.NS', displaySymbol: 'NIFTYBEES', name: 'Nippon India ETF Nifty 50 BeES', exchange: 'NSE ETF', assetClass: 'Core Equity Index', price: 288.53 },
    { symbol: 'MID150BEES.NS', displaySymbol: 'MID150BEES', name: 'Nippon India ETF Nifty Midcap 150', exchange: 'NSE ETF', assetClass: 'Midcap ETF', price: 231.57 },
    { symbol: 'GOLDBEES.NS', displaySymbol: 'GOLDBEES', name: 'Nippon India ETF Gold BeES', exchange: 'NSE ETF', assetClass: 'Gold ETF', price: 102.81 },
    { symbol: 'LIQUIDBEES.NS', displaySymbol: 'LIQUIDBEES', name: 'Nippon India Liquid BeES', exchange: 'NSE ETF', assetClass: 'Liquid Debt ETF', price: 1000.0 },
  ],
  global: [
    { symbol: 'AAPL', displaySymbol: 'AAPL', name: 'Apple Inc.', exchange: 'NASDAQ', assetClass: 'Technology', price: 345.67 },
    { symbol: 'MSFT', displaySymbol: 'MSFT', name: 'Microsoft Corporation', exchange: 'NASDAQ', assetClass: 'Technology', price: 466.63 },
    { symbol: 'NVDA', displaySymbol: 'NVDA', name: 'NVIDIA Corporation', exchange: 'NASDAQ', assetClass: 'Semiconductors', price: 138.4 },
    { symbol: 'AMZN', displaySymbol: 'AMZN', name: 'Amazon.com Inc.', exchange: 'NASDAQ', assetClass: 'Consumer & Cloud', price: 224.2 },
    { symbol: 'GOOGL', displaySymbol: 'GOOGL', name: 'Alphabet Inc. (Class A)', exchange: 'NASDAQ', assetClass: 'Technology', price: 192.8 },
    { symbol: 'META', displaySymbol: 'META', name: 'Meta Platforms Inc.', exchange: 'NASDAQ', assetClass: 'Technology', price: 598.1 },
    { symbol: 'TSLA', displaySymbol: 'TSLA', name: 'Tesla Inc.', exchange: 'NASDAQ', assetClass: 'EV & Energy', price: 421.5 },
    { symbol: 'BRK.B', displaySymbol: 'BRK.B', name: 'Berkshire Hathaway Inc.', exchange: 'NYSE', assetClass: 'Financials', price: 458.3 },
    { symbol: 'JPM', displaySymbol: 'JPM', name: 'JPMorgan Chase & Co.', exchange: 'NYSE', assetClass: 'Banking', price: 239.4 },
    { symbol: 'V', displaySymbol: 'V', name: 'Visa Inc.', exchange: 'NYSE', assetClass: 'Payments', price: 316.2 },
    { symbol: 'MA', displaySymbol: 'MA', name: 'Mastercard Inc.', exchange: 'NYSE', assetClass: 'Payments', price: 526.8 },
    { symbol: 'JNJ', displaySymbol: 'JNJ', name: 'Johnson & Johnson', exchange: 'NYSE', assetClass: 'Healthcare', price: 146.5 },
    { symbol: 'UNH', displaySymbol: 'UNH', name: 'UnitedHealth Group Inc.', exchange: 'NYSE', assetClass: 'Healthcare', price: 506.9 },
    { symbol: 'PG', displaySymbol: 'PG', name: 'Procter & Gamble Co.', exchange: 'NYSE', assetClass: 'Consumer Staples', price: 168.7 },
    { symbol: 'COST', displaySymbol: 'COST', name: 'Costco Wholesale Corp.', exchange: 'NASDAQ', assetClass: 'Retail', price: 942.3 },
    { symbol: 'WMT', displaySymbol: 'WMT', name: 'Walmart Inc.', exchange: 'NYSE', assetClass: 'Retail', price: 92.4 },
    { symbol: 'NFLX', displaySymbol: 'NFLX', name: 'Netflix Inc.', exchange: 'NASDAQ', assetClass: 'Media & Streaming', price: 912.6 },
    { symbol: 'AMD', displaySymbol: 'AMD', name: 'Advanced Micro Devices Inc.', exchange: 'NASDAQ', assetClass: 'Semiconductors', price: 126.9 },
    { symbol: 'AVGO', displaySymbol: 'AVGO', name: 'Broadcom Inc.', exchange: 'NASDAQ', assetClass: 'Semiconductors', price: 231.4 },
    { symbol: 'LLY', displaySymbol: 'LLY', name: 'Eli Lilly and Company', exchange: 'NYSE', assetClass: 'Pharma', price: 786.2 },
    { symbol: 'XOM', displaySymbol: 'XOM', name: 'Exxon Mobil Corporation', exchange: 'NYSE', assetClass: 'Energy', price: 108.4 },
    { symbol: 'SPY', displaySymbol: 'SPY', name: 'SPDR S&P 500 ETF Trust', exchange: 'NYSE ETF', assetClass: 'Core Equity Index', price: 740.23 },
    { symbol: 'QQQ', displaySymbol: 'QQQ', name: 'Invesco QQQ Trust (Nasdaq-100)', exchange: 'NASDAQ ETF', assetClass: 'Tech Index ETF', price: 680.84 },
    { symbol: 'VOO', displaySymbol: 'VOO', name: 'Vanguard S&P 500 ETF', exchange: 'NYSE ETF', assetClass: 'Core Equity Index', price: 549.6 },
    { symbol: 'BND', displaySymbol: 'BND', name: 'Vanguard Total Bond Market ETF', exchange: 'NASDAQ ETF', assetClass: 'Bond ETF', price: 70.76 },
    { symbol: 'SGOV', displaySymbol: 'SGOV', name: 'iShares 0-3 Month Treasury Bond ETF', exchange: 'NYSE ETF', assetClass: 'Treasury ETF', price: 100.37 },
    { symbol: 'GLD', displaySymbol: 'GLD', name: 'SPDR Gold Shares', exchange: 'NYSE ETF', assetClass: 'Gold ETF', price: 332.44 },
  ],
};
