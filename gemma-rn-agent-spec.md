# Build Spec: On-Device Gemma LLM in React Native

## Goal
Integrate a locally-running Gemma model into an existing React Native app using `react-native-executorch`. No cloud calls, no API keys — inference runs entirely on-device.

## Stack
- React Native (bare or Expo SDK 51+, dev client required — not Expo Go)
- `react-native-executorch`
- Model: `Gemma-3-1B` (default) — swap to `Gemma-3-4B` only if a device-capability gate allows it
- TypeScript

---

## Tasks (execute in order)

### 1. Install dependencies
```bash
npx expo install react-native-executorch
# bare RN:
# npm install react-native-executorch && cd ios && pod install
```

### 2. Platform config
- **iOS**: set min deployment target to 17.0 in `Podfile`. If supporting models >2GB, add entitlement `com.apple.developer.kernel.extended-virtual-addressing`.
- **Android**: set `minSdkVersion 26` in `android/build.gradle`. Restrict `abiFilters` to `arm64-v8a` unless 32-bit device support is required, to reduce APK size.

### 3. Create model service hook
File: `src/hooks/useGemma.ts`
```tsx
import { useLLM, GEMMA3_1B } from 'react-native-executorch';

export function useGemma() {
  const llm = useLLM({
    modelSource: GEMMA3_1B.model,
    tokenizerSource: GEMMA3_1B.tokenizer,
    tokenizerConfigSource: GEMMA3_1B.tokenizerConfig,
  });
  return llm;
}
```
Note: no chat UI in this app — this hook is consumed by `categorizer.ts` (task 8c) for per-merchant classification calls, not free-form conversation.

### 4. Build home screen
File: `src/screens/HomeScreen.tsx`
- Single upload button/CTA — no chat UI.
- Use `expo-document-picker` (or `react-native-document-picker` for bare RN) filtered to `application/pdf` to let the user select a statement.
- On selection, show a processing state (spinner + short status text: "Reading PDF…", "Categorizing transactions…") while the pipeline (task 8) runs — surface `llm.downloadProgress`/`isReady` here too if the model hasn't been loaded yet.
- On success, navigate to the transaction list screen with the parsed result. On failure, show an inline error with a retry action — don't lose the user's PDF selection on retry.

### 5. Build transaction list screen
File: `src/screens/TransactionListScreen.tsx`
- Render the parsed `Transaction[]` (shape defined in task 8d) as a list: date, description, category, amount, with debit/credit visually distinguished (e.g. color or +/- sign).
- Group or allow filtering by category and by debit/credit — simple sectioned list or filter chips, no need for anything elaborate in this pass.
- Show a summary header: total debits, total credits, transaction count.
- Empty/failure state: if zero transactions were parsed, show a clear message rather than a blank list (likely means the statement format isn't supported yet — see task 8b).

### 6. Device capability gate
File: `src/utils/deviceCapability.ts`
- Check available device RAM (e.g. via `react-native-device-info`).
- Below a defined threshold (e.g. 4GB), fall back to `Gemma-3-1B` only or disable the feature with a clear in-app message — never silently crash on OOM.

### 7. Error and lifecycle handling
- Wrap model load in try/catch; on failure, show a retry action rather than a blank screen.
- Persist a flag once the model has been downloaded once, so returning users skip the download step (executorch caches to app storage by default — verify path and don't manually re-trigger download).

### 8. Credit card PDF → transaction extraction module
Goal: parse a credit card statement PDF into structured, categorized transactions — entirely on-device (financial data never leaves the device).

**Pipeline**: `PDF → text extraction → regex line parsing → LLM categorization (unique merchants only) → structured output`

**8a. Extract raw text**
- File: `src/services/pdfExtractor.ts`
- Use `react-native-pdf` or `pdf.js` to pull raw text per page. Statements are text-based, not scanned — no vision model needed.

**8b. Parse transaction lines (regex, not LLM)**
- File: `src/services/statementParser.ts`
- Write a per-bank-format line parser extracting: `date`, `description`, `amount`, `debit/credit`.
- Debit/credit is normally explicit in the source (`Dr`/`Cr` suffix, sign, or column) — parse it directly, don't ask the LLM to infer it.
- Support at least one statement format end-to-end before generalizing to others.

**8c. Categorize with Gemma (unique merchants only)**
- File: `src/services/categorizer.ts`
- Dedupe merchant/description strings before calling the model — categorize each unique merchant once, cache the result, apply to all matching rows.
- Model: `Gemma-3-1B` — short-input fixed-label classification, no need for 4B here.
- Prompt with a fixed category enum, e.g. `[Groceries, Dining, Transport, Shopping, Bills, Entertainment, Health, Transfer, Other]`; use constrained/JSON output mode if available in the ExecuTorch version in use, to avoid free-text parsing.

**8d. Output shape**
```ts
type Transaction = {
  date: string;
  description: string;
  amount: number;
  type: 'debit' | 'credit';
  category: string;
};
```

**8e. Reliability note for the agent**
- Do NOT ask the model to parse the whole PDF and categorize in a single pass — this drops rows and hallucinates amounts on longer statements. Structure extraction (8a-8b) must be deterministic; the LLM's only job is categorization (8c).

### 9. Testing checklist (must pass before merge)
- [ ] Cold start + first-time model download on lowest-tier supported Android device
- [ ] Cold start on a mid-range iOS device
- [ ] Memory usage during a long generation does not trigger OS-level app kill
- [ ] Interrupting generation mid-stream (navigate away) does not crash or leak
- [ ] Airplane mode: app functions fully offline after model is cached
- [ ] APK/IPA size delta measured and documented
- [ ] Statement parser tested against at least one real (redacted) statement per supported bank format
- [ ] Sum of parsed transaction amounts reconciles against the statement's stated total
- [ ] No transaction data (raw text, parsed rows, or LLM prompts/responses) is logged, cached to analytics, or sent off-device
- [ ] Upload → processing → transaction list flow works end-to-end on both platforms
- [ ] Selecting a non-PDF or corrupted file fails gracefully with a clear message, not a crash

---

## Out of scope for this pass
- RAG / vector store integration
- Multimodal (image/audio) input
- Fine-tuning or custom model conversion
- Multi-bank format auto-detection (start with one format, generalize later)

## Reference
- react-native-executorch docs (Software Mansion)
- Gemma model cards on Hugging Face / LiteRT community for licensing terms before shipping
