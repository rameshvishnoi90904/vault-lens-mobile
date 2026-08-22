import { processStatementPipeline } from '../services/transactionPipeline';
import { SAMPLE_STATEMENTS } from '../services/pdfExtractor';

describe('transactionPipeline', () => {
  it('should process Chase Sapphire statement end-to-end and reconcile totals', async () => {
    const chase = SAMPLE_STATEMENTS.find((s) => s.id === 'chase-sapphire')!;
    const mockGenerate = jest.fn().mockResolvedValue(`
      1. Groceries
      2. Transport
      3. Dining
      4. Shopping
      5. Entertainment
      6. Groceries
      7. Transport
      8. Dining
      9. Transfer
      10. Health
      11. Shopping
      12. Bills
      13. Entertainment
      14. Dining
      15. Transport
      16. Groceries
    `);

    const result = await processStatementPipeline({
      pdfOrText: chase.text,
      fileName: chase.name,
      generateLlm: mockGenerate,
      statedStatementTotal: chase.statedTotal,
    });

    expect(result.transactions.length).toBe(16);
    expect(result.totalCredit).toBe(250.00);
    expect(result.totalDebit).toBe(722.97);
    expect(result.netTotal).toBe(472.97);
    expect(result.reconciled).toBe(true);
    expect(result.uniqueMerchantsCount).toBeGreaterThan(0);
  });

  it('should handle statements with zero matching transactions gracefully', async () => {
    const nonStatement = 'This is a random text document without any financial lines.';
    const result = await processStatementPipeline({
      pdfOrText: nonStatement,
      fileName: 'random.txt',
    });

    expect(result.transactions).toHaveLength(0);
    expect(result.totalDebit).toBe(0);
    expect(result.totalCredit).toBe(0);
    expect(result.reconciled).toBe(false);
  });
});
