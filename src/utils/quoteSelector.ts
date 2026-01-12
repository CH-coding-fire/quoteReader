import { Quote, Category, NO_CATEGORY } from '../types';

// Track last played quote to avoid immediate repetition
let lastPlayedQuoteId: string | null = null;

/**
 * Selects a quote based on weighted random selection by category probability
 */
export function selectQuoteByProbability(
  quotes: Quote[],
  categories: Category[]
): Quote | null {
  if (quotes.length === 0) return null;
  
  // If only 1 quote, just return it
  if (quotes.length === 1) return quotes[0];

  // Build category probability map
  const categoryProbMap = new Map<string, number>();
  categories.forEach(cat => {
    if (cat.probability > 0) {
      categoryProbMap.set(cat.name, cat.probability);
    }
  });

  // Get quotes that could be selected (excluding last played if possible)
  let availableQuotes = quotes.filter(q => q.id !== lastPlayedQuoteId);
  if (availableQuotes.length === 0) {
    availableQuotes = quotes; // Fall back to all if only 1 quote
  }

  let selectedQuote: Quote | null = null;

  // If we have category probabilities set, use weighted selection
  if (categoryProbMap.size > 0) {
    // Pick category based on probability
    const rand = Math.random() * 100;
    let cumulative = 0;
    let selectedCategory: string | null = null;

    for (const [catName, prob] of categoryProbMap) {
      cumulative += prob;
      if (rand < cumulative) {
        selectedCategory = catName;
        break;
      }
    }

    // If we got a category, filter quotes by it
    if (selectedCategory) {
      const categoryQuotes = availableQuotes.filter(q => q.category === selectedCategory);
      if (categoryQuotes.length > 0) {
        // Random quote from category
        const randomIndex = Math.floor(Math.random() * categoryQuotes.length);
        selectedQuote = categoryQuotes[randomIndex];
      }
    }
  }

  // Fallback: pure random from available quotes
  if (!selectedQuote) {
    const randomIndex = Math.floor(Math.random() * availableQuotes.length);
    selectedQuote = availableQuotes[randomIndex];
  }

  // Remember this quote to avoid immediate repetition
  if (selectedQuote) {
    lastPlayedQuoteId = selectedQuote.id;
    console.log(`Selected quote: "${selectedQuote.text.substring(0, 30)}..." (category: ${selectedQuote.category})`);
  }

  return selectedQuote;
}

/**
 * Reset the last played tracking (e.g., when quotes are deleted)
 */
export function resetLastPlayed(): void {
  lastPlayedQuoteId = null;
}

/**
 * Validates and normalizes probabilities to sum to 100
 */
export function normalizeProbabilities(categories: Category[]): Category[] {
  const total = categories.reduce((sum, cat) => sum + cat.probability, 0);
  
  if (total === 0) {
    // Distribute evenly
    const probEach = 100 / categories.length;
    return categories.map(cat => ({ ...cat, probability: probEach }));
  }
  
  if (total === 100) {
    return categories;
  }

  // Scale to make sum = 100
  const scale = 100 / total;
  return categories.map(cat => ({
    ...cat,
    probability: Math.round(cat.probability * scale * 10) / 10,
  }));
}

/**
 * Calculate remaining probability after user assignments
 */
export function getRemainingProbability(categories: Category[]): number {
  const total = categories.reduce((sum, cat) => sum + cat.probability, 0);
  return Math.max(0, 100 - total);
}
