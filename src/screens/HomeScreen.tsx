import React, { useState, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  SafeAreaView,
  StatusBar,
  Platform,
  Alert,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useGemma } from '../hooks/useGemma';
import { processStatementPipeline } from '../services/transactionPipeline';
import { SAMPLE_STATEMENTS } from '../services/pdfExtractor';
import { StatementExtractionResult } from '../types/gemma';

interface HomeScreenProps {
  onExtractionSuccess: (result: StatementExtractionResult, sourceName: string) => void;
  gemmaInstance?: ReturnType<typeof useGemma>;
}

export function HomeScreen({ onExtractionSuccess, gemmaInstance }: HomeScreenProps) {
  const internalGemma = useGemma();
  const gemma = gemmaInstance ?? internalGemma;

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [statusText, setStatusText] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<{ uri?: string; name: string; text?: string; statedTotal?: number } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Execute processing pipeline
  const runPipeline = useCallback(
    async (fileInput: { uri?: string; name: string; text?: string; statedTotal?: number }) => {
      setIsProcessing(true);
      setErrorMessage(null);
      setStatusText('Initializing on-device pipeline…');

      try {
        const payload = fileInput.uri ?? fileInput.text ?? '';
        const result = await processStatementPipeline({
          pdfOrText: payload,
          fileName: fileInput.name,
          generateLlm: gemma.isReady ? gemma.generate : undefined,
          statedStatementTotal: fileInput.statedTotal,
          onStatusUpdate: (status) => setStatusText(status),
        });

        setIsProcessing(false);
        onExtractionSuccess(result, fileInput.name);
      } catch (err: any) {
        setIsProcessing(false);
        const msg = err?.message || 'An error occurred while parsing the statement.';
        setErrorMessage(msg);
      }
    },
    [gemma, onExtractionSuccess]
  );

  // Pick PDF via expo-document-picker
  const handlePickDocument = useCallback(async () => {
    try {
      setErrorMessage(null);
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const fileObj = {
          uri: asset.uri,
          name: asset.name || 'statement.pdf',
        };
        setSelectedFile(fileObj);
        await runPipeline(fileObj);
      }
    } catch (err: any) {
      console.warn('[HomeScreen] Error picking document:', err);
      Alert.alert('Document Selection', 'Could not open document picker. You can also test with the sample statements below.');
    }
  }, [runPipeline]);

  // Select a built-in sample statement for instant on-device testing
  const handleSelectSample = useCallback(
    async (sample: typeof SAMPLE_STATEMENTS[0]) => {
      const fileObj = {
        name: sample.name,
        text: sample.text,
        statedTotal: sample.statedTotal,
      };
      setSelectedFile(fileObj);
      await runPipeline(fileObj);
    },
    [runPipeline]
  );

  // Retry action keeping selected file
  const handleRetry = useCallback(() => {
    if (selectedFile) {
      runPipeline(selectedFile);
    }
  }, [selectedFile, runPipeline]);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#090d16" />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* App Title & Privacy Badge */}
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <View style={styles.logoBadge}>
              <Text style={styles.logoIcon}>🛡️</Text>
            </View>
            <View>
              <Text style={styles.appTitle}>VaultLens</Text>
              <Text style={styles.subTitle}>On-Device Gemma Intelligence</Text>
            </View>
          </View>
          <View style={styles.privacyBadge}>
            <Text style={styles.privacyDot}>🔒</Text>
            <Text style={styles.privacyText}>100% Offline</Text>
          </View>
        </View>

        {/* Value Proposition Hero Card */}
        <View style={styles.heroCard}>
          <Text style={styles.heroHeading}>Smart Statement Extraction</Text>
          <Text style={styles.heroBody}>
            Parse credit card PDF statements and categorize transactions entirely on your device with local Gemma LLM. Financial data never leaves your hardware.
          </Text>
          <View style={styles.pillRow}>
            <View style={styles.featurePill}>
              <Text style={styles.pillText}>⚡ Deterministic Parsing</Text>
            </View>
            <View style={styles.featurePill}>
              <Text style={styles.pillText}>🧠 Gemma Classification</Text>
            </View>
            <View style={styles.featurePill}>
              <Text style={styles.pillText}>🚫 Zero Cloud Calls</Text>
            </View>
          </View>
        </View>

        {/* Runtime Status Pill */}
        <View style={styles.runtimeCard}>
          <View style={styles.runtimeHeader}>
            <Text style={styles.runtimeLabel}>ON-DEVICE AI ENGINE</Text>
            <View style={[styles.runtimeStatusBadge, gemma.isReady ? styles.statusReady : styles.statusLoading]}>
              <View style={[styles.indicatorDot, { backgroundColor: gemma.isReady ? '#10b981' : '#f59e0b' }]} />
              <Text style={styles.runtimeStatusText}>
                {gemma.isReady ? 'Gemma-3-1B Ready' : gemma.isDownloading ? 'Downloading Weights' : 'Initializing'}
              </Text>
            </View>
          </View>

          {gemma.isDownloading && (
            <View style={styles.downloadProgressSection}>
              <View style={styles.progressRow}>
                <Text style={styles.downloadText}>Downloading on-device weights…</Text>
                <Text style={styles.progressPercent}>{Math.round(gemma.downloadProgress * 100)}%</Text>
              </View>
              <View style={styles.progressBarBackground}>
                <View style={[styles.progressBarFill, { width: `${Math.max(5, Math.round(gemma.downloadProgress * 100))}%` }]} />
              </View>
            </View>
          )}
        </View>

        {/* Primary Upload CTA */}
        <View style={styles.uploadCard}>
          <Text style={styles.uploadSectionTitle}>UPLOAD STATEMENT</Text>
          
          <TouchableOpacity
            style={[styles.uploadButton, isProcessing && styles.buttonDisabled]}
            onPress={handlePickDocument}
            disabled={isProcessing}
            activeOpacity={0.8}
          >
            <View style={styles.uploadIconContainer}>
              <Text style={styles.uploadIcon}>📄</Text>
            </View>
            <View style={styles.uploadTextContainer}>
              <Text style={styles.uploadButtonTitle}>Select Statement PDF</Text>
              <Text style={styles.uploadButtonSubtitle}>Accepts text-based bank statement PDFs</Text>
            </View>
            <Text style={styles.uploadChevron}>➔</Text>
          </TouchableOpacity>
        </View>

        {/* Processing State Indicator */}
        {isProcessing && (
          <View style={styles.processingCard}>
            <ActivityIndicator size="large" color="#38bdf8" style={styles.processingSpinner} />
            <Text style={styles.processingStatusText}>{statusText || 'Processing statement…'}</Text>
            <Text style={styles.processingSubtext}>
              Running regex text extraction and deduplicated Gemma LLM merchant inference.
            </Text>
          </View>
        )}

        {/* Error State Banner with Retry */}
        {errorMessage && !isProcessing && (
          <View style={styles.errorCard}>
            <View style={styles.errorHeader}>
              <Text style={styles.errorIcon}>⚠️</Text>
              <Text style={styles.errorTitle}>Processing Failed</Text>
            </View>
            <Text style={styles.errorDescription}>{errorMessage}</Text>
            {selectedFile && (
              <View style={styles.selectedFilePill}>
                <Text style={styles.selectedFileName} numberOfLines={1}>
                  Selected: {selectedFile.name}
                </Text>
              </View>
            )}
            <TouchableOpacity style={styles.retryButton} onPress={handleRetry}>
              <Text style={styles.retryButtonText}>🔄 Retry Processing</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Built-in Sample Statements Section */}
        <View style={styles.sampleSection}>
          <Text style={styles.sampleHeader}>OR TEST WITH SAMPLE STATEMENTS</Text>
          <Text style={styles.sampleSub}>Instant verification with real-world credit card statement formats:</Text>

          {SAMPLE_STATEMENTS.map((sample) => (
            <TouchableOpacity
              key={sample.id}
              style={[styles.sampleCard, isProcessing && styles.sampleCardDisabled]}
              onPress={() => handleSelectSample(sample)}
              disabled={isProcessing}
            >
              <View style={styles.sampleIconBox}>
                <Text style={styles.sampleIcon}>💳</Text>
              </View>
              <View style={styles.sampleInfo}>
                <Text style={styles.sampleName}>{sample.name}</Text>
                <Text style={styles.sampleBank}>{sample.bank} • Reconciles to ${sample.statedTotal.toFixed(2)}</Text>
              </View>
              <Text style={styles.sampleRunBtn}>Test ➔</Text>
            </TouchableOpacity>
          ))}
        </View>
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
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#38bdf8',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  logoIcon: {
    fontSize: 20,
  },
  appTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#f8fafc',
    letterSpacing: 0.3,
  },
  subTitle: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 1,
  },
  privacyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: 14,
  },
  privacyDot: {
    fontSize: 10,
    marginRight: 4,
  },
  privacyText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#34d399',
  },
  heroCard: {
    backgroundColor: '#111827',
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#1f2937',
  },
  heroHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f9fafb',
    marginBottom: 6,
  },
  heroBody: {
    fontSize: 13,
    color: '#9ca3af',
    lineHeight: 18,
    marginBottom: 12,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  featurePill: {
    backgroundColor: '#1f2937',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  pillText: {
    fontSize: 11,
    color: '#cbd5e1',
    fontWeight: '600',
  },
  runtimeCard: {
    backgroundColor: '#0f172a',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  runtimeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  runtimeLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
    letterSpacing: 0.5,
  },
  runtimeStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  statusReady: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
  },
  statusLoading: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
  },
  indicatorDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 5,
  },
  runtimeStatusText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#e2e8f0',
  },
  downloadProgressSection: {
    marginTop: 10,
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  downloadText: {
    fontSize: 11,
    color: '#94a3b8',
  },
  progressPercent: {
    fontSize: 11,
    fontWeight: '700',
    color: '#38bdf8',
  },
  progressBarBackground: {
    height: 4,
    backgroundColor: '#1e293b',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#38bdf8',
  },
  uploadCard: {
    backgroundColor: '#131b2e',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  uploadSectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
    letterSpacing: 0.8,
    marginBottom: 12,
  },
  uploadButton: {
    backgroundColor: '#0284c7',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#0284c7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  uploadIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  uploadIcon: {
    fontSize: 20,
  },
  uploadTextContainer: {
    flex: 1,
  },
  uploadButtonTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#ffffff',
  },
  uploadButtonSubtitle: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 2,
  },
  uploadChevron: {
    fontSize: 16,
    color: '#ffffff',
    fontWeight: '800',
  },
  processingCard: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#38bdf8',
  },
  processingSpinner: {
    marginBottom: 12,
  },
  processingStatusText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#38bdf8',
    textAlign: 'center',
  },
  processingSubtext: {
    fontSize: 12,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 16,
  },
  errorCard: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#ef4444',
  },
  errorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  errorIcon: {
    fontSize: 16,
    marginRight: 6,
  },
  errorTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#f87171',
  },
  errorDescription: {
    fontSize: 12,
    color: '#fca5a5',
    lineHeight: 16,
    marginBottom: 10,
  },
  selectedFilePill: {
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    padding: 8,
    borderRadius: 6,
    marginBottom: 10,
  },
  selectedFileName: {
    fontSize: 11,
    color: '#cbd5e1',
  },
  retryButton: {
    backgroundColor: '#ef4444',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  retryButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  sampleSection: {
    marginTop: 8,
  },
  sampleHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  sampleSub: {
    fontSize: 12,
    color: '#94a3b8',
    marginBottom: 12,
  },
  sampleCard: {
    backgroundColor: '#131b2e',
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  sampleCardDisabled: {
    opacity: 0.4,
  },
  sampleIconBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#1e293b',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  sampleIcon: {
    fontSize: 18,
  },
  sampleInfo: {
    flex: 1,
  },
  sampleName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#f1f5f9',
  },
  sampleBank: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  sampleRunBtn: {
    fontSize: 12,
    fontWeight: '700',
    color: '#38bdf8',
    paddingHorizontal: 8,
  },
});
