import React from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { HistoryEntry } from '../types';

export default function HistoryScreen() {
  const { history, clearHistory } = useApp();

  const handleClearHistory = () => {
    Alert.alert('Clear', 'Clear all history?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: clearHistory },
    ]);
  };

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (isToday) return `Today ${time}`;
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    if (date.toDateString() === yesterday.toDateString()) return `Yesterday ${time}`;
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ' + time;
  };

  const renderHistoryItem = ({ item, index }: { item: HistoryEntry; index: number }) => (
    <View style={[styles.card, index === 0 && styles.latestCard]}>
      {index === 0 && <View style={styles.latestBadge}><Text style={styles.latestText}>Latest</Text></View>}
      <Text style={styles.timestamp}>{formatDate(item.timestamp)}</Text>
      <Text style={styles.quoteText} numberOfLines={2}>"{item.quoteText}"</Text>
      <View style={styles.catBadge}>
        <Text style={styles.catText}>{item.category}</Text>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      {history.length > 0 && (
        <View style={styles.header}>
          <Text style={styles.headerText}>{history.length} read</Text>
          <TouchableOpacity onPress={handleClearHistory}>
            <Text style={styles.clearBtn}>Clear</Text>
          </TouchableOpacity>
        </View>
      )}

      {history.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyIcon}>📜</Text>
          <Text style={styles.emptyText}>No history yet</Text>
        </View>
      ) : (
        <FlatList
          data={history}
          keyExtractor={(item) => item.id}
          renderItem={renderHistoryItem}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0a0f' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1a1a24',
  },
  headerText: { color: '#888', fontSize: 12 },
  clearBtn: { color: '#ff3b30', fontSize: 12, fontWeight: '600' },
  list: { padding: 12 },
  card: {
    backgroundColor: '#1a1a24',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#2a2a3a',
  },
  latestCard: { borderColor: '#ff6b35' },
  latestBadge: {
    position: 'absolute',
    top: -8,
    right: 12,
    backgroundColor: '#ff6b35',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  latestText: { color: '#fff', fontSize: 9, fontWeight: '700', textTransform: 'uppercase' },
  timestamp: { color: '#666', fontSize: 11, marginBottom: 6 },
  quoteText: { color: '#e8e8e8', fontSize: 13, lineHeight: 18, fontStyle: 'italic', marginBottom: 8 },
  catBadge: { alignSelf: 'flex-start', backgroundColor: '#2a2a3a', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  catText: { color: '#ff6b35', fontSize: 10, fontWeight: '600' },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyIcon: { fontSize: 40, marginBottom: 8 },
  emptyText: { color: '#888', fontSize: 14 },
});
