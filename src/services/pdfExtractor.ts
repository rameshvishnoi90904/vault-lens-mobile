import { File as ExpoFile } from 'expo-file-system';
import * as LegacyFileSystem from 'expo-file-system/legacy';

/**
 * PDF Text Extraction Service (Pure On-Device)
 * Pulls raw text streams per page from text-based credit card PDF statements.
 */

export interface ExtractedPdfPage {
  pageNumber: number;
  text: string;
}

export interface ExtractedPdfDocument {
  totalPages: number;
  fullText: string;
  pages: ExtractedPdfPage[];
  fileName?: string;
}

/**
 * Extracts plain text lines from raw PDF text content, file URI, or byte buffer.
 * In a native environment, this reads text streams without sending data off-device.
 */
export async function extractTextFromPdf(
  pdfInput: string | ArrayBuffer,
  fileName?: string
): Promise<ExtractedPdfDocument> {
  // If input is a file URI (e.g. file:// or content://)
  if (typeof pdfInput === 'string' && (pdfInput.startsWith('file://') || pdfInput.startsWith('content://') || pdfInput.startsWith('/'))) {
    try {
      const file = new ExpoFile(pdfInput);
      const text = await file.text();
      return parseRawPdfText(text, fileName);
    } catch (readErr) {
      try {
        const legacyContent = await LegacyFileSystem.readAsStringAsync(pdfInput, {
          encoding: LegacyFileSystem.EncodingType.UTF8,
        });
        return parseRawPdfText(legacyContent, fileName);
      } catch (err) {
        throw new Error(`Failed to read PDF file on-device: ${(err as Error)?.message || 'Unknown error'}`);
      }
    }
  }

  // If input is raw text string
  if (typeof pdfInput === 'string') {
    return parseRawPdfText(pdfInput, fileName);
  }

  // Handle ArrayBuffer / byte stream
  const decoder = new TextDecoder('utf-8');
  const decoded = decoder.decode(pdfInput);
  return parseRawPdfText(decoded, fileName);
}

/**
 * Parses raw text or PDF stream markers (BT...ET / Tj / TJ) into lines.
 */
function parseRawPdfText(rawText: string, fileName?: string): ExtractedPdfDocument {
  if (!rawText || !rawText.trim()) {
    return {
      totalPages: 0,
      fullText: '',
      pages: [],
      fileName,
    };
  }

  // Check if string contains standard PDF text object blocks (BT ... ET)
  const textMatches: string[] = [];
  const textBlockRegex = /BT[\s\S]*?ET/g;
  let match: RegExpExecArray | null;

  while ((match = textBlockRegex.exec(rawText)) !== null) {
    // Extract strings inside parentheses (Tj / TJ operators)
    const stringMatches = match[0].match(/\((.*?)\)/g);
    if (stringMatches) {
      const pageText = stringMatches
        .map((s) => s.slice(1, -1).replace(/\\([()\\])/g, '$1'))
        .join(' ');
      textMatches.push(pageText);
    }
  }

  let fullText: string;
  if (textMatches.length > 0) {
    fullText = textMatches.join('\n');
  } else {
    // Standard text or already extracted plain statement text
    const lines = rawText.split(/\r?\n/);
    fullText = lines.map((l) => l.trim()).filter(Boolean).join('\n');
  }

  return {
    totalPages: 1,
    fullText,
    pages: [{ pageNumber: 1, text: fullText }],
    fileName,
  };
}

/**
 * Built-in Sample Credit Card Statements for Instant Testing
 */
export const SAMPLE_STATEMENTS: { id: string; name: string; bank: string; text: string; statedTotal: number }[] = [
  {
    id: 'chase-sapphire',
    name: 'Chase Sapphire Preferred Statement',
    bank: 'Chase Bank',
    statedTotal: 472.97,
    text: `CHASE SAPPHIRE PREFERRED®
ACCOUNT SUMMARY
Previous Balance: $0.00
Payment, Credits: $250.00 CR
Purchases: $722.97
New Balance: $472.97

TRANSACTIONS
05/02/2024 WHOLE FOODS MARKET $84.50
05/03/2024 UBER *TRIP 10.50 DR
05/04/2024 STARBUCKS COFFEE #1042 $6.75
05/06/2024 AMAZON.COM*MB928 $142.30
05/08/2024 NETFLIX.COM $15.99
05/10/2024 TRADER JOE'S #524 $52.18
05/12/2024 SHELL OIL 10029 $45.00
05/14/2024 CHIPOTLE ONLINE $18.25
05/15/2024 AUTOMATIC PAYMENT - THANK YOU 250.00 CR
05/18/2024 CVS/PHARMACY #0412 $28.40
05/20/2024 TARGET STORE T-1204 $98.60
05/22/2024 CON EDISON ELECTRIC $120.00
05/25/2024 SPOTIFY USA $10.99
05/28/2024 UBER *EATS 34.50 DR
05/30/2024 LYFT *RIDE 17.50 DR
05/31/2024 WALMART SUPERCENTER $37.51`,
  },
  {
    id: 'amex-gold',
    name: 'American Express Gold Card Statement',
    bank: 'American Express',
    statedTotal: 312.80,
    text: `AMERICAN EXPRESS GOLD CARD
Statement Closing Date: 15-May-2024

Payments and Credits:
02-May-2024 AUTOPAY PAYMENT RECEIVED - THANK YOU -$500.00

New Charges:
03-May-2024 SWEETGREEN SALAD $16.50
05-May-2024 DELTA AIR LINES $340.00
07-May-2024 UBER *TRIP $24.80
09-May-2024 SAFEWAY GROCERY STORE $95.20
11-May-2024 APPLE.COM/BILL $4.99
12-May-2024 BLUE BOTTLE COFFEE $8.75
14-May-2024 AT&T MOBILITY BILL $85.00
15-May-2024 ZARA CLOTHING STORE $237.56`,
  },
  {
    id: 'citi-double-cash',
    name: 'Citi Double Cash Statement',
    bank: 'Citi',
    statedTotal: 189.15,
    text: `Citi® Double Cash Card
Billing Period: 2024-05-01 to 2024-05-31

Transaction Details:
2024-05-03 KROGER GROCERY +64.20
2024-05-05 MTA METROCARD +32.00
2024-05-08 MCDONALDS #2910 +14.50
2024-05-12 WALGREENS PHARMACY +18.45
2024-05-18 PAYMENT RECEIVED - ONLINE -100.00
2024-05-22 VERIZON WIRELESS +60.00
2024-05-25 DISNEY PLUS +13.99
2024-05-28 NIKE STORE +86.01`,
  },
];
