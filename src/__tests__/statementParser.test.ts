import { parseTransactionLine, parseStatementText } from '../services/statementParser';

describe('statementParser', () => {
  describe('parseTransactionLine', () => {
    it('should parse standard date with description and amount (debit)', () => {
      const line = '05/02/2024 WHOLE FOODS MARKET $84.50';
      const result = parseTransactionLine(line);
      expect(result).not.toBeNull();
      expect(result?.date).toBe('05/02/2024');
      expect(result?.description).toBe('WHOLE FOODS MARKET');
      expect(result?.amount).toBe(84.50);
      expect(result?.type).toBe('debit');
    });

    it('should parse DR suffix as debit', () => {
      const line = '05/03/2024 UBER *TRIP 10.50 DR';
      const result = parseTransactionLine(line);
      expect(result).not.toBeNull();
      expect(result?.date).toBe('05/03/2024');
      expect(result?.description).toBe('UBER *TRIP');
      expect(result?.amount).toBe(10.50);
      expect(result?.type).toBe('debit');
    });

    it('should parse CR suffix as credit', () => {
      const line = '05/15/2024 AUTOMATIC PAYMENT - THANK YOU 250.00 CR';
      const result = parseTransactionLine(line);
      expect(result).not.toBeNull();
      expect(result?.date).toBe('05/15/2024');
      expect(result?.description).toBe('AUTOMATIC PAYMENT - THANK YOU');
      expect(result?.amount).toBe(250.00);
      expect(result?.type).toBe('credit');
    });

    it('should parse DD-MMM-YYYY format (Amex style)', () => {
      const line = '03-May-2024 SWEETGREEN SALAD $16.50';
      const result = parseTransactionLine(line);
      expect(result).not.toBeNull();
      expect(result?.date).toBe('03-May-2024');
      expect(result?.description).toBe('SWEETGREEN SALAD');
      expect(result?.amount).toBe(16.50);
      expect(result?.type).toBe('debit');
    });

    it('should parse negative payment lines as credit', () => {
      const line = '02-May-2024 AUTOPAY PAYMENT RECEIVED - THANK YOU -$500.00';
      const result = parseTransactionLine(line);
      expect(result).not.toBeNull();
      expect(result?.date).toBe('02-May-2024');
      expect(result?.description).toBe('AUTOPAY PAYMENT RECEIVED - THANK YOU');
      expect(result?.amount).toBe(500.00);
      expect(result?.type).toBe('credit');
    });

    it('should parse YYYY-MM-DD format (Citi style)', () => {
      const line = '2024-05-03 KROGER GROCERY +64.20';
      const result = parseTransactionLine(line);
      expect(result).not.toBeNull();
      expect(result?.date).toBe('2024-05-03');
      expect(result?.description).toBe('KROGER GROCERY');
      expect(result?.amount).toBe(64.20);
      expect(result?.type).toBe('debit');
    });

    it('should ignore summary header lines', () => {
      expect(parseTransactionLine('Previous Balance: $0.00')).toBeNull();
      expect(parseTransactionLine('Purchases: $712.47')).toBeNull();
      expect(parseTransactionLine('New Balance: $462.47')).toBeNull();
      expect(parseTransactionLine('ACCOUNT SUMMARY')).toBeNull();
      expect(parseTransactionLine('PAGE 1 OF 3')).toBeNull();
      expect(parseTransactionLine('')).toBeNull();
    });
  });

  describe('parseStatementText', () => {
    it('should parse full multi-line statement text into raw transaction list', () => {
      const statement = `
        CHASE SAPPHIRE PREFERRED
        05/02/2024 WHOLE FOODS MARKET $84.50
        05/03/2024 UBER *TRIP 10.50 DR
        05/15/2024 AUTOMATIC PAYMENT - THANK YOU 250.00 CR
      `;
      const transactions = parseStatementText(statement);
      expect(transactions).toHaveLength(3);
      expect(transactions[0].amount).toBe(84.50);
      expect(transactions[1].amount).toBe(10.50);
      expect(transactions[2].amount).toBe(250.00);
      expect(transactions[2].type).toBe('credit');
    });
  });
});
