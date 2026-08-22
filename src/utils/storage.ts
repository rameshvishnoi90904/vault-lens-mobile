import AsyncStorage from '@react-native-async-storage/async-storage';
import { GemmaModelId } from '../types/gemma';

const CACHE_PREFIX = '@vaultlens_model_cached_';

export async function isModelCached(modelId: GemmaModelId): Promise<boolean> {
  try {
    const value = await AsyncStorage.getItem(`${CACHE_PREFIX}${modelId}`);
    return value === 'true';
  } catch (error) {
    console.warn('[Storage] Error reading model cache status:', error);
    return false;
  }
}

export async function setModelCached(modelId: GemmaModelId, cached: boolean = true): Promise<void> {
  try {
    await AsyncStorage.setItem(`${CACHE_PREFIX}${modelId}`, cached ? 'true' : 'false');
  } catch (error) {
    console.warn('[Storage] Error setting model cache status:', error);
  }
}
