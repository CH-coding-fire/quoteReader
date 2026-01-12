import React, { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { Quote, Category, HistoryEntry, AppSettings, NO_CATEGORY } from '../types';
import * as Storage from '../utils/storage';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { 
  requestNotificationPermissions, 
  registerBackgroundTask, 
  unregisterBackgroundTask,
  setOnQuoteReadCallback,
  processQuote
} from '../services/notifications';

const LAST_READ_KEY = '@last_quote_read_time';

interface AppContextType {
  quotes: Quote[];
  categories: Category[];
  history: HistoryEntry[];
  settings: AppSettings;
  isLoading: boolean;
  
  // Quote actions
  addQuote: (quote: Omit<Quote, 'id' | 'createdAt'>) => Promise<void>;
  updateQuote: (quote: Quote) => Promise<void>;
  deleteQuote: (id: string) => Promise<void>;
  
  // Category actions
  addCategory: (name: string) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  updateCategoryProbabilities: (categories: Category[]) => Promise<void>;
  
  // Settings actions
  updateSettings: (settings: Partial<AppSettings>) => Promise<void>;
  toggleActive: () => Promise<void>;
  
  // History actions
  clearHistory: () => Promise<void>;
  
  // Manual trigger
  triggerQuote: () => Promise<void>;
  
  // Refresh
  refresh: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [settings, setSettings] = useState<AppSettings>({
    intervalMinutes: 5,
    intervalSeconds: 0,
    isActive: false,
  });
  const [isLoading, setIsLoading] = useState(true);

  // Load initial data
  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [loadedQuotes, loadedCategories, loadedHistory, loadedSettings] = await Promise.all([
        Storage.getQuotes(),
        Storage.getCategories(),
        Storage.getHistory(),
        Storage.getSettings(),
      ]);
      
      setQuotes(loadedQuotes);
      setCategories(loadedCategories);
      setHistory(loadedHistory);
      setSettings(loadedSettings);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    
    // Set up callback for when quotes are read
    setOnQuoteReadCallback((entry) => {
      setHistory(prev => [entry, ...prev].slice(0, 100));
    });
    
    // Request notification permissions
    requestNotificationPermissions();
  }, [loadData]);

  // Foreground interval timer
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastReadTimeRef = useRef<number>(Date.now());
  const isProcessingRef = useRef<boolean>(false);

  // Load last read time on mount
  useEffect(() => {
    const loadLastReadTime = async () => {
      const stored = await AsyncStorage.getItem(LAST_READ_KEY);
      if (stored) {
        lastReadTimeRef.current = parseInt(stored);
      }
    };
    loadLastReadTime();
  }, []);

  // Foreground timer that actually reads quotes
  useEffect(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    if (!settings.isActive || isLoading || quotes.length === 0) {
      return;
    }

    const totalIntervalMs = (settings.intervalMinutes * 60 + (settings.intervalSeconds || 0)) * 1000;
    
    const checkAndTrigger = async () => {
      // Prevent double-triggering with a lock
      if (isProcessingRef.current) {
        return;
      }
      
      const now = Date.now();
      const elapsed = now - lastReadTimeRef.current;
      
      if (elapsed >= totalIntervalMs) {
        isProcessingRef.current = true;
        console.log('Interval reached, reading quote...');
        
        // Update time BEFORE processing to prevent race condition
        lastReadTimeRef.current = now;
        await AsyncStorage.setItem(LAST_READ_KEY, now.toString());
        
        try {
          await processQuote();
        } catch (error) {
          console.error('Error processing quote:', error);
        } finally {
          isProcessingRef.current = false;
        }
      }
    };

    // Check immediately in case we missed any while app was closed
    checkAndTrigger();
    
    // Check every second
    intervalRef.current = setInterval(checkAndTrigger, 1000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [settings.isActive, settings.intervalMinutes, settings.intervalSeconds, isLoading, quotes.length]);

  // Reset timer when settings change to active
  useEffect(() => {
    const resetTimerOnActivate = async () => {
      if (settings.isActive) {
        const now = Date.now();
        lastReadTimeRef.current = now;
        await AsyncStorage.setItem(LAST_READ_KEY, now.toString());
      }
    };
    
    if (!isLoading) {
      resetTimerOnActivate();
    }
  }, [settings.isActive, isLoading]);

  // Handle background task registration (for when app is backgrounded on native builds)
  useEffect(() => {
    const manageBackgroundTask = async () => {
      if (settings.isActive) {
        const totalSeconds = settings.intervalMinutes * 60 + settings.intervalSeconds;
        await registerBackgroundTask(totalSeconds);
      } else {
        await unregisterBackgroundTask();
      }
    };
    
    if (!isLoading) {
      manageBackgroundTask();
    }
  }, [settings.isActive, settings.intervalMinutes, settings.intervalSeconds, isLoading]);

  const addQuote = useCallback(async (quoteData: Omit<Quote, 'id' | 'createdAt'>) => {
    const newQuote: Quote = {
      ...quoteData,
      id: Date.now().toString(),
      createdAt: Date.now(),
    };
    
    await Storage.addQuote(newQuote);
    setQuotes(prev => [...prev, newQuote]);
  }, []);

  const updateQuote = useCallback(async (quote: Quote) => {
    await Storage.updateQuote(quote);
    setQuotes(prev => prev.map(q => q.id === quote.id ? quote : q));
  }, []);

  const deleteQuote = useCallback(async (id: string) => {
    await Storage.deleteQuote(id);
    setQuotes(prev => prev.filter(q => q.id !== id));
  }, []);

  const addCategory = useCallback(async (name: string) => {
    const newCategory = await Storage.addCategory(name);
    setCategories(prev => [...prev, newCategory]);
  }, []);

  const deleteCategory = useCallback(async (id: string) => {
    await Storage.deleteCategory(id);
    setCategories(prev => prev.filter(c => c.id !== id && c.name !== NO_CATEGORY));
    // Reload to ensure "no category" is preserved
    const updated = await Storage.getCategories();
    setCategories(updated);
  }, []);

  const updateCategoryProbabilities = useCallback(async (updatedCategories: Category[]) => {
    await Storage.saveCategories(updatedCategories);
    setCategories(updatedCategories);
  }, []);

  const updateSettings = useCallback(async (newSettings: Partial<AppSettings>) => {
    const updated = { ...settings, ...newSettings };
    await Storage.saveSettings(updated);
    setSettings(updated);
  }, [settings]);

  const toggleActive = useCallback(async () => {
    const updated = { ...settings, isActive: !settings.isActive };
    await Storage.saveSettings(updated);
    setSettings(updated);
  }, [settings]);

  const clearHistory = useCallback(async () => {
    await Storage.clearHistory();
    setHistory([]);
  }, []);

  const triggerQuote = useCallback(async () => {
    // Prevent double-triggering
    if (isProcessingRef.current) {
      console.log('Already processing a quote, skipping...');
      return;
    }
    
    isProcessingRef.current = true;
    
    // Reset timer BEFORE processing to prevent race condition
    const now = Date.now();
    lastReadTimeRef.current = now;
    await AsyncStorage.setItem(LAST_READ_KEY, now.toString());
    
    try {
      await processQuote();
    } catch (error) {
      console.error('Error triggering quote:', error);
    } finally {
      isProcessingRef.current = false;
    }
  }, []);

  const refresh = useCallback(async () => {
    await loadData();
  }, [loadData]);

  return (
    <AppContext.Provider value={{
      quotes,
      categories,
      history,
      settings,
      isLoading,
      addQuote,
      updateQuote,
      deleteQuote,
      addCategory,
      deleteCategory,
      updateCategoryProbabilities,
      updateSettings,
      toggleActive,
      clearHistory,
      triggerQuote,
      refresh,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within AppProvider');
  }
  return context;
}
