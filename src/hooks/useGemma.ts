import { useState, useEffect, useRef, useCallback } from 'react';
import {
  useLLM,
  GEMMA4_E2B_XNNPACK_MODEL,
  GEMMA4_E2B_MLX_MODEL,
  GEMMA4_E2B_TOKENIZER,
  GEMMA4_E2B_TOKENIZER_CONFIG,
} from 'react-native-executorch';
import {
  GemmaModelConfig,
  GemmaModelId,
  InferenceMetrics,
  LLMMessage,
  UseGemmaOptions,
  UseGemmaReturn,
} from '../types/gemma';
import { isModelCached, setModelCached } from '../utils/storage';

export const GEMMA_CONFIGS: Record<GemmaModelId, GemmaModelConfig> = {
  'Gemma-3-1B': {
    id: 'Gemma-3-1B',
    name: 'Gemma 3 (1B)',
    parameterCount: '1B',
    minRamRequiredGB: 3.0,
    recommendedRamGB: 4.0,
    sources: {
      model: GEMMA4_E2B_XNNPACK_MODEL ?? 'https://huggingface.co/software-mansion/react-native-executorch-gemma-4/resolve/v0.9.0/e2b/xnnpack/gemma_4_e2b_xnnpack_8da4w.pte',
      tokenizer: GEMMA4_E2B_TOKENIZER ?? 'https://huggingface.co/software-mansion/react-native-executorch-gemma-4/resolve/v0.9.0/e2b/tokenizer.json',
      tokenizerConfig: GEMMA4_E2B_TOKENIZER_CONFIG ?? 'https://huggingface.co/software-mansion/react-native-executorch-gemma-4/resolve/v0.9.0/e2b/tokenizer_config.json',
    },
    description: 'Fast, lightweight on-device LLM optimized for mobile CPUs/NPUs.',
  },
  'Gemma-3-4B': {
    id: 'Gemma-3-4B',
    name: 'Gemma 3 (4B)',
    parameterCount: '4B',
    minRamRequiredGB: 8.0,
    recommendedRamGB: 8.0,
    sources: {
      model: GEMMA4_E2B_MLX_MODEL ?? 'https://huggingface.co/software-mansion/react-native-executorch-gemma-4/resolve/v0.9.0/e2b/mlx/gemma4_e2b_mlx_int4.pte',
      tokenizer: GEMMA4_E2B_TOKENIZER ?? 'https://huggingface.co/software-mansion/react-native-executorch-gemma-4/resolve/v0.9.0/e2b/tokenizer.json',
      tokenizerConfig: GEMMA4_E2B_TOKENIZER_CONFIG ?? 'https://huggingface.co/software-mansion/react-native-executorch-gemma-4/resolve/v0.9.0/e2b/tokenizer_config.json',
    },
    description: 'Higher reasoning capacity model for high-end devices (8GB+ RAM).',
  },
};

export function useGemma(options: UseGemmaOptions = {}): UseGemmaReturn {
  const [selectedModelId, setSelectedModelId] = useState<GemmaModelId>(
    options.modelId ?? 'Gemma-3-1B'
  );
  const selectedModel = GEMMA_CONFIGS[selectedModelId];

  const [hasCachedModel, setHasCachedModel] = useState<boolean>(false);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [customError, setCustomError] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<InferenceMetrics>({});
  const [, setRetryNonce] = useState<number>(0);

  // Initialize native ExecuTorch LLM hook
  console.log(`[useGemma] Initializing useLLM for model: ${selectedModelId}`);
  console.log(`[useGemma] Model source URL: ${selectedModel.sources.model}`);
  
  const llm = useLLM({
    model: {
      modelName: 'gemma4-e2b',
      modelSource: selectedModel.sources.model as any,
      tokenizerSource: selectedModel.sources.tokenizer as any,
      tokenizerConfigSource: selectedModel.sources.tokenizerConfig as any,
    },
  });

  const isMountedRef = useRef<boolean>(true);
  const startTimeRef = useRef<number>(0);
  const lastLoggedProgressRef = useRef<number>(-1);

  // Log state updates from native ExecuTorch hook
  useEffect(() => {
    console.log(`[useGemma] State change -> isReady: ${Boolean(llm?.isReady)}, downloadProgress: ${llm?.downloadProgress}, error: ${llm?.error || 'none'}`);
  }, [llm?.isReady, llm?.downloadProgress, llm?.error]);

  // Log download progress at intervals
  useEffect(() => {
    if (typeof llm?.downloadProgress === 'number' && llm.downloadProgress > 0 && llm.downloadProgress < 1) {
      const pct = Math.round(llm.downloadProgress * 100);
      if (pct !== lastLoggedProgressRef.current && pct % 10 === 0) {
        lastLoggedProgressRef.current = pct;
        console.log(`[useGemma] Model weight download progress: ${pct}%`);
      }
    }
  }, [llm?.downloadProgress]);

  // Check if model was previously cached locally
  useEffect(() => {
    isMountedRef.current = true;
    console.log(`[useGemma] Checking local storage cache status for ${selectedModelId}...`);
    isModelCached(selectedModelId).then((cached) => {
      if (isMountedRef.current) {
        console.log(`[useGemma] Local cache status for ${selectedModelId}: ${cached ? 'CACHED' : 'NOT CACHED'}`);
        setHasCachedModel(cached);
      }
    });

    return () => {
      isMountedRef.current = false;
      // Interrupt active generation on unmount/screen transition
      if (llm?.interrupt) {
        try {
          console.log('[useGemma] Cleanup: interrupting active generation.');
          llm.interrupt();
        } catch {
          // ignore cleanup errors
        }
      }
    };
  }, [selectedModelId, llm]);

  // When model is ready, flag it as cached
  useEffect(() => {
    if (llm?.isReady) {
      console.log(`[useGemma] Model ${selectedModelId} is READY for on-device inference.`);
      if (!hasCachedModel) {
        setModelCached(selectedModelId, true);
        setHasCachedModel(true);
        console.log(`[useGemma] Stored cached flag for ${selectedModelId}.`);
      }
    }
  }, [llm?.isReady, selectedModelId, hasCachedModel]);

  // Monitor generation state & calculate metrics
  useEffect(() => {
    if (llm?.response && isGenerating) {
      const now = Date.now();
      const durationMs = Math.max(1, now - (startTimeRef.current || now));
      const words = llm.response.trim().split(/\s+/).filter(Boolean);
      const tokenCount = Math.round(words.length * 1.3);
      const tokensPerSecond = Number((tokenCount / (durationMs / 1000)).toFixed(1));

      setMetrics({
        startTime: startTimeRef.current,
        endTime: now,
        durationMs,
        tokenCount,
        tokensPerSecond,
      });
    }
  }, [llm?.response, isGenerating]);

  // Generate inference handler
  const generate = useCallback(
    async (input: string | LLMMessage[]): Promise<string> => {
      if (!llm?.isReady) {
        const errMsg = 'Gemma model is not initialized yet.';
        setCustomError(errMsg);
        throw new Error(errMsg);
      }

      setCustomError(null);
      setIsGenerating(true);
      startTimeRef.current = Date.now();

      try {
        let promptMessages: any[];
        if (typeof input === 'string') {
          promptMessages = [{ role: 'user', content: input }];
        } else {
          promptMessages = input;
        }

        const result = await llm.generate(promptMessages);
        const endTime = Date.now();
        const durationMs = Math.max(1, endTime - startTimeRef.current);
        const words = (result || llm.response || '').trim().split(/\s+/).filter(Boolean);
        const tokenCount = Math.round(words.length * 1.3);
        const tokensPerSecond = Number((tokenCount / (durationMs / 1000)).toFixed(1));

        setMetrics({
          startTime: startTimeRef.current,
          endTime,
          durationMs,
          tokenCount,
          tokensPerSecond,
        });

        setIsGenerating(false);
        return result || llm.response || '';
      } catch (err: any) {
        setIsGenerating(false);
        const errMessage = err?.message || 'Error during Gemma on-device inference';
        setCustomError(errMessage);
        throw err;
      }
    },
    [llm]
  );

  // Interrupt handler
  const interrupt = useCallback(() => {
    if (llm?.interrupt) {
      try {
        llm.interrupt();
      } catch (err) {
        console.warn('[useGemma] Error interrupting generation:', err);
      }
    }
    setIsGenerating(false);
  }, [llm]);

  // Retry / Reload handler
  const retry = useCallback(async () => {
    setCustomError(null);
    setRetryNonce((prev) => prev + 1);
  }, []);

  // Switch between 1B and 4B model
  const switchModel = useCallback(
    (modelId: GemmaModelId) => {
      if (modelId !== selectedModelId) {
        if (llm?.interrupt) {
          try {
            llm.interrupt();
          } catch {}
        }
        setSelectedModelId(modelId);
        setCustomError(null);
        setIsGenerating(false);
      }
    },
    [selectedModelId, llm]
  );

  const activeError = customError || (llm?.error ? String(llm.error) : null);
  const downloadProgress = typeof llm?.downloadProgress === 'number' ? llm.downloadProgress : 0;
  const isDownloading = !llm?.isReady && downloadProgress > 0 && downloadProgress < 1;

  return {
    isReady: Boolean(llm?.isReady),
    isDownloading,
    isGenerating,
    downloadProgress,
    response: llm?.response ?? '',
    error: activeError,
    selectedModel,
    hasCachedModel,
    metrics,
    generate,
    interrupt,
    retry,
    switchModel,
  };
}
