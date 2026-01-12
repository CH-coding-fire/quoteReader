import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Alert,
  Switch,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { Category, NO_CATEGORY } from '../types';
import { getRemainingProbability, normalizeProbabilities } from '../utils/quoteSelector';
import AsyncStorage from '@react-native-async-storage/async-storage';

const LAST_READ_KEY = '@last_quote_read_time';

export default function SettingsScreen() {
  const { 
    settings, 
    updateSettings, 
    toggleActive, 
    categories, 
    updateCategoryProbabilities,
    deleteCategory,
    quotes,
    triggerQuote,
  } = useApp();
  
  const [localCategories, setLocalCategories] = useState<Category[]>(categories);
  const [minutesInput, setMinutesInput] = useState(settings.intervalMinutes.toString());
  const [secondsInput, setSecondsInput] = useState((settings.intervalSeconds || 0).toString());
  const [timeRemaining, setTimeRemaining] = useState<number>(0);
  const [lastReadTime, setLastReadTime] = useState<number>(Date.now());
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Load last read time
  useEffect(() => {
    const loadLastReadTime = async () => {
      const stored = await AsyncStorage.getItem(LAST_READ_KEY);
      if (stored) {
        setLastReadTime(parseInt(stored));
      } else {
        const now = Date.now();
        setLastReadTime(now);
        await AsyncStorage.setItem(LAST_READ_KEY, now.toString());
      }
    };
    loadLastReadTime();
  }, []);

  // Update countdown timer
  useEffect(() => {
    if (!settings.isActive) {
      setTimeRemaining(0);
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    const totalIntervalMs = (settings.intervalMinutes * 60 + (settings.intervalSeconds || 0)) * 1000;

    const updateTimer = async () => {
      // Re-read from storage to stay in sync with AppContext timer
      const stored = await AsyncStorage.getItem(LAST_READ_KEY);
      const currentLastRead = stored ? parseInt(stored) : lastReadTime;
      if (stored && parseInt(stored) !== lastReadTime) {
        setLastReadTime(parseInt(stored));
      }
      
      const elapsed = Date.now() - currentLastRead;
      const remaining = Math.max(0, totalIntervalMs - elapsed);
      setTimeRemaining(Math.ceil(remaining / 1000));
    };

    updateTimer();
    timerRef.current = setInterval(updateTimer, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [settings.isActive, settings.intervalMinutes, settings.intervalSeconds, lastReadTime]);

  const formatTimeRemaining = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    if (mins > 0) {
      return `${mins}m ${secs.toString().padStart(2, '0')}s`;
    }
    return `${secs}s`;
  };

  useEffect(() => {
    setLocalCategories(categories);
  }, [categories]);

  useEffect(() => {
    setMinutesInput(settings.intervalMinutes.toString());
    setSecondsInput((settings.intervalSeconds || 0).toString());
  }, [settings.intervalMinutes, settings.intervalSeconds]);

  const quoteCategoriesSet = new Set(quotes.map(q => q.category));
  const explicitCategories = new Set(localCategories.map(c => c.name));
  const unassignedCategories = [...quoteCategoriesSet].filter(c => !explicitCategories.has(c));

  const handleProbabilityChange = (categoryId: string, value: string) => {
    const numValue = parseFloat(value) || 0;
    const clampedValue = Math.max(0, Math.min(100, numValue));
    setLocalCategories(prev => 
      prev.map(cat => cat.id === categoryId ? { ...cat, probability: clampedValue } : cat)
    );
  };

  const handleSaveProbabilities = async () => {
    const total = localCategories.reduce((sum, cat) => sum + cat.probability, 0);
    if (Math.abs(total - 100) > 0.1) {
      Alert.alert(
        'Error',
        `Total is ${total.toFixed(1)}%. Normalize to 100%?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Normalize',
            onPress: async () => {
              const normalized = normalizeProbabilities(localCategories);
              setLocalCategories(normalized);
              await updateCategoryProbabilities(normalized);
            },
          },
        ]
      );
      return;
    }
    await updateCategoryProbabilities(localCategories);
    Alert.alert('Saved', 'Probabilities saved!');
  };

  const handleIntervalChange = async () => {
    const minutes = Math.max(0, Math.min(60, parseInt(minutesInput) || 0));
    const seconds = Math.max(0, Math.min(59, parseInt(secondsInput) || 0));
    // Ensure at least 3 seconds total
    const totalSecs = minutes * 60 + seconds;
    if (totalSecs < 3) {
      Alert.alert('Too short', 'Minimum interval is 3 seconds.');
      setMinutesInput(settings.intervalMinutes.toString());
      setSecondsInput((settings.intervalSeconds || 0).toString());
      return;
    }
    setMinutesInput(minutes.toString());
    setSecondsInput(seconds.toString());
    await updateSettings({ intervalMinutes: minutes, intervalSeconds: seconds });
  };

  const handleDeleteCategory = (category: Category) => {
    if (category.name === NO_CATEGORY) {
      Alert.alert('Cannot Delete', '"no category" cannot be deleted.');
      return;
    }
    Alert.alert('Delete', `Delete "${category.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteCategory(category.id) },
    ]);
  };

  const handleTestQuote = async () => {
    if (quotes.length === 0) {
      Alert.alert('No Quotes', 'Add quotes first.');
      return;
    }
    await triggerQuote();
    // Reset timer after manual trigger
    const now = Date.now();
    setLastReadTime(now);
    await AsyncStorage.setItem(LAST_READ_KEY, now.toString());
  };

  const totalProbability = localCategories.reduce((sum, cat) => sum + cat.probability, 0);

  return (
    <ScrollView style={styles.container}>
      <View style={styles.content}>
        {/* Active Toggle */}
        <View style={styles.section}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Quote Reader Active</Text>
              <Text style={styles.rowSub}>Read quotes at interval</Text>
            </View>
            <Switch
              value={settings.isActive}
              onValueChange={toggleActive}
              trackColor={{ false: '#2a2a3a', true: '#ff6b35' }}
              thumbColor="#fff"
            />
          </View>
          {settings.isActive && timeRemaining > 0 && (
            <View style={styles.timerRow}>
              <Text style={styles.timerLabel}>Next quote in:</Text>
              <Text style={styles.timerValue}>{formatTimeRemaining(timeRemaining)}</Text>
            </View>
          )}
        </View>

        {/* Interval */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Interval</Text>
          <View style={styles.intervalRow}>
            <TextInput
              style={styles.intervalInput}
              value={minutesInput}
              onChangeText={setMinutesInput}
              onBlur={handleIntervalChange}
              keyboardType="numeric"
              maxLength={2}
            />
            <Text style={styles.intervalLabel}>min</Text>
            <TextInput
              style={styles.intervalInput}
              value={secondsInput}
              onChangeText={setSecondsInput}
              onBlur={handleIntervalChange}
              keyboardType="numeric"
              maxLength={2}
            />
            <Text style={styles.intervalLabel}>sec</Text>
          </View>
        </View>

        {/* Category Probabilities */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Category Probabilities</Text>
          <View style={styles.totalRow}>
            <Text style={[styles.totalText, Math.abs(totalProbability - 100) < 0.1 ? styles.valid : styles.invalid]}>
              Total: {totalProbability.toFixed(0)}%
            </Text>
          </View>

          {localCategories.map(category => (
            <View key={category.id} style={styles.probRow}>
              <Text style={styles.catName} numberOfLines={1}>{category.name}</Text>
              {category.name !== NO_CATEGORY && (
                <TouchableOpacity onPress={() => handleDeleteCategory(category)} style={styles.delBtn}>
                  <Text style={styles.delText}>✕</Text>
                </TouchableOpacity>
              )}
              <View style={styles.probInputWrap}>
                <TextInput
                  style={styles.probInput}
                  value={category.probability.toString()}
                  onChangeText={(v) => handleProbabilityChange(category.id, v)}
                  keyboardType="numeric"
                  maxLength={3}
                />
                <Text style={styles.percent}>%</Text>
              </View>
            </View>
          ))}

          {unassignedCategories.length > 0 && (
            <View style={styles.unassigned}>
              <Text style={styles.unassignedTitle}>Unassigned:</Text>
              <Text style={styles.unassignedList}>{unassignedCategories.join(', ')}</Text>
            </View>
          )}

          <TouchableOpacity style={styles.saveBtn} onPress={handleSaveProbabilities}>
            <Text style={styles.saveBtnText}>Save Probabilities</Text>
          </TouchableOpacity>
        </View>

        {/* Test */}
        <View style={styles.section}>
          <TouchableOpacity style={styles.testBtn} onPress={handleTestQuote}>
            <Text style={styles.testBtnText}>🎲 Test Random Quote</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0a0f' },
  content: { padding: 12 },
  section: {
    backgroundColor: '#1a1a24',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#2a2a3a',
  },
  sectionTitle: { color: '#fff', fontSize: 14, fontWeight: '700', marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowTitle: { color: '#fff', fontSize: 14, fontWeight: '600' },
  rowSub: { color: '#666', fontSize: 11, marginTop: 2 },
  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#2a2a3a',
    gap: 8,
  },
  timerLabel: { color: '#888', fontSize: 12 },
  timerValue: { color: '#ff6b35', fontSize: 16, fontWeight: '700' },
  intervalRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  intervalInput: {
    backgroundColor: '#2a2a3a',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    width: 50,
    textAlign: 'center',
  },
  intervalLabel: { color: '#888', fontSize: 13 },
  totalRow: { backgroundColor: '#2a2a3a', borderRadius: 6, padding: 10, marginBottom: 10 },
  totalText: { fontSize: 14, fontWeight: '700', textAlign: 'center' },
  valid: { color: '#4cd964' },
  invalid: { color: '#ff3b30' },
  probRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#2a2a3a' },
  catName: { flex: 1, color: '#fff', fontSize: 13 },
  delBtn: { padding: 4, marginRight: 8 },
  delText: { color: '#ff3b30', fontSize: 12 },
  probInputWrap: { flexDirection: 'row', alignItems: 'center' },
  probInput: {
    backgroundColor: '#2a2a3a',
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    color: '#ff6b35',
    fontSize: 14,
    fontWeight: '600',
    width: 50,
    textAlign: 'right',
  },
  percent: { color: '#888', fontSize: 13, marginLeft: 4 },
  unassigned: { backgroundColor: '#2a2a3a', borderRadius: 6, padding: 8, marginTop: 10 },
  unassignedTitle: { color: '#ffcc00', fontSize: 11, fontWeight: '600' },
  unassignedList: { color: '#888', fontSize: 11, marginTop: 2 },
  saveBtn: { backgroundColor: '#ff6b35', borderRadius: 6, padding: 12, alignItems: 'center', marginTop: 12 },
  saveBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  testBtn: { backgroundColor: '#2a2a3a', borderRadius: 8, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: '#ff6b35' },
  testBtnText: { color: '#ff6b35', fontSize: 14, fontWeight: '600' },
});
