export type GemmaModelId = 'Gemma-3-1B' | 'Gemma-3-4B';

export interface GemmaModelSources {
  model: string | number;
  tokenizer: string | number;
  tokenizerConfig?: string | number;
}

export interface GemmaModelConfig {
  id: GemmaModelId;
  name: string;
  parameterCount: '1B' | '4B';
  minRamRequiredGB: number;
  recommendedRamGB: number;
  sources: GemmaModelSources;
  description: string;
}

export interface DeviceCapability {
  canRunLLM: boolean;
  totalMemoryGB: number;
  freeMemoryGB?: number;
  recommendedModel: GemmaModelId;
  reason?: string;
  isHighEndDevice: boolean;
}

export interface LLMMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface InferenceMetrics {
  startTime?: number;
  endTime?: number;
  durationMs?: number;
  tokenCount?: number;
  tokensPerSecond?: number;
}

export interface UseGemmaOptions {
  modelId?: GemmaModelId;
  autoInit?: boolean;
}

export interface UseGemmaReturn {
  isReady: boolean;
  isDownloading: boolean;
  isGenerating: boolean;
  downloadProgress: number;
  response: string;
  error: string | null;
  selectedModel: GemmaModelConfig;
  hasCachedModel: boolean;
  metrics: InferenceMetrics;
  generate: (prompt: string | LLMMessage[]) => Promise<string>;
  interrupt: () => void;
  retry: () => Promise<void>;
  switchModel: (modelId: GemmaModelId) => void;
}

// ==========================================
// 7. Statement Extraction & Transaction Types
// ==========================================

export type TransactionType = 'debit' | 'credit';

export const TRANSACTION_CATEGORIES = [
  'Groceries',
  'Dining',
  'Transport',
  'Shopping',
  'Bills',
  'Entertainment',
  'Health',
  'Transfer',
  'Other',
] as const;

export type TransactionCategory = (typeof TRANSACTION_CATEGORIES)[number];

export interface RawParsedTransaction {
  date: string;
  description: string;
  amount: number;
  type: TransactionType;
  rawLine?: string;
}

export interface Transaction {
  date: string;
  description: string;
  amount: number;
  type: TransactionType;
  category: TransactionCategory | string;
}

export interface StatementExtractionResult {
  transactions: Transaction[];
  totalDebit: number;
  totalCredit: number;
  netTotal: number;
  uniqueMerchantsCount: number;
  categorizedCount: number;
  processingTimeMs: number;
  reconciled?: boolean;
}
