import { RawParsedTransaction, TransactionType } from '../types/gemma';

/**
 * Parses credit card statement text into structured raw transactions using deterministic regex.
 * Extracts: date, description (merchant), amount, debit/credit.
 */

const EXCLUDED_KEYWORDS_REGEX = /^(?:ACCOUNT SUMMARY|STATEMENT|PREVIOUS BALANCE|NEW BALANCE|BALANCE DUE|MINIMUM PAYMENT|TOTAL PURCHASES|TOTAL PAYMENTS|PAYMENT DUE DATE|BILLING PERIOD|CREDIT LIMIT|AVAILABLE CREDIT|FINANCE CHARGES|INTEREST CHARGED|FEES CHARGED|PAGE \d+)/i;

// Common statement patterns:
// Pattern 1: "05/02/2024 WHOLE FOODS MARKET $84.50" or "05/03/2024 UBER *TRIP 10.50 DR" or "05/15/2024 PAYMENT THANK YOU 250.00 CR"
// Pattern 2: "03-May-2024 SWEETGREEN SALAD $16.50" or "02-May-2024 AUTOPAY PAYMENT -$500.00"
// Pattern 3: "2024-05-03 KROGER GROCERY +64.20" or "2024-05-18 PAYMENT RECEIVED -100.00"
const TRANSACTION_LINE_REGEXES: RegExp[] = [
  // 1. MM/DD/YYYY or DD/MM/YYYY with description and amount
  /^(?<date>\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\s+(?<desc>.+?)\s+(?<sign>[-+])?\$?(?<amount>\d{1,3}(?:,\d{3})*\.\d{2})\s*(?<typeSuffix>CR|DR|Cr|Dr)?$/i,

  // 2. DD-MMM-YYYY or DD MMM YYYY (e.g. 14-May-2024, 03-May-2024, 14 May 2024)
  /^(?<date>\d{1,2}[\s-](?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*[\s-]\d{2,4})\s+(?<desc>.+?)\s+(?<sign>[-+])?\$?(?<amount>\d{1,3}(?:,\d{3})*\.\d{2})\s*(?<typeSuffix>CR|DR|Cr|Dr)?$/i,

  // 3. YYYY-MM-DD format
  /^(?<date>\d{4}-\d{2}-\d{2})\s+(?<desc>.+?)\s+(?<sign>[-+])?\$?(?<amount>\d{1,3}(?:,\d{3})*\.\d{2})\s*(?<typeSuffix>CR|DR|Cr|Dr)?$/i,
];

export function parseTransactionLine(line: string): RawParsedTransaction | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  // Ignore header/summary lines
  if (EXCLUDED_KEYWORDS_REGEX.test(trimmed)) {
    return null;
  }

  for (const regex of TRANSACTION_LINE_REGEXES) {
    const match = regex.exec(trimmed);
    if (match && match.groups) {
      const { date, desc, sign, amount, typeSuffix } = match.groups;
      const cleanDesc = desc.trim();

      // Check if description is a known summary header
      if (EXCLUDED_KEYWORDS_REGEX.test(cleanDesc)) {
        continue;
      }

      const parsedAmount = parseFloat(amount.replace(/,/g, ''));
      if (isNaN(parsedAmount) || parsedAmount <= 0) continue;

      let type: TransactionType = 'debit';
      const upperSuffix = (typeSuffix || '').toUpperCase();

      // Credit detection rules:
      // 1. Explicit CR suffix (e.g. "250.00 CR")
      // 2. Payment/Refund keywords (e.g. "AUTOMATIC PAYMENT", "REFUND", "PAYMENT RECEIVED")
      // 3. Negative sign in Amex/Citi style statements where payment is -500.00
      const isPaymentKeyword = /PAYMENT|AUTOPAY|REFUND|REVERSAL|CREDIT RECEIVED|CASHBACK/i.test(cleanDesc);

      if (upperSuffix === 'CR' || isPaymentKeyword || sign === '-') {
        type = 'credit';
      } else if (upperSuffix === 'DR' || sign === '+') {
        type = 'debit';
      }

      return {
        date: date.trim(),
        description: cleanDesc,
        amount: parsedAmount,
        type,
        rawLine: trimmed,
      };
    }
  }

  return null;
}

/**
 * Parses all lines from an extracted statement document into raw transactions.
 */
export function parseStatementText(fullText: string): RawParsedTransaction[] {
  const lines = fullText.split(/\r?\n/);
  const transactions: RawParsedTransaction[] = [];

  for (const line of lines) {
    const parsed = parseTransactionLine(line);
    if (parsed) {
      transactions.push(parsed);
    }
  }

  return transactions;
}
