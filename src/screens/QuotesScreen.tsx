import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  TextInput,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { Quote, NO_CATEGORY } from '../types';

interface QuotesScreenProps {
  navigation: any;
}

export default function QuotesScreen({ navigation }: QuotesScreenProps) {
  const { quotes, categories, deleteQuote } = useApp();
  const [searchText, setSearchText] = useState('');
  const [filterCategory, setFilterCategory] = useState<string | null>(null);

  const filteredQuotes = quotes.filter(quote => {
    const matchesSearch = searchText === '' || 
      quote.text.toLowerCase().includes(searchText.toLowerCase());
    const matchesCategory = !filterCategory || quote.category === filterCategory;
    return matchesSearch && matchesCategory;
  });

  const handleDelete = (quote: Quote) => {
    Alert.alert(
      'Delete Quote',
      `Delete "${quote.text.substring(0, 40)}..."?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: () => deleteQuote(quote.id),
        },
      ]
    );
  };

  const renderQuoteItem = ({ item }: { item: Quote }) => (
    <TouchableOpacity
      style={styles.quoteCard}
      onPress={() => navigation.navigate('EditQuote', { quote: item })}
      onLongPress={() => handleDelete(item)}
    >
      <Text style={styles.quoteText} numberOfLines={2}>
        "{item.text}"
      </Text>
      <View style={styles.quoteFooter}>
        <View style={styles.categoryBadge}>
          <Text style={styles.categoryText}>{item.category}</Text>
        </View>
        <Text style={styles.audioText}>
          {item.useTTS ? '🔊' : item.audioUri ? '🎤' : '🔊'}
        </Text>
      </View>
    </TouchableOpacity>
  );

  const uniqueCategories = [...new Set(quotes.map(q => q.category))];

  return (
    <View style={styles.container}>
      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search quotes..."
          placeholderTextColor="#666"
          value={searchText}
          onChangeText={setSearchText}
        />
      </View>

      {/* Category Filter */}
      <View style={styles.filterContainer}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={[null, ...uniqueCategories]}
          keyExtractor={(item) => item || 'all'}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[
                styles.filterChip,
                filterCategory === item && styles.filterChipActive,
              ]}
              onPress={() => setFilterCategory(item)}
            >
              <Text style={[
                styles.filterChipText,
                filterCategory === item && styles.filterChipTextActive,
              ]}>
                {item || 'All'}
              </Text>
            </TouchableOpacity>
          )}
        />
      </View>

      {/* Quotes List */}
      {filteredQuotes.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>📝</Text>
          <Text style={styles.emptyText}>No quotes yet</Text>
          <Text style={styles.emptySubtext}>Tap + to add your first quote</Text>
        </View>
      ) : (
        <FlatList
          data={filteredQuotes}
          keyExtractor={(item) => item.id}
          renderItem={renderQuoteItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Add Button */}
      <TouchableOpacity
        style={styles.addButton}
        onPress={() => navigation.navigate('AddQuote')}
      >
        <Text style={styles.addButtonText}>+</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0f',
  },
  searchContainer: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchInput: {
    backgroundColor: '#1a1a24',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#fff',
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#2a2a3a',
  },
  filterContainer: {
    paddingHorizontal: 12,
    paddingBottom: 6,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: '#1a1a24',
    marginRight: 6,
    borderWidth: 1,
    borderColor: '#2a2a3a',
  },
  filterChipActive: {
    backgroundColor: '#ff6b35',
    borderColor: '#ff6b35',
  },
  filterChipText: {
    color: '#888',
    fontSize: 12,
  },
  filterChipTextActive: {
    color: '#fff',
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: 12,
    paddingTop: 4,
    paddingBottom: 70,
  },
  quoteCard: {
    backgroundColor: '#1a1a24',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#2a2a3a',
  },
  quoteText: {
    color: '#e8e8e8',
    fontSize: 14,
    lineHeight: 20,
    fontStyle: 'italic',
  },
  quoteFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  categoryBadge: {
    backgroundColor: '#2a2a3a',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  categoryText: {
    color: '#ff6b35',
    fontSize: 11,
    fontWeight: '600',
  },
  audioText: {
    color: '#666',
    fontSize: 12,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 4,
  },
  emptySubtext: {
    color: '#666',
    fontSize: 13,
  },
  addButton: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#ff6b35',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#ff6b35',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  addButtonText: {
    color: '#fff',
    fontSize: 28,
    fontWeight: '300',
    marginTop: -2,
  },
});
