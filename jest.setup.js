/* eslint-env jest */

// Mock react-native
jest.mock('react-native', () => {
  return {
    Platform: {
      OS: 'ios',
      select: jest.fn((obj) => obj.ios || obj.default),
    },
    StyleSheet: {
      create: (styles) => styles,
    },
    View: 'View',
    Text: 'Text',
    TouchableOpacity: 'TouchableOpacity',
    ScrollView: 'ScrollView',
    FlatList: 'FlatList',
    SafeAreaView: 'SafeAreaView',
    StatusBar: 'StatusBar',
    ActivityIndicator: 'ActivityIndicator',
    Alert: {
      alert: jest.fn(),
    },
  };
});

// Mock react-native-device-info
jest.mock('react-native-device-info', () => {
  return {
    getTotalMemory: jest.fn().mockResolvedValue(6 * 1024 * 1024 * 1024), // 6GB default
    getUsedMemory: jest.fn().mockResolvedValue(2.5 * 1024 * 1024 * 1024),
  };
});

// Mock react-native-executorch
jest.mock('react-native-executorch', () => {
  return {
    useLLM: jest.fn().mockReturnValue({
      isReady: true,
      isGenerating: false,
      downloadProgress: 1,
      response: '1. Groceries\n2. Transport\n3. Dining\n4. Shopping',
      error: null,
      generate: jest.fn().mockResolvedValue('1. Groceries\n2. Transport\n3. Dining\n4. Shopping'),
      interrupt: jest.fn(),
      sendMessage: jest.fn(),
    }),
    GEMMA4_E2B_XNNPACK_MODEL: 'mock-xnnpack-model.pte',
    GEMMA4_E2B_MLX_MODEL: 'mock-mlx-model.pte',
    GEMMA4_E2B_TOKENIZER: 'mock-tokenizer.json',
    GEMMA4_E2B_TOKENIZER_CONFIG: 'mock-tokenizer-config.json',
  };
});

// Mock @react-native-async-storage/async-storage
jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map();
  return {
    getItem: jest.fn((key) => Promise.resolve(store.get(key) || null)),
    setItem: jest.fn((key, val) => {
      store.set(key, val);
      return Promise.resolve();
    }),
    removeItem: jest.fn((key) => {
      store.delete(key);
      return Promise.resolve();
    }),
    clear: jest.fn(() => {
      store.clear();
      return Promise.resolve();
    }),
  };
});

// Mock expo-document-picker
jest.mock('expo-document-picker', () => {
  return {
    getDocumentAsync: jest.fn().mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///statement.pdf', name: 'statement.pdf', size: 1024 }],
    }),
  };
});

// Mock expo-file-system
jest.mock('expo-file-system', () => {
  class MockFile {
    constructor(uri) {
      this.uri = uri;
    }
    text() {
      return Promise.resolve('05/02/2024 WHOLE FOODS $50.00\n05/03/2024 UBER $15.00 DR');
    }
    base64() {
      return Promise.resolve('TURBd01EQT0=');
    }
  }
  return {
    File: MockFile,
    readAsStringAsync: jest.fn().mockResolvedValue('05/02/2024 WHOLE FOODS $50.00\n05/03/2024 UBER $15.00 DR'),
    EncodingType: {
      UTF8: 'utf8',
      Base64: 'base64',
    },
  };
});

jest.mock('expo-file-system/legacy', () => {
  return {
    readAsStringAsync: jest.fn().mockResolvedValue('05/02/2024 WHOLE FOODS $50.00\n05/03/2024 UBER $15.00 DR'),
    EncodingType: {
      UTF8: 'utf8',
      Base64: 'base64',
    },
  };
});
