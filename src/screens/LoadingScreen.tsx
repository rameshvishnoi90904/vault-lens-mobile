import React, { useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Image,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  TouchableOpacity,
  Animated,
  Platform,
} from 'react-native';
import { DeviceCapability } from '../types/gemma';

interface LoadingScreenProps {
  statusMessage?: string;
  downloadProgress?: number;
  isDownloading?: boolean;
  isReady?: boolean;
  capability?: DeviceCapability | null;
  onContinue?: () => void;
}

export function LoadingScreen({
  statusMessage = 'Initializing on-device environment…',
  downloadProgress = 0,
  isDownloading = false,
  isReady = false,
  capability,
  onContinue,
}: LoadingScreenProps) {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  // Pulse animation for the logo
  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.08,
          duration: 1200,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1200,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim]);

  // Smooth progress bar animation
  useEffect(() => {
    const target = isReady ? 1 : Math.max(0.08, downloadProgress);
    Animated.timing(progressAnim, {
      toValue: target,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [downloadProgress, isReady, progressAnim]);

  const percentDisplay = isReady
    ? 100
    : isDownloading
    ? Math.round(downloadProgress * 100)
    : Math.round(downloadProgress * 100);

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#090d16" />

      <View style={styles.content}>
        {/* Top Logo & Branding */}
        <Animated.View style={[styles.logoContainer, { transform: [{ scale: pulseAnim }] }]}>
          <Image
            source={require('../../assets/icon.png')}
            style={styles.logoImage}
            resizeMode="cover"
          />
        </Animated.View>

        <Text style={styles.appTitle}>VaultLens</Text>
        <Text style={styles.appSubtitle}>On-Device Gemma Intelligence</Text>

        <View style={styles.privacyBadge}>
          <Text style={styles.privacyIcon}>🔒</Text>
          <Text style={styles.privacyText}>100% Local • Zero Cloud Calls</Text>
        </View>

        {/* Main Status & Progress Card */}
        <View style={styles.card}>
          <View style={styles.statusHeader}>
            <ActivityIndicator size="small" color="#38bdf8" style={styles.spinner} />
            <Text style={styles.statusText}>{statusMessage}</Text>
          </View>

          {/* Progress Bar */}
          <View style={styles.progressContainer}>
            <View style={styles.progressBarBackground}>
              <Animated.View style={[styles.progressBarFill, { width: progressWidth }]} />
            </View>
            <View style={styles.progressStats}>
              <Text style={styles.progressLabel}>
                {isReady
                  ? 'Model Loaded & Ready'
                  : isDownloading
                  ? 'Downloading Weights to Local Sandbox'
                  : 'Preparing AI Engine'}
              </Text>
              <Text style={styles.progressPercent}>{percentDisplay}%</Text>
            </View>
          </View>

          {/* System & Hardware Checklist */}
          <View style={styles.checklist}>
            <View style={styles.checkItem}>
              <Text style={styles.checkIcon}>✓</Text>
              <View style={styles.checkTextCol}>
                <Text style={styles.checkTitle}>Device RAM Verified</Text>
                <Text style={styles.checkDesc}>
                  {capability
                    ? `${capability.totalMemoryGB.toFixed(1)} GB RAM detected • ${capability.recommendedModel}`
                    : 'Validating device memory threshold (3GB+)'}
                </Text>
              </View>
            </View>

            <View style={styles.checkItem}>
              <Text style={[styles.checkIcon, isReady ? styles.iconGreen : styles.iconPending]}>
                {isReady ? '✓' : isDownloading ? '⏳' : '•'}
              </Text>
              <View style={styles.checkTextCol}>
                <Text style={styles.checkTitle}>
                  {isReady ? 'ExecuTorch Engine Ready' : 'ExecuTorch Gemma-3-1B'}
                </Text>
                <Text style={styles.checkDesc}>
                  {isReady
                    ? 'Compiled .pte cached in local app sandbox'
                    : isDownloading
                    ? `Downloading weights (${percentDisplay}%)`
                    : 'Initializing local tokenizer & runtime'}
                </Text>
              </View>
            </View>

            <View style={styles.checkItem}>
              <Text style={styles.checkIcon}>✓</Text>
              <View style={styles.checkTextCol}>
                <Text style={styles.checkTitle}>Secure Sandbox Storage</Text>
                <Text style={styles.checkDesc}>Air-gapped local processing environment</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Security & Offline Note */}
        <View style={styles.footerNote}>
          <Text style={styles.footerNoteText}>
            💡 VaultLens executes financial statement parsing and merchant categorization locally on your CPU/NPU. Your data never leaves your hardware.
          </Text>
        </View>

        {/* Optional Continue Button if available */}
        {onContinue && (
          <TouchableOpacity style={styles.continueButton} onPress={onContinue} activeOpacity={0.8}>
            <Text style={styles.continueButtonText}>
              {isReady ? 'Open VaultLens ➔' : 'Continue to Home ➔'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090d16',
  },
  content: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoContainer: {
    marginBottom: 14,
  },
  logoCircle: {
    width: 76,
    height: 76,
    borderRadius: 22,
    backgroundColor: '#111827',
    borderWidth: 2,
    borderColor: '#38bdf8',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#38bdf8',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  logoIcon: {
    fontSize: 38,
  },
  appTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#f8fafc',
    letterSpacing: 0.5,
  },
  appSubtitle: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 4,
    fontWeight: '500',
  },
  privacyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 16,
    marginTop: 12,
    marginBottom: 24,
  },
  privacyIcon: {
    fontSize: 11,
    marginRight: 6,
  },
  privacyText: {
    fontSize: 12,
    color: '#34d399',
    fontWeight: '700',
  },
  card: {
    width: '100%',
    backgroundColor: '#131b2e',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: '#1e293b',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 6,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  spinner: {
    marginRight: 10,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#38bdf8',
    flex: 1,
  },
  progressContainer: {
    marginBottom: 20,
  },
  progressBarBackground: {
    height: 8,
    backgroundColor: '#1e293b',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#38bdf8',
    borderRadius: 4,
  },
  progressStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressLabel: {
    fontSize: 11,
    color: '#94a3b8',
  },
  progressPercent: {
    fontSize: 13,
    fontWeight: '800',
    color: '#38bdf8',
  },
  checklist: {
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
    paddingTop: 14,
    gap: 12,
  },
  checkItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  checkIcon: {
    fontSize: 13,
    color: '#34d399',
    fontWeight: '800',
    width: 22,
    marginTop: 1,
  },
  iconGreen: {
    color: '#34d399',
  },
  iconPending: {
    color: '#f59e0b',
  },
  checkTextCol: {
    flex: 1,
  },
  checkTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#e2e8f0',
  },
  checkDesc: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  footerNote: {
    marginTop: 20,
    paddingHorizontal: 8,
  },
  footerNoteText: {
    fontSize: 11,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 16,
  },
  continueButton: {
    marginTop: 20,
    width: '100%',
    backgroundColor: '#0284c7',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  continueButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
});
