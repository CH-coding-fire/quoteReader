import AsyncStorage from '@react-native-async-storage/async-storage';
import { Quote, Category, HistoryEntry, AppSettings, NO_CATEGORY } from '../types';

const KEYS = {
  QUOTES: '@quotes',
  CATEGORIES: '@categories',
  HISTORY: '@history',
  SETTINGS: '@settings',
};

// Default settings
const defaultSettings: AppSettings = {
  intervalMinutes: 5,
  intervalSeconds: 0,
  isActive: false,
};

// Default categories with "no category" always present
const defaultCategories: Category[] = [
  { id: '1', name: NO_CATEGORY, probability: 100 },
];

// Quotes
export async function getQuotes(): Promise<Quote[]> {
  try {
    const data = await AsyncStorage.getItem(KEYS.QUOTES);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error loading quotes:', error);
    return [];
  }
}

export async function saveQuotes(quotes: Quote[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.QUOTES, JSON.stringify(quotes));
  } catch (error) {
    console.error('Error saving quotes:', error);
  }
}

export async function addQuote(quote: Quote): Promise<void> {
  const quotes = await getQuotes();
  quotes.push(quote);
  await saveQuotes(quotes);
}

export async function updateQuote(quote: Quote): Promise<void> {
  const quotes = await getQuotes();
  const index = quotes.findIndex(q => q.id === quote.id);
  if (index !== -1) {
    quotes[index] = quote;
    await saveQuotes(quotes);
  }
}

export async function deleteQuote(id: string): Promise<void> {
  const quotes = await getQuotes();
  const filtered = quotes.filter(q => q.id !== id);
  await saveQuotes(filtered);
}

// Categories
export async function getCategories(): Promise<Category[]> {
  try {
    const data = await AsyncStorage.getItem(KEYS.CATEGORIES);
    if (data) {
      const categories = JSON.parse(data);
      // Ensure "no category" exists
      if (!categories.find((c: Category) => c.name === NO_CATEGORY)) {
        categories.unshift({ id: '1', name: NO_CATEGORY, probability: 0 });
      }
      return categories;
    }
    return defaultCategories;
  } catch (error) {
    console.error('Error loading categories:', error);
    return defaultCategories;
  }
}

export async function saveCategories(categories: Category[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.CATEGORIES, JSON.stringify(categories));
  } catch (error) {
    console.error('Error saving categories:', error);
  }
}

export async function addCategory(name: string): Promise<Category> {
  const categories = await getCategories();
  const newCategory: Category = {
    id: Date.now().toString(),
    name,
    probability: 0,
  };
  categories.push(newCategory);
  await saveCategories(categories);
  return newCategory;
}

export async function deleteCategory(id: string): Promise<void> {
  const categories = await getCategories();
  // Don't allow deleting "no category"
  const filtered = categories.filter(c => c.id !== id && c.name !== NO_CATEGORY);
  // Keep "no category"
  const noCategory = categories.find(c => c.name === NO_CATEGORY);
  if (noCategory) {
    filtered.unshift(noCategory);
  }
  await saveCategories(filtered);
}

// History
export async function getHistory(): Promise<HistoryEntry[]> {
  try {
    const data = await AsyncStorage.getItem(KEYS.HISTORY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error loading history:', error);
    return [];
  }
}

export async function addHistoryEntry(entry: HistoryEntry): Promise<void> {
  const history = await getHistory();
  history.unshift(entry); // Add to beginning
  // Keep only last 100 entries
  const trimmed = history.slice(0, 100);
  await AsyncStorage.setItem(KEYS.HISTORY, JSON.stringify(trimmed));
}

export async function clearHistory(): Promise<void> {
  await AsyncStorage.setItem(KEYS.HISTORY, JSON.stringify([]));
}

// Settings
export async function getSettings(): Promise<AppSettings> {
  try {
    const data = await AsyncStorage.getItem(KEYS.SETTINGS);
    return data ? { ...defaultSettings, ...JSON.parse(data) } : defaultSettings;
  } catch (error) {
    console.error('Error loading settings:', error);
    return defaultSettings;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
  } catch (error) {
    console.error('Error saving settings:', error);
  }
}
