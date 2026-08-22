import { evaluateDeviceMemory, MIN_RAM_FOR_LLM_GB, MIN_RAM_FOR_GEMMA_4B_GB } from '../utils/deviceCapability';

describe('deviceCapability', () => {
  it('should disable LLM on devices below 3GB RAM to prevent OS OOM kill', () => {
    const capability = evaluateDeviceMemory(2.5, 0.8);
    expect(capability.canRunLLM).toBe(false);
    expect(capability.recommendedModel).toBe('Gemma-3-1B');
    expect(capability.isHighEndDevice).toBe(false);
    expect(capability.reason).toContain('below the minimum required');
  });

  it('should recommend Gemma-3-1B for standard devices (3GB to 7.9GB RAM)', () => {
    const capability = evaluateDeviceMemory(6.0, 3.2);
    expect(capability.canRunLLM).toBe(true);
    expect(capability.recommendedModel).toBe('Gemma-3-1B');
    expect(capability.isHighEndDevice).toBe(false);
    expect(capability.totalMemoryGB).toBe(6.0);
  });

  it('should recommend Gemma-3-4B for high-end devices (>= 8GB RAM)', () => {
    const capability = evaluateDeviceMemory(8.0, 4.5);
    expect(capability.canRunLLM).toBe(true);
    expect(capability.recommendedModel).toBe('Gemma-3-4B');
    expect(capability.isHighEndDevice).toBe(true);
  });

  it('should handle boundary thresholds correctly', () => {
    const justBelowMin = evaluateDeviceMemory(2.99);
    expect(justBelowMin.canRunLLM).toBe(false);

    const exactlyMin = evaluateDeviceMemory(MIN_RAM_FOR_LLM_GB);
    expect(exactlyMin.canRunLLM).toBe(true);
    expect(exactlyMin.recommendedModel).toBe('Gemma-3-1B');

    const exactlyHighEnd = evaluateDeviceMemory(MIN_RAM_FOR_GEMMA_4B_GB);
    expect(exactlyHighEnd.canRunLLM).toBe(true);
    expect(exactlyHighEnd.recommendedModel).toBe('Gemma-3-4B');
  });
});
