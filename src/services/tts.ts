import * as Speech from 'expo-speech';
import { Audio } from 'expo-av';
import { Quote } from '../types';

let currentSound: Audio.Sound | null = null;

/**
 * Detect if text is primarily Chinese
 */
function isChinese(text: string): boolean {
  const chineseRegex = /[\u4e00-\u9fff]/g;
  const matches = text.match(chineseRegex);
  if (!matches) return false;
  // If more than 30% Chinese characters, consider it Chinese
  return matches.length / text.length > 0.3;
}

/**
 * Get the best voice for the given language
 * Prioritizes exact match, then natural-sounding voices
 */
async function getBestVoice(language: string): Promise<Speech.Voice | null> {
  const voices = await Speech.getAvailableVoicesAsync();
  const langLower = language.toLowerCase();
  
  // First try exact match (e.g., zh-HK for Cantonese)
  let langVoices = voices.filter(v => 
    v.language.toLowerCase() === langLower ||
    v.language.toLowerCase().replace('_', '-') === langLower
  );
  
  // If no exact match, try matching with region variants (zh-HK, zh-TW, yue-HK for Cantonese)
  if (langVoices.length === 0 && langLower === 'zh-hk') {
    langVoices = voices.filter(v => {
      const vLang = v.language.toLowerCase();
      return vLang.includes('yue') || // Cantonese language code
             vLang === 'zh-hk' || 
             vLang === 'zh_hk' ||
             v.identifier.toLowerCase().includes('cantonese') ||
             v.identifier.toLowerCase().includes('hong');
    });
  }
  
  // Fall back to language family (e.g., zh for any Chinese)
  if (langVoices.length === 0) {
    const langFamily = langLower.split('-')[0];
    langVoices = voices.filter(v => 
      v.language.toLowerCase().startsWith(langFamily)
    );
  }
  
  if (langVoices.length === 0) return null;
  
  // Prefer enhanced/premium voices
  const premiumVoice = langVoices.find(v => 
    v.identifier.toLowerCase().includes('enhanced') ||
    v.identifier.toLowerCase().includes('premium') ||
    v.identifier.toLowerCase().includes('neural') ||
    v.quality === 'Enhanced'
  );
  
  return premiumVoice || langVoices[0];
}

/**
 * Speak text using TTS
 */
export async function speakText(
  text: string,
  ttsLanguage: string = 'auto'
): Promise<void> {
  // Stop any ongoing speech
  await Speech.stop();
  
  // Auto-detect language if not set, or use specified
  const detectedLang = isChinese(text) ? 'zh-CN' : 'en-US';
  let language = ttsLanguage === 'auto' ? detectedLang : ttsLanguage;
  
  // Try to get the best voice
  const voice = await getBestVoice(language);
  
  // If we found a voice, use its language code for better compatibility
  const effectiveLanguage = voice?.language || language;
  
  console.log(`TTS: requested=${ttsLanguage}, using=${effectiveLanguage}, voice=${voice?.identifier || 'default'}`);
  
  return new Promise((resolve, reject) => {
    Speech.speak(text, {
      language: effectiveLanguage,
      rate: 1.0,
      pitch: 1.0,
      voice: voice?.identifier,
      onDone: () => resolve(),
      onError: (error) => reject(error),
      onStopped: () => resolve(),
    });
  });
}

/**
 * Play recorded audio file
 */
export async function playRecordedAudio(uri: string): Promise<void> {
  try {
    // Stop any currently playing audio
    if (currentSound) {
      await currentSound.unloadAsync();
      currentSound = null;
    }
    
    const { sound } = await Audio.Sound.createAsync(
      { uri },
      { shouldPlay: true }
    );
    currentSound = sound;
    
    // Set up completion listener
    sound.setOnPlaybackStatusUpdate((status) => {
      if (status.isLoaded && status.didJustFinish) {
        sound.unloadAsync();
        currentSound = null;
      }
    });
  } catch (error) {
    console.error('Error playing audio:', error);
    throw error;
  }
}

/**
 * Stop any ongoing playback
 */
export async function stopPlayback(): Promise<void> {
  await Speech.stop();
  if (currentSound) {
    await currentSound.stopAsync();
    await currentSound.unloadAsync();
    currentSound = null;
  }
}

/**
 * Speak or play a quote based on its settings
 */
export async function playQuote(quote: Quote): Promise<void> {
  if (!quote.useTTS && quote.audioUri) {
    await playRecordedAudio(quote.audioUri);
  } else {
    await speakText(quote.text, quote.ttsLanguage || 'auto');
  }
}

/**
 * Get available TTS voices
 */
export async function getAvailableVoices(): Promise<Speech.Voice[]> {
  return Speech.getAvailableVoicesAsync();
}
