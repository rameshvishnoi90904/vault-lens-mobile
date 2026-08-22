import { extractTextFromPdf } from './pdfExtractor';
import { parseStatementText } from './statementParser';
import { categorizeTransactions, normalizeMerchant } from './categorizer';
import { StatementExtractionResult, Transaction } from '../types/gemma';

export interface ProcessPipelineOptions {
  pdfOrText: string | ArrayBuffer;
  fileName?: string;
  generateLlm?: (prompt: string) => Promise<string>;
  statedStatementTotal?: number;
  onStatusUpdate?: (status: string) => void;
}

/**
 * Full on-device Credit Card Statement Parsing & Categorization Pipeline:
 * 1. Extract raw text from statement PDF
 * 2. Deterministic regex line parsing into { date, description, amount, type }
 * 3. Dedupe merchants & classify with on-device Gemma LLM
 * 4. Reconcile total amounts and return structured output
 */
export async function processStatementPipeline(
  options: ProcessPipelineOptions | string | ArrayBuffer,
  legacyGenerateLlm?: (prompt: string) => Promise<string>,
  legacyStatedTotal?: number
): Promise<StatementExtractionResult> {
  const startTime = Date.now();

  let pdfOrText: string | ArrayBuffer;
  let fileName: string | undefined;
  let generateLlm: ((prompt: string) => Promise<string>) | undefined;
  let statedStatementTotal: number | undefined;
  let onStatusUpdate: ((status: string) => void) | undefined;

  if (typeof options === 'object' && options !== null && 'pdfOrText' in options) {
    pdfOrText = options.pdfOrText;
    fileName = options.fileName;
    generateLlm = options.generateLlm;
    statedStatementTotal = options.statedStatementTotal;
    onStatusUpdate = options.onStatusUpdate;
  } else {
    pdfOrText = options;
    generateLlm = legacyGenerateLlm;
    statedStatementTotal = legacyStatedTotal;
  }

  // 1. Text Extraction
  onStatusUpdate?.('Reading statement on-device…');
  const doc = await extractTextFromPdf(pdfOrText, fileName);

  if (!doc.fullText.trim()) {
    throw new Error('Could not extract readable text from the statement file. Please ensure the PDF is text-based and unencrypted.');
  }

  // 2. Deterministic Regex Parsing
  onStatusUpdate?.('Extracting transaction rows…');
  const rawTransactions = parseStatementText(doc.fullText);

  if (rawTransactions.length === 0) {
    return {
      transactions: [],
      totalDebit: 0,
      totalCredit: 0,
      netTotal: 0,
      uniqueMerchantsCount: 0,
      categorizedCount: 0,
      processingTimeMs: Date.now() - startTime,
      reconciled: false,
    };
  }

  // 3. Unique Merchants Count
  const uniqueMerchants = new Set(
    rawTransactions.map((tx) => normalizeMerchant(tx.description))
  );

  // 4. Categorize (LLM called only once per unique merchant)
  onStatusUpdate?.(`Categorizing ${uniqueMerchants.size} unique merchants with Gemma…`);
  const transactions: Transaction[] = await categorizeTransactions(
    rawTransactions,
    generateLlm
  );

  // 5. Totals & Reconciliation
  let totalDebit = 0;
  let totalCredit = 0;

  for (const tx of transactions) {
    if (tx.type === 'debit') {
      totalDebit += tx.amount;
    } else {
      totalCredit += tx.amount;
    }
  }

  totalDebit = Number(totalDebit.toFixed(2));
  totalCredit = Number(totalCredit.toFixed(2));
  const netTotal = Number((totalDebit - totalCredit).toFixed(2));

  const reconciled =
    statedStatementTotal !== undefined
      ? Math.abs(netTotal - statedStatementTotal) < 0.05
      : undefined;

  const durationMs = Date.now() - startTime;
  onStatusUpdate?.('Extraction complete!');

  return {
    transactions,
    totalDebit,
    totalCredit,
    netTotal,
    uniqueMerchantsCount: uniqueMerchants.size,
    categorizedCount: transactions.length,
    processingTimeMs: durationMs,
    reconciled,
  };
}
