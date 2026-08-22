import { GEMMA_CONFIGS } from '../hooks/useGemma';

describe('Gemma Model Configurations', () => {
  it('should have valid configuration for Gemma-3-1B', () => {
    const config = GEMMA_CONFIGS['Gemma-3-1B'];
    expect(config).toBeDefined();
    expect(config.id).toBe('Gemma-3-1B');
    expect(config.parameterCount).toBe('1B');
    expect(config.minRamRequiredGB).toBe(3.0);
    expect(config.sources.model).toBeDefined();
    expect(config.sources.tokenizer).toBeDefined();
  });

  it('should have valid configuration for Gemma-3-4B', () => {
    const config = GEMMA_CONFIGS['Gemma-3-4B'];
    expect(config).toBeDefined();
    expect(config.id).toBe('Gemma-3-4B');
    expect(config.parameterCount).toBe('4B');
    expect(config.minRamRequiredGB).toBe(8.0);
    expect(config.sources.model).toBeDefined();
    expect(config.sources.tokenizer).toBeDefined();
  });
});
