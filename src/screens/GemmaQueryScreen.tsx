import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  SafeAreaView,
  StatusBar,
  Platform,
} from 'react-native';
import { useGemma } from '../hooks/useGemma';
import { checkDeviceCapability } from '../utils/deviceCapability';
import { DeviceCapability, GemmaModelId } from '../types/gemma';

const SAMPLE_PROMPTS = [
  'What is 25 × 14? Explain the quick mental math.',
  'Why is on-device AI superior for privacy?',
  'Explain quantum computing in two concise sentences.',
];

export function GemmaQueryScreen() {
  const [capability, setCapability] = useState<DeviceCapability | null>(null);
  const [checkingCapability, setCheckingCapability] = useState<boolean>(true);
  const [prompt, setPrompt] = useState<string>(SAMPLE_PROMPTS[0]);
  const [queryCompleted, setQueryCompleted] = useState<boolean>(false);
  const [lastPrompt, setLastPrompt] = useState<string>('');

  // Device capability check on mount
  useEffect(() => {
    let isMounted = true;
    async function evaluateDevice() {
      setCheckingCapability(true);
      const cap = await checkDeviceCapability();
      if (isMounted) {
        setCapability(cap);
        setCheckingCapability(false);
      }
    }
    evaluateDevice();
    return () => {
      isMounted = false;
    };
  }, []);

  const recommendedModel: GemmaModelId = capability?.recommendedModel ?? 'Gemma-3-1B';
  const gemma = useGemma({ modelId: recommendedModel });

  // Handle Query Submission
  const handleRunQuery = useCallback(async () => {
    if (!prompt.trim() || !gemma.isReady || gemma.isGenerating) return;

    setQueryCompleted(false);
    setLastPrompt(prompt);

    try {
      await gemma.generate(prompt);
      setQueryCompleted(true);
    } catch (err) {
      console.warn('[GemmaQueryScreen] Inference failed:', err);
      setQueryCompleted(false);
    }
  }, [prompt, gemma]);

  // Handle Interruption
  const handleInterrupt = useCallback(() => {
    gemma.interrupt();
    setQueryCompleted(false);
  }, [gemma]);

  // Render Low RAM Gate Screen
  if (capability && !capability.canRunLLM) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
        <View style={styles.errorCard}>
          <Text style={styles.errorIcon}>⚠️</Text>
          <Text style={styles.cardTitle}>Device RAM Below Minimum</Text>
          <Text style={styles.cardDescription}>
            {capability.reason ||
              'Your device does not meet the minimum memory requirement for on-device Gemma LLM inference.'}
          </Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Detected RAM:</Text>
            <Text style={styles.infoValue}>{capability.totalMemoryGB} GB</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Required RAM:</Text>
            <Text style={styles.infoValue}>3.0 GB+</Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.appTitle}>VaultLens Gemma</Text>
            <Text style={styles.subTitle}>100% On-Device Local LLM</Text>
          </View>
          <View style={styles.badgeContainer}>
            <View style={styles.statusDot} />
            <Text style={styles.badgeText}>{gemma.selectedModel.name}</Text>
          </View>
        </View>

        {/* Model Status & Progress Card */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardSectionLabel}>MODEL RUNTIME STATUS</Text>
            {gemma.hasCachedModel && (
              <View style={styles.cachedPill}>
                <Text style={styles.cachedPillText}>Cached Locally</Text>
              </View>
            )}
          </View>

          {checkingCapability ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color="#38bdf8" />
              <Text style={styles.statusText}>Checking device capabilities...</Text>
            </View>
          ) : !gemma.isReady ? (
            <View style={styles.modelLoadingBox}>
              <View style={styles.progressHeader}>
                <Text style={styles.statusText}>
                  {gemma.isDownloading ? 'Downloading Model Weights...' : 'Initializing ExecuTorch Runtime...'}
                </Text>
                <Text style={styles.percentText}>
                  {gemma.downloadProgress > 0 ? `${Math.round(gemma.downloadProgress * 100)}%` : 'Loading'}
                </Text>
              </View>
              <View style={styles.progressBarBackground}>
                <View
                  style={[
                    styles.progressBarFill,
                    {
                      width: `${Math.max(5, Math.round((gemma.downloadProgress || 0.1) * 100))}%`,
                    },
                  ]}
                />
              </View>
              <Text style={styles.captionText}>
                Weights are loaded directly into memory via ExecuTorch. No internet is required after initial cache.
              </Text>
            </View>
          ) : (
            <View style={styles.readyRow}>
              <Text style={styles.readyIcon}>🟢</Text>
              <View style={styles.readyTextContainer}>
                <Text style={styles.readyTitle}>Model Ready for On-Device Inference</Text>
                <Text style={styles.readySub}>
                  Zero cloud latency • Total offline privacy • ExecuTorch ARM64
                </Text>
              </View>
            </View>
          )}

          {/* Model Switcher if high-end device */}
          {capability?.isHighEndDevice && gemma.isReady && (
            <View style={styles.modelToggleRow}>
              <TouchableOpacity
                style={[
                  styles.toggleBtn,
                  gemma.selectedModel.id === 'Gemma-3-1B' && styles.toggleBtnActive,
                ]}
                onPress={() => gemma.switchModel('Gemma-3-1B')}
              >
                <Text
                  style={[
                    styles.toggleBtnText,
                    gemma.selectedModel.id === 'Gemma-3-1B' && styles.toggleBtnTextActive,
                  ]}
                >
                  Gemma 3 1B (Fast)
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.toggleBtn,
                  gemma.selectedModel.id === 'Gemma-3-4B' && styles.toggleBtnActive,
                ]}
                onPress={() => gemma.switchModel('Gemma-3-4B')}
              >
                <Text
                  style={[
                    styles.toggleBtnText,
                    gemma.selectedModel.id === 'Gemma-3-4B' && styles.toggleBtnTextActive,
                  ]}
                >
                  Gemma 3 4B (Advanced)
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Error Notification */}
        {gemma.error && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>❌ {gemma.error}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={gemma.retry}>
              <Text style={styles.retryBtnText}>Retry Load</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Prompt Input Section */}
        <View style={styles.card}>
          <Text style={styles.cardSectionLabel}>TEST QUERY</Text>

          {/* Prompt chips */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
            {SAMPLE_PROMPTS.map((sample, idx) => (
              <TouchableOpacity
                key={idx}
                style={styles.promptChip}
                onPress={() => setPrompt(sample)}
              >
                <Text style={styles.promptChipText} numberOfLines={1}>
                  {sample}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <TextInput
            style={styles.textInput}
            value={prompt}
            onChangeText={setPrompt}
            placeholder="Type a prompt to query Gemma..."
            placeholderTextColor="#64748b"
            multiline
            numberOfLines={3}
            editable={gemma.isReady && !gemma.isGenerating}
          />

          <View style={styles.actionRow}>
            {gemma.isGenerating ? (
              <TouchableOpacity style={styles.interruptBtn} onPress={handleInterrupt}>
                <Text style={styles.interruptBtnText}>■ Stop Generation</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[
                  styles.runQueryBtn,
                  (!gemma.isReady || !prompt.trim()) && styles.btnDisabled,
                ]}
                onPress={handleRunQuery}
                disabled={!gemma.isReady || !prompt.trim()}
              >
                <Text style={styles.runQueryBtnText}>⚡ Run Query On-Device</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Live Output & Success Message */}
        {(gemma.isGenerating || gemma.response || queryCompleted) && (
          <View style={styles.responseCard}>
            {/* SUCCESS BANNER */}
            {queryCompleted && !gemma.isGenerating && (
              <View style={styles.successBanner}>
                <View style={styles.successHeader}>
                  <Text style={styles.successBadge}>✓ INFERENCE SUCCESSFUL</Text>
                  <Text style={styles.successSub}>Executed 100% on-device via ExecuTorch</Text>
                </View>
                {gemma.metrics.durationMs ? (
                  <View style={styles.metricsRow}>
                    <View style={styles.metricItem}>
                      <Text style={styles.metricLabel}>Latency</Text>
                      <Text style={styles.metricValue}>{(gemma.metrics.durationMs / 1000).toFixed(2)}s</Text>
                    </View>
                    {gemma.metrics.tokensPerSecond ? (
                      <View style={styles.metricItem}>
                        <Text style={styles.metricLabel}>Speed</Text>
                        <Text style={styles.metricValue}>{gemma.metrics.tokensPerSecond} t/s</Text>
                      </View>
                    ) : null}
                    {gemma.metrics.tokenCount ? (
                      <View style={styles.metricItem}>
                        <Text style={styles.metricLabel}>Tokens</Text>
                        <Text style={styles.metricValue}>~{gemma.metrics.tokenCount}</Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </View>
            )}

            {/* Live Streaming Indicator */}
            {gemma.isGenerating && (
              <View style={styles.generatingHeader}>
                <ActivityIndicator size="small" color="#38bdf8" />
                <Text style={styles.generatingText}>Gemma is generating response...</Text>
              </View>
            )}

            {/* Prompt Echo */}
            {lastPrompt ? (
              <View style={styles.promptEchoBox}>
                <Text style={styles.promptEchoLabel}>QUERY:</Text>
                <Text style={styles.promptEchoText}>{lastPrompt}</Text>
              </View>
            ) : null}

            {/* Response Content */}
            <View style={styles.responseContentBox}>
              <Text style={styles.responseContentLabel}>RESPONSE:</Text>
              <Text style={styles.responseText}>
                {gemma.response || (gemma.isGenerating ? '...' : 'No response text.')}
              </Text>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090d16',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    marginTop: Platform.OS === 'android' ? 12 : 0,
  },
  appTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#f8fafc',
  },
  subTitle: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 2,
  },
  badgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10b981',
    marginRight: 6,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#e2e8f0',
  },
  card: {
    backgroundColor: '#131b2e',
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardSectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: '#64748b',
  },
  cachedPill: {
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  cachedPillText: {
    fontSize: 11,
    color: '#38bdf8',
    fontWeight: '600',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  statusText: {
    fontSize: 13,
    color: '#cbd5e1',
    marginLeft: 8,
  },
  modelLoadingBox: {
    marginTop: 4,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  percentText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#38bdf8',
  },
  progressBarBackground: {
    height: 6,
    backgroundColor: '#1e293b',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#38bdf8',
    borderRadius: 3,
  },
  captionText: {
    fontSize: 11,
    color: '#64748b',
    lineHeight: 15,
  },
  readyRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  readyIcon: {
    fontSize: 16,
    marginRight: 10,
  },
  readyTextContainer: {
    flex: 1,
  },
  readyTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f1f5f9',
  },
  readySub: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  modelToggleRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 8,
    backgroundColor: '#1e293b',
    borderRadius: 8,
    alignItems: 'center',
  },
  toggleBtnActive: {
    backgroundColor: '#0284c7',
  },
  toggleBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94a3b8',
  },
  toggleBtnTextActive: {
    color: '#ffffff',
  },
  errorBanner: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: '#ef4444',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  errorBannerText: {
    color: '#fca5a5',
    fontSize: 12,
    flex: 1,
  },
  retryBtn: {
    backgroundColor: '#ef4444',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 6,
    marginLeft: 8,
  },
  retryBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  chipScroll: {
    marginBottom: 12,
  },
  promptChip: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  promptChipText: {
    fontSize: 12,
    color: '#94a3b8',
    maxWidth: 220,
  },
  textInput: {
    backgroundColor: '#0b1120',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
    color: '#f8fafc',
    padding: 12,
    fontSize: 14,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  actionRow: {
    marginTop: 12,
  },
  runQueryBtn: {
    backgroundColor: '#2563eb',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  runQueryBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  interruptBtn: {
    backgroundColor: '#dc2626',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  interruptBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  btnDisabled: {
    opacity: 0.4,
  },
  responseCard: {
    backgroundColor: '#131b2e',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  successBanner: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.4)',
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  successHeader: {
    marginBottom: 8,
  },
  successBadge: {
    fontSize: 13,
    fontWeight: '800',
    color: '#34d399',
    letterSpacing: 0.5,
  },
  successSub: {
    fontSize: 11,
    color: '#a7f3d0',
    marginTop: 2,
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: 'rgba(16, 185, 129, 0.2)',
    paddingTop: 8,
  },
  metricItem: {
    alignItems: 'center',
  },
  metricLabel: {
    fontSize: 10,
    color: '#6ee7b7',
    fontWeight: '600',
  },
  metricValue: {
    fontSize: 13,
    color: '#ffffff',
    fontWeight: '700',
    marginTop: 1,
  },
  generatingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  generatingText: {
    color: '#38bdf8',
    fontSize: 12,
    marginLeft: 8,
    fontWeight: '600',
  },
  promptEchoBox: {
    backgroundColor: '#0b1120',
    padding: 10,
    borderRadius: 8,
    marginBottom: 10,
    borderLeftWidth: 3,
    borderLeftColor: '#38bdf8',
  },
  promptEchoLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
    marginBottom: 2,
  },
  promptEchoText: {
    fontSize: 12,
    color: '#94a3b8',
  },
  responseContentBox: {
    backgroundColor: '#0b1120',
    padding: 12,
    borderRadius: 8,
  },
  responseContentLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#10b981',
    marginBottom: 4,
  },
  responseText: {
    fontSize: 14,
    color: '#f1f5f9',
    lineHeight: 20,
  },
  errorCard: {
    margin: 20,
    backgroundColor: '#1e293b',
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
  },
  errorIcon: {
    fontSize: 36,
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 8,
  },
  cardDescription: {
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 18,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  infoLabel: {
    fontSize: 13,
    color: '#64748b',
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#f1f5f9',
  },
});
