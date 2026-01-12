import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import * as BackgroundFetch from 'expo-background-fetch';
import { Platform } from 'react-native';
import { Quote, Category, HistoryEntry } from '../types';
import { getQuotes, getCategories, getSettings, addHistoryEntry } from '../utils/storage';
import { selectQuoteByProbability } from '../utils/quoteSelector';
import { playQuote } from './tts';

const BACKGROUND_TASK_NAME = 'quote-reader-task';

// Configure notification behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/**
 * Request notification permissions
 */
export async function requestNotificationPermissions(): Promise<boolean> {
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  
  if (finalStatus !== 'granted') {
    console.log('Notification permissions not granted');
    return false;
  }
  
  // For Android, create notification channel
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('quotes', {
      name: 'Quote Notifications',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF9500',
    });
  }
  
  return true;
}

/**
 * Show a notification with the quote text
 */
export async function showQuoteNotification(quote: Quote): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: quote.category || 'Quote',
      body: quote.text,
      data: { quoteId: quote.id },
      sound: true,
    },
    trigger: null, // Immediately
  });
}

/**
 * Schedule a repeating notification
 */
export async function scheduleRepeatingNotification(intervalMinutes: number): Promise<string> {
  // Cancel existing scheduled notifications first
  await cancelAllScheduledNotifications();
  
  const identifier = await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Quote Reminder',
      body: 'Time for your quote!',
      data: { type: 'reminder' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: intervalMinutes * 60,
      repeats: true,
    },
  });
  
  return identifier;
}

/**
 * Cancel all scheduled notifications
 */
export async function cancelAllScheduledNotifications(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

// Store callback for quote reading
let onQuoteReadCallback: ((entry: HistoryEntry) => void) | null = null;

export function setOnQuoteReadCallback(callback: (entry: HistoryEntry) => void): void {
  onQuoteReadCallback = callback;
}

/**
 * Process a quote - show notification, play audio, and log history
 */
export async function processQuote(): Promise<HistoryEntry | null> {
  try {
    const [quotes, categories, settings] = await Promise.all([
      getQuotes(),
      getCategories(),
      getSettings(),
    ]);
    
    if (quotes.length === 0 || !settings.isActive) {
      return null;
    }
    
    const quote = selectQuoteByProbability(quotes, categories);
    if (!quote) return null;
    
    // Create history entry
    const historyEntry: HistoryEntry = {
      id: Date.now().toString(),
      quoteId: quote.id,
      quoteText: quote.text,
      category: quote.category,
      timestamp: Date.now(),
    };
    
    // Save to history
    await addHistoryEntry(historyEntry);
    
    // Show notification
    await showQuoteNotification(quote);
    
    // Play audio (TTS or recorded)
    try {
      await playQuote(quote);
    } catch (error) {
      console.error('Error playing quote:', error);
    }
    
    // Notify callback if set
    if (onQuoteReadCallback) {
      onQuoteReadCallback(historyEntry);
    }
    
    return historyEntry;
  } catch (error) {
    console.error('Error processing quote:', error);
    return null;
  }
}

// Define background task
TaskManager.defineTask(BACKGROUND_TASK_NAME, async () => {
  try {
    const settings = await getSettings();
    if (!settings.isActive) {
      return BackgroundFetch.BackgroundFetchResult.NoData;
    }
    
    const result = await processQuote();
    return result 
      ? BackgroundFetch.BackgroundFetchResult.NewData 
      : BackgroundFetch.BackgroundFetchResult.NoData;
  } catch (error) {
    console.error('Background task error:', error);
    return BackgroundFetch.BackgroundFetchResult.Failed;
  }
});

/**
 * Register background fetch task
 * Note: Background tasks only work in standalone/dev builds, not in Expo Go
 */
export async function registerBackgroundTask(intervalSeconds: number): Promise<void> {
  try {
    // Check if already registered
    const isRegistered = await TaskManager.isTaskRegisteredAsync(BACKGROUND_TASK_NAME);
    if (isRegistered) {
      console.log('Background task already registered');
      return;
    }
    
    await BackgroundFetch.registerTaskAsync(BACKGROUND_TASK_NAME, {
      minimumInterval: Math.max(60, intervalSeconds), // Minimum 60 seconds
      stopOnTerminate: false,
      startOnBoot: true,
    });
    console.log('Background task registered');
  } catch (error: any) {
    // This is expected in Expo Go - background tasks require native builds
    if (error?.message?.includes('not supported') || error?.code === 'E_BACKGROUND_FETCH_UNAVAILABLE') {
      console.log('Background tasks not available (requires native build)');
    } else {
      console.warn('Could not register background task:', error?.message || error);
    }
  }
}

/**
 * Unregister background fetch task
 */
export async function unregisterBackgroundTask(): Promise<void> {
  try {
    // Only unregister if actually registered
    const isRegistered = await TaskManager.isTaskRegisteredAsync(BACKGROUND_TASK_NAME);
    if (!isRegistered) {
      console.log('Background task not registered, skipping unregister');
      return;
    }
    
    await BackgroundFetch.unregisterTaskAsync(BACKGROUND_TASK_NAME);
    console.log('Background task unregistered');
  } catch (error: any) {
    // Silently ignore - task might not exist in Expo Go
    console.log('Could not unregister background task (may not be available)');
  }
}

/**
 * Check if background task is registered
 */
export async function isBackgroundTaskRegistered(): Promise<boolean> {
  return TaskManager.isTaskRegisteredAsync(BACKGROUND_TASK_NAME);
}
