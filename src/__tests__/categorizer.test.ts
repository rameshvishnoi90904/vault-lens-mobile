import {
  normalizeMerchant,
  guessCategoryHeuristic,
  createCategorizationPrompt,
  parseModelCategoryResponse,
  categorizeTransactions,
  merchantCategoryCache,
} from '../services/categorizer';
import { RawParsedTransaction } from '../types/gemma';

describe('categorizer', () => {
  beforeEach(() => {
    merchantCategoryCache.clear();
  });

  describe('normalizeMerchant', () => {
    it('should uppercase and strip special characters', () => {
      expect(normalizeMerchant('Uber *Trip')).toBe('UBER TRIP');
      expect(normalizeMerchant('AMAZON.COM*MB928')).toBe('AMAZON.COM MB928');
    });
  });

  describe('guessCategoryHeuristic', () => {
    it('should classify known merchant keywords accurately', () => {
      expect(guessCategoryHeuristic('UBER TRIP')).toBe('Transport');
      expect(guessCategoryHeuristic('WHOLE FOODS MARKET')).toBe('Groceries');
      expect(guessCategoryHeuristic('STARBUCKS COFFEE')).toBe('Dining');
      expect(guessCategoryHeuristic('NETFLIX.COM')).toBe('Entertainment');
      expect(guessCategoryHeuristic('CON EDISON ELECTRIC')).toBe('Bills');
      expect(guessCategoryHeuristic('CVS PHARMACY')).toBe('Health');
      expect(guessCategoryHeuristic('UNKNOWN MERCHANT')).toBe('Other');
    });
  });

  describe('createCategorizationPrompt', () => {
    it('should create prompt containing unique merchants and allowed category list', () => {
      const prompt = createCategorizationPrompt(['UBER', 'WHOLE FOODS']);
      expect(prompt).toContain('Groceries');
      expect(prompt).toContain('1. UBER');
      expect(prompt).toContain('2. WHOLE FOODS');
    });
  });

  describe('parseModelCategoryResponse', () => {
    it('should parse numbered model responses into category map', () => {
      const modelOutput = '1. Transport\n2. Groceries';
      const merchants = ['UBER', 'WHOLE FOODS'];
      const map = parseModelCategoryResponse(modelOutput, merchants);

      expect(map.get('UBER')).toBe('Transport');
      expect(map.get('WHOLE FOODS')).toBe('Groceries');
    });

    it('should fallback to heuristic for unparseable entries', () => {
      const modelOutput = '1. Transport\n2. InvalidCategoryName';
      const merchants = ['UBER', 'SAFEWAY GROCERY'];
      const map = parseModelCategoryResponse(modelOutput, merchants);

      expect(map.get('UBER')).toBe('Transport');
      expect(map.get('SAFEWAY GROCERY')).toBe('Groceries');
    });
  });

  describe('categorizeTransactions', () => {
    it('should deduplicate unique merchants before calling LLM generator', async () => {
      const rawTx: RawParsedTransaction[] = [
        { date: '05/01/2024', description: 'UBER *TRIP', amount: 10.0, type: 'debit' },
        { date: '05/02/2024', description: 'UBER *TRIP', amount: 15.0, type: 'debit' },
        { date: '05/03/2024', description: 'WHOLE FOODS', amount: 50.0, type: 'debit' },
      ];

      const mockGenerate = jest.fn().mockResolvedValue('1. Transport\n2. Groceries');

      const result = await categorizeTransactions(rawTx, mockGenerate);

      expect(mockGenerate).toHaveBeenCalledTimes(1);
      expect(result).toHaveLength(3);
      expect(result[0].category).toBe('Transport');
      expect(result[1].category).toBe('Transport');
      expect(result[2].category).toBe('Groceries');
    });
  });
});
