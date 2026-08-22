import {
  RawParsedTransaction,
  Transaction,
  TransactionCategory,
  TRANSACTION_CATEGORIES,
} from '../types/gemma';

// In-memory cache for merchant categorizations across runs
export const merchantCategoryCache = new Map<string, TransactionCategory>();

// Fast heuristic fallback map for instant offline classification
const KEYWORD_CATEGORY_MAP: Record<string, TransactionCategory> = {
  uber: 'Transport',
  lyft: 'Transport',
  chevron: 'Transport',
  shell: 'Transport',
  mta: 'Transport',
  delta: 'Transport',
  airline: 'Transport',
  flight: 'Transport',
  subway: 'Dining',
  mcdonalds: 'Dining',
  starbucks: 'Dining',
  chipotle: 'Dining',
  sweetgreen: 'Dining',
  restaurant: 'Dining',
  cafe: 'Dining',
  coffee: 'Dining',
  burger: 'Dining',
  pizza: 'Dining',
  grocery: 'Groceries',
  trader: 'Groceries',
  kroger: 'Groceries',
  wholefoods: 'Groceries',
  whole: 'Groceries',
  safeway: 'Groceries',
  walmart: 'Groceries',
  market: 'Groceries',
  amazon: 'Shopping',
  target: 'Shopping',
  apple: 'Shopping',
  zara: 'Shopping',
  nike: 'Shopping',
  clothing: 'Shopping',
  store: 'Shopping',
  netflix: 'Entertainment',
  spotify: 'Entertainment',
  disney: 'Entertainment',
  cinema: 'Entertainment',
  movie: 'Entertainment',
  hulu: 'Entertainment',
  verizon: 'Bills',
  att: 'Bills',
  electric: 'Bills',
  utility: 'Bills',
  edison: 'Bills',
  insurance: 'Bills',
  wireless: 'Bills',
  pharmacy: 'Health',
  cvs: 'Health',
  walgreens: 'Health',
  hospital: 'Health',
  doctor: 'Health',
  clinic: 'Health',
  payment: 'Transfer',
  autopay: 'Transfer',
  transfer: 'Transfer',
};

/**
 * Normalizes merchant description for caching and classification.
 */
export function normalizeMerchant(desc: string): string {
  return desc
    .toUpperCase()
    .replace(/[*#]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Quick heuristic rule-based category guess.
 */
export function guessCategoryHeuristic(merchant: string): TransactionCategory {
  const lower = merchant.toLowerCase();
  for (const [kw, cat] of Object.entries(KEYWORD_CATEGORY_MAP)) {
    if (lower.includes(kw)) {
      return cat;
    }
  }
  return 'Other';
}

/**
 * Formats a concise prompt for Gemma to categorize a list of unique merchants.
 */
export function createCategorizationPrompt(uniqueMerchants: string[]): string {
  const categoryList = TRANSACTION_CATEGORIES.join(', ');
  const merchantList = uniqueMerchants.map((m, i) => `${i + 1}. ${m}`).join('\n');

  return `You are a financial transaction categorizer. Classify each merchant into exactly ONE category from this allowed list:
[${categoryList}]

Respond ONLY with each merchant number and its category in the format:
1. Category
2. Category

Merchants:
${merchantList}`;
}

/**
 * Parses Gemma LLM output into merchant-category mappings.
 */
export function parseModelCategoryResponse(
  response: string,
  merchants: string[]
): Map<string, TransactionCategory> {
  const result = new Map<string, TransactionCategory>();
  const lines = response.split('\n');

  for (const line of lines) {
    const match = /^\s*(\d+)[.):\s]+([A-Za-z]+)/.exec(line.trim());
    if (match) {
      const index = parseInt(match[1], 10) - 1;
      const rawCat = match[2].trim();
      const matchedCategory = TRANSACTION_CATEGORIES.find(
        (c) => c.toLowerCase() === rawCat.toLowerCase()
      );

      if (index >= 0 && index < merchants.length && matchedCategory) {
        result.set(merchants[index], matchedCategory);
      }
    }
  }

  // Fallback for any missing items
  for (const merchant of merchants) {
    if (!result.has(merchant)) {
      result.set(merchant, guessCategoryHeuristic(merchant));
    }
  }

  return result;
}

/**
 * Categorizes a list of raw transactions using on-device Gemma LLM
 * (deduping unique merchants to optimize inference speed and token usage).
 */
export async function categorizeTransactions(
  rawTransactions: RawParsedTransaction[],
  generateLlm?: (prompt: string) => Promise<string>
): Promise<Transaction[]> {
  // Step 1: Find unique normalized merchants
  const uniqueMerchants = Array.from(
    new Set(rawTransactions.map((tx) => normalizeMerchant(tx.description)))
  );

  // Step 2: Check cache
  const uncachedMerchants = uniqueMerchants.filter(
    (m) => !merchantCategoryCache.has(m)
  );

  // Step 3: Categorize uncached merchants via Gemma LLM if generator is provided
  if (uncachedMerchants.length > 0) {
    if (generateLlm) {
      try {
        const prompt = createCategorizationPrompt(uncachedMerchants);
        const modelOutput = await generateLlm(prompt);
        const categorizedMap = parseModelCategoryResponse(
          modelOutput,
          uncachedMerchants
        );

        for (const [merchant, category] of categorizedMap.entries()) {
          merchantCategoryCache.set(merchant, category);
        }
      } catch (err) {
        console.warn('[Categorizer] Gemma LLM inference fallback:', err);
        for (const merchant of uncachedMerchants) {
          merchantCategoryCache.set(merchant, guessCategoryHeuristic(merchant));
        }
      }
    } else {
      // Use heuristic fallback if LLM is not ready yet
      for (const merchant of uncachedMerchants) {
        merchantCategoryCache.set(merchant, guessCategoryHeuristic(merchant));
      }
    }
  }

  // Step 4: Map categories back to all raw transactions
  return rawTransactions.map((tx) => {
    const norm = normalizeMerchant(tx.description);
    const category = merchantCategoryCache.get(norm) ?? guessCategoryHeuristic(tx.description);
    return {
      date: tx.date,
      description: tx.description,
      amount: tx.amount,
      type: tx.type,
      category,
    };
  });
}
