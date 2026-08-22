import { registerRootComponent } from 'expo';
import { AppRegistry, Platform } from 'react-native';
import App from './App';

console.log(`[VaultLens Root] Initializing index.js on ${Platform.OS}...`);

// Register root component with Expo
try {
  registerRootComponent(App);
  console.log('[VaultLens Root] registerRootComponent(App) registered successfully.');
} catch (err) {
  console.warn('[VaultLens Root] registerRootComponent failed, trying AppRegistry:', err);
}

// Fallback registration for bare React Native module names
try {
  AppRegistry.registerComponent('main', () => App);
  AppRegistry.registerComponent('VaultLensMobile', () => App);
  console.log('[VaultLens Root] AppRegistry fallback registered for "main" and "VaultLensMobile".');
} catch (err) {
  // Already registered
}
