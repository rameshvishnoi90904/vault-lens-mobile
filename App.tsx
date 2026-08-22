import React, { useState, useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  StyleSheet,
  View,
  Text,
  SafeAreaView,
  StatusBar,
} from 'react-native';
import { HomeScreen } from './src/screens/HomeScreen';
import { TransactionListScreen } from './src/screens/TransactionListScreen';
import { LoadingScreen } from './src/screens/LoadingScreen';
import { useGemma } from './src/hooks/useGemma';
import { checkDeviceCapability } from './src/utils/deviceCapability';
import { DeviceCapability, StatementExtractionResult } from './src/types/gemma';

export default function App() {
  console.log('[VaultLens App] App component rendering...');
  const [capability, setCapability] = useState<DeviceCapability | null>(null);
  const [checkingCapability, setCheckingCapability] = useState<boolean>(true);
  const [showInitialLoading, setShowInitialLoading] = useState<boolean>(true);
  const [currentScreen, setCurrentScreen] = useState<'home' | 'transactions'>('home');
  const [extractionResult, setExtractionResult] = useState<StatementExtractionResult | null>(null);
  const [statementSourceName, setStatementSourceName] = useState<string>('');

  const gemma = useGemma({
    modelId: capability?.recommendedModel ?? 'Gemma-3-1B',
  });

  // Device capability check on startup
  useEffect(() => {
    let isMounted = true;
    console.log('[VaultLens App] Initiating hardware evaluation on startup...');
    async function evaluate() {
      setCheckingCapability(true);
      try {
        const cap = await checkDeviceCapability();
        if (isMounted) {
          console.log('[VaultLens App] Capability resolved:', cap);
          setCapability(cap);
          setCheckingCapability(false);
        }
      } catch (err) {
        console.error('[VaultLens App] Error evaluating capability:', err);
        if (isMounted) {
          setCheckingCapability(false);
        }
      }
    }
    evaluate();
    return () => {
      isMounted = false;
    };
  }, []);

  // When model is ready, automatically transition to home screen after brief confirmation
  useEffect(() => {
    if (gemma.isReady && !checkingCapability) {
      const timer = setTimeout(() => {
        setShowInitialLoading(false);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [gemma.isReady, checkingCapability]);

  // Handle successful extraction
  const handleExtractionSuccess = (result: StatementExtractionResult, sourceName: string) => {
    console.log(`[VaultLens App] Extraction success for "${sourceName}". Navigating to transactions.`);
    setExtractionResult(result);
    setStatementSourceName(sourceName);
    setCurrentScreen('transactions');
  };

  // Handle back to home
  const handleBackToHome = () => {
    console.log('[VaultLens App] Navigating back to home.');
    setCurrentScreen('home');
  };

  // 1. Initial Loading Screen (Hardware Capability Check & Model Download Progress)
  if (checkingCapability || (showInitialLoading && (gemma.isDownloading || !gemma.isReady))) {
    let statusMsg = 'Verifying device hardware capabilities…';
    if (!checkingCapability) {
      if (gemma.isReady) {
        statusMsg = 'Gemma-3-1B Ready! Launching VaultLens…';
      } else if (gemma.isDownloading) {
        statusMsg = `Downloading on-device weights (${Math.round(gemma.downloadProgress * 100)}%)…`;
      } else {
        statusMsg = 'Initializing ExecuTorch Gemma LLM runtime…';
      }
    }

    return (
      <SafeAreaProvider>
        <LoadingScreen
          statusMessage={statusMsg}
          downloadProgress={gemma.downloadProgress}
          isDownloading={gemma.isDownloading}
          isReady={gemma.isReady}
          capability={capability}
          onContinue={() => setShowInitialLoading(false)}
        />
      </SafeAreaProvider>
    );
  }

  // 2. Low RAM Gate Screen (<3GB RAM) - Never silently crash on OOM
  if (capability && !capability.canRunLLM) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.container}>
          <StatusBar barStyle="light-content" backgroundColor="#090d16" />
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
      </SafeAreaProvider>
    );
  }

  // 3. Main Flow (HomeScreen or TransactionListScreen)
  return (
    <SafeAreaProvider>
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#090d16" />
        {currentScreen === 'home' || !extractionResult ? (
          <HomeScreen
            onExtractionSuccess={handleExtractionSuccess}
            gemmaInstance={gemma}
          />
        ) : (
          <TransactionListScreen
            result={extractionResult}
            sourceName={statementSourceName}
            onBackToHome={handleBackToHome}
          />
        )}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090d16',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#090d16',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: '600',
  },
  errorCard: {
    margin: 20,
    marginTop: 60,
    backgroundColor: '#1e293b',
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ef4444',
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
    paddingVertical: 8,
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
