export interface Quote {
  id: string;
  text: string;
  category: string;
  audioUri?: string; // Path to recorded audio file
  useTTS: boolean;
  ttsLanguage: string; // e.g., 'auto', 'zh-CN', 'en-US'
  createdAt: number;
}

export interface Category {
  id: string;
  name: string;
  probability: number; // 0-100
}

export interface HistoryEntry {
  id: string;
  quoteId: string;
  quoteText: string;
  category: string;
  timestamp: number;
}

export interface AppSettings {
  intervalMinutes: number;
  intervalSeconds: number;
  isActive: boolean;
}

export const NO_CATEGORY = 'no category';
export const OTHER_CATEGORIES = '__other__';
