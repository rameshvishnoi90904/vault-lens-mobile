import DeviceInfo from 'react-native-device-info';
import { DeviceCapability, GemmaModelId } from '../types/gemma';

// Memory thresholds in Gigabytes
export const MIN_RAM_FOR_LLM_GB = 3.0; // Below 3GB RAM: disabled to prevent OS OOM kills
export const MIN_RAM_FOR_GEMMA_4B_GB = 8.0; // 8GB+ RAM required for Gemma-3-4B

/**
 * Checks the device's hardware memory to determine if on-device LLM inference
 * is safe, and selects the optimal Gemma model variant.
 */
export async function checkDeviceCapability(): Promise<DeviceCapability> {
  console.log('[DeviceCapability] Querying device physical RAM information...');
  try {
    const totalMemoryBytes = await DeviceInfo.getTotalMemory();
    const totalMemoryGB = totalMemoryBytes / (1024 * 1024 * 1024);
    console.log(`[DeviceCapability] Detected total memory: ${totalMemoryGB.toFixed(2)} GB (${totalMemoryBytes} bytes)`);

    let freeMemoryGB: number | undefined;
    try {
      // Best-effort check on platforms supporting free memory querying
      const usedMemoryBytes = await DeviceInfo.getUsedMemory();
      const freeMemoryBytes = totalMemoryBytes - usedMemoryBytes;
      freeMemoryGB = Math.max(0, freeMemoryBytes / (1024 * 1024 * 1024));
      console.log(`[DeviceCapability] Detected free memory: ${freeMemoryGB.toFixed(2)} GB`);
    } catch {
      // Non-critical if getUsedMemory is unsupported on current platform
      console.log('[DeviceCapability] getUsedMemory not supported or failed (non-critical).');
      freeMemoryGB = undefined;
    }

    const evaluation = evaluateDeviceMemory(totalMemoryGB, freeMemoryGB);
    console.log('[DeviceCapability] Memory evaluation result:', JSON.stringify(evaluation));
    return evaluation;
  } catch (error) {
    console.warn('[DeviceCapability] Failed to query device memory info:', error);
    // Graceful fallback to default safe 1B configuration if check fails
    const fallback: DeviceCapability = {
      canRunLLM: true,
      totalMemoryGB: 4.0,
      recommendedModel: 'Gemma-3-1B',
      reason: 'Could not query exact device memory; defaulting to Gemma-3-1B.',
      isHighEndDevice: false,
    };
    console.log('[DeviceCapability] Using fallback capability:', JSON.stringify(fallback));
    return fallback;
  }
}

/**
 * Pure evaluation function for deterministic testing and gating.
 */
export function evaluateDeviceMemory(
  totalMemoryGB: number,
  freeMemoryGB?: number
): DeviceCapability {
  // Device does not meet minimum RAM requirement for on-device inference
  if (totalMemoryGB < MIN_RAM_FOR_LLM_GB) {
    return {
      canRunLLM: false,
      totalMemoryGB: Number(totalMemoryGB.toFixed(2)),
      freeMemoryGB: freeMemoryGB ? Number(freeMemoryGB.toFixed(2)) : undefined,
      recommendedModel: 'Gemma-3-1B',
      reason: `Device RAM (${totalMemoryGB.toFixed(1)}GB) is below the minimum required ${MIN_RAM_FOR_LLM_GB}GB for on-device LLM inference. Feature disabled to avoid app termination.`,
      isHighEndDevice: false,
    };
  }

  // Device has 8GB+ RAM: can run Gemma-3-4B
  if (totalMemoryGB >= MIN_RAM_FOR_GEMMA_4B_GB) {
    return {
      canRunLLM: true,
      totalMemoryGB: Number(totalMemoryGB.toFixed(2)),
      freeMemoryGB: freeMemoryGB ? Number(freeMemoryGB.toFixed(2)) : undefined,
      recommendedModel: 'Gemma-3-4B',
      reason: `High-performance device detected (${totalMemoryGB.toFixed(1)}GB RAM). Gemma-3-4B is enabled.`,
      isHighEndDevice: true,
    };
  }

  // Mid-range device (3GB - 7.9GB RAM): safe default to Gemma-3-1B
  return {
    canRunLLM: true,
    totalMemoryGB: Number(totalMemoryGB.toFixed(2)),
    freeMemoryGB: freeMemoryGB ? Number(freeMemoryGB.toFixed(2)) : undefined,
    recommendedModel: 'Gemma-3-1B',
    reason: `Standard mobile device detected (${totalMemoryGB.toFixed(1)}GB RAM). Gemma-3-1B selected for optimal performance without OOM risk.`,
    isHighEndDevice: false,
  };
}
