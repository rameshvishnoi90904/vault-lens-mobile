import { extractTextFromPdf, SAMPLE_STATEMENTS } from '../services/pdfExtractor';

describe('pdfExtractor', () => {
  it('should extract plain text from string input', async () => {
    const text = '05/02/2024 WHOLE FOODS $50.00\n05/03/2024 UBER $15.00';
    const doc = await extractTextFromPdf(text, 'statement.txt');

    expect(doc.totalPages).toBe(1);
    expect(doc.fullText).toContain('WHOLE FOODS');
    expect(doc.fileName).toBe('statement.txt');
  });

  it('should have valid built-in sample credit card statements', () => {
    expect(SAMPLE_STATEMENTS.length).toBeGreaterThanOrEqual(3);
    for (const sample of SAMPLE_STATEMENTS) {
      expect(sample.id).toBeDefined();
      expect(sample.name).toBeDefined();
      expect(sample.bank).toBeDefined();
      expect(sample.text).toContain('2024');
      expect(sample.statedTotal).toBeGreaterThan(0);
    }
  });

  it('should handle empty input gracefully', async () => {
    const doc = await extractTextFromPdf('', 'empty.pdf');
    expect(doc.totalPages).toBe(0);
    expect(doc.fullText).toBe('');
  });
});
