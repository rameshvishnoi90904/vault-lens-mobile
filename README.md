# VaultLens-Mobile: On-Device Gemma LLM Integration

This project integrates Google's **Gemma** model directly onto mobile devices (iOS and Android) using **`react-native-executorch`**. Inference runs 100% locally with zero cloud API dependencies.

---

## Architecture & Workflow

1. **Hardware Memory Gate (`src/utils/deviceCapability.ts`)**:
   - Queries hardware RAM on launch.
   - `< 3GB RAM`: Disables inference with a clear in-app warning to prevent OS Out-Of-Memory (OOM) app kill.
   - `3GB – 7.9GB RAM`: Defaults to **`Gemma-3-1B`**.
   - `>= 8GB RAM`: Enables **`Gemma-3-4B`** (or toggleable model selection).

2. **Model Lifecycle & Cache (`src/hooks/useGemma.ts` & `src/utils/storage.ts`)**:
   - Downloads and compiles weights via ExecuTorch upon first launch with real-time progress (`llm.downloadProgress`).
   - Caches compiled `.pte` models in local app sandbox so subsequent runs work completely offline (e.g., Airplane mode).
   - Manages token-by-token streaming, latency, token count, and interrupt cancellation.

3. **Testing & Verification Screen (`src/screens/GemmaQueryScreen.tsx`)**:
   - Features prompt test queries, live stream output, and displays a confirmed **"✓ INFERENCE SUCCESSFUL"** metric badge with latency and speed upon completion.
   - Provides generation interruption and error recovery retry controls.

---

## Native Platform Setup

### iOS Configuration
1. **Deployment Target**: Configured to iOS `17.0` in [`ios/Podfile`](ios/Podfile).
2. **Extended Virtual Addressing Entitlement**: Configured in [`ios/VaultLensMobile/VaultLensMobile.entitlements`](ios/VaultLensMobile/VaultLensMobile.entitlements):
   ```xml
   <key>com.apple.developer.kernel.extended-virtual-addressing</key>
   <true/>
   ```
   *Required by iOS kernel when loading models > 2GB.*

### Android Configuration
1. **Min SDK**: Set to `minSdkVersion 26` in [`android/app/build.gradle`](android/app/build.gradle).
2. **Architecture Filtering**: Restricts `abiFilters` to `["arm64-v8a"]` to minimize APK binary footprint and optimize for 64-bit ARM NPUs/CPUs.

---

## Quick Start & Verification

### 1. Install Dependencies
```bash
# In project root:
npm install
```

### 2. Run on iOS (Dev Client / Physical Device)
```bash
cd ios && pod install && cd ..
npx react-native run-ios --device
```

### 3. Run on Android
```bash
npx react-native run-android
```

---

## Verification Checklist

- [x] **Platform Configuration**: iOS 17.0+ deployment target & Extended Virtual Addressing entitlement configured.
- [x] **Android Build Rules**: `minSdkVersion 26` and `arm64-v8a` ABI filter set.
- [x] **Device Capability Gate**: Pure deterministic memory evaluator prevents low-spec OOM crashes.
- [x] **Model Service Hook**: `useGemma` manages model sources (`Gemma-3-1B` / `Gemma-3-4B`), progress, interrupt, and storage caching flags.
- [x] **Query Verification Screen**: Displays live status, sample queries, response stream, and on-device inference success confirmation.
