import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  Modal,
  FlatList,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { Audio } from 'expo-av';
import { useApp } from '../context/AppContext';
import { Quote, NO_CATEGORY } from '../types';
import { startRecording, stopRecording, cancelRecording, deleteAudioFile } from '../services/audioRecorder';
import { speakText } from '../services/tts';

interface AddQuoteScreenProps {
  navigation: any;
  route: any;
}

const LANGUAGES = [
  { label: 'Auto-detect', value: 'auto' },
  { label: 'English (US)', value: 'en-US' },
  { label: 'English (UK)', value: 'en-GB' },
  { label: 'Chinese (Mandarin)', value: 'zh-CN' },
  { label: 'Chinese (Cantonese)', value: 'zh-HK' },
  { label: 'Japanese', value: 'ja-JP' },
  { label: 'Korean', value: 'ko-KR' },
  { label: 'Spanish', value: 'es-ES' },
  { label: 'French', value: 'fr-FR' },
  { label: 'German', value: 'de-DE' },
];

export default function AddQuoteScreen({ navigation, route }: AddQuoteScreenProps) {
  const { addQuote, updateQuote, categories, addCategory } = useApp();
  const editingQuote: Quote | undefined = route.params?.quote;
  
  const [text, setText] = useState(editingQuote?.text || '');
  const [category, setCategory] = useState(editingQuote?.category || NO_CATEGORY);
  const [useTTS, setUseTTS] = useState(editingQuote?.useTTS ?? true);
  const [ttsLanguage, setTtsLanguage] = useState(editingQuote?.ttsLanguage || 'auto');
  const [audioUri, setAudioUri] = useState<string | undefined>(editingQuote?.audioUri);
  
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [sound, setSound] = useState<Audio.Sound | null>(null);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isRecording) {
      interval = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);
    } else {
      setRecordingDuration(0);
    }
    return () => clearInterval(interval);
  }, [isRecording]);

  useEffect(() => {
    return () => {
      if (sound) {
        sound.unloadAsync();
      }
    };
  }, [sound]);

  const handleStartRecording = async () => {
    try {
      await startRecording();
      setIsRecording(true);
    } catch (error) {
      Alert.alert('Error', 'Failed to start recording.');
    }
  };

  const handleStopRecording = async () => {
    try {
      const uri = await stopRecording();
      setIsRecording(false);
      if (uri) {
        if (audioUri) await deleteAudioFile(audioUri);
        setAudioUri(uri);
        setUseTTS(false);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to save recording.');
    }
  };

  const handleCancelRecording = async () => {
    await cancelRecording();
    setIsRecording(false);
  };

  const handlePlayRecording = async () => {
    if (!audioUri) return;
    try {
      if (isPlaying && sound) {
        await sound.stopAsync();
        setIsPlaying(false);
        return;
      }
      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri: audioUri },
        { shouldPlay: true }
      );
      setSound(newSound);
      setIsPlaying(true);
      newSound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) {
          setIsPlaying(false);
        }
      });
    } catch (error) {
      Alert.alert('Error', 'Failed to play recording.');
    }
  };

  const handleDeleteRecording = async () => {
    if (audioUri) {
      await deleteAudioFile(audioUri);
      setAudioUri(undefined);
      setUseTTS(true);
    }
  };

  const handlePreviewTTS = async () => {
    if (!text.trim()) {
      Alert.alert('No text', 'Enter some text to preview.');
      return;
    }
    try {
      await speakText(text, ttsLanguage);
    } catch (error) {
      Alert.alert('Error', 'Failed to play TTS.');
    }
  };

  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) return;
    const existing = categories.find(
      c => c.name.toLowerCase() === newCategoryName.toLowerCase()
    );
    if (existing) {
      Alert.alert('Exists', 'Category already exists.');
      return;
    }
    await addCategory(newCategoryName.trim());
    setCategory(newCategoryName.trim());
    setNewCategoryName('');
    setShowCategoryModal(false);
  };

  const handleSave = async () => {
    if (!text.trim()) {
      Alert.alert('Empty', 'Please enter quote text.');
      return;
    }
    if (editingQuote) {
      await updateQuote({
        ...editingQuote,
        text: text.trim(),
        category,
        useTTS,
        ttsLanguage,
        audioUri: useTTS ? undefined : audioUri,
      });
    } else {
      await addQuote({
        text: text.trim(),
        category,
        useTTS,
        ttsLanguage,
        audioUri: useTTS ? undefined : audioUri,
      });
    }
    navigation.goBack();
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.content}>
        {/* Quote Text */}
        <View style={styles.section}>
          <Text style={styles.label}>Quote Text</Text>
          <TextInput
            style={styles.textArea}
            placeholder="Enter your quote..."
            placeholderTextColor="#666"
            value={text}
            onChangeText={setText}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
        </View>

        {/* Category */}
        <View style={styles.section}>
          <Text style={styles.label}>Category</Text>
          <TouchableOpacity
            style={styles.selector}
            onPress={() => setShowCategoryModal(true)}
          >
            <Text style={styles.selectorText}>{category}</Text>
            <Text style={styles.arrow}>▼</Text>
          </TouchableOpacity>
        </View>

        {/* Audio Type */}
        <View style={styles.section}>
          <Text style={styles.label}>Audio</Text>
          <View style={styles.toggleRow}>
            <TouchableOpacity
              style={[styles.toggleBtn, useTTS && styles.toggleBtnActive]}
              onPress={() => setUseTTS(true)}
            >
              <Text style={[styles.toggleText, useTTS && styles.toggleTextActive]}>
                🔊 TTS
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.toggleBtn, !useTTS && styles.toggleBtnActive]}
              onPress={() => setUseTTS(false)}
            >
              <Text style={[styles.toggleText, !useTTS && styles.toggleTextActive]}>
                🎤 Record
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* TTS Language & Preview */}
        {useTTS && (
          <View style={styles.section}>
            <Text style={styles.label}>TTS Language</Text>
            <View style={styles.pickerWrap}>
              <Picker
                selectedValue={ttsLanguage}
                onValueChange={setTtsLanguage}
                style={styles.picker}
                dropdownIconColor="#ff6b35"
                mode="dropdown"
              >
                {LANGUAGES.map(lang => (
                  <Picker.Item 
                    key={lang.value} 
                    label={lang.label} 
                    value={lang.value}
                    color="#fff"
                    style={styles.pickerItem}
                  />
                ))}
              </Picker>
            </View>
            <TouchableOpacity style={styles.previewBtn} onPress={handlePreviewTTS}>
              <Text style={styles.previewBtnText}>▶ Test TTS</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Recording */}
        {!useTTS && (
          <View style={styles.recordSection}>
            {isRecording ? (
              <>
                <View style={styles.recordingStatus}>
                  <View style={styles.recordDot} />
                  <Text style={styles.recordTime}>{formatDuration(recordingDuration)}</Text>
                </View>
                <View style={styles.recordBtns}>
                  <TouchableOpacity style={styles.stopBtn} onPress={handleStopRecording}>
                    <Text style={styles.stopBtnText}>⏹ Save</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.cancelBtn} onPress={handleCancelRecording}>
                    <Text style={styles.cancelBtnText}>✕</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : audioUri ? (
              <View style={styles.audioSaved}>
                <Text style={styles.savedText}>✓ Saved</Text>
                <View style={styles.audioBtns}>
                  <TouchableOpacity style={styles.playBtn} onPress={handlePlayRecording}>
                    <Text style={styles.playBtnText}>{isPlaying ? '⏹' : '▶'}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.reRecordBtn} onPress={handleStartRecording}>
                    <Text style={styles.reRecordText}>🎤</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.deleteBtn} onPress={handleDeleteRecording}>
                    <Text style={styles.deleteBtnText}>🗑</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <TouchableOpacity style={styles.startRecordBtn} onPress={handleStartRecording}>
                <Text style={styles.startRecordText}>🎤 Start Recording</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Save */}
        <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
          <Text style={styles.saveBtnText}>
            {editingQuote ? 'Update' : 'Save'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Category Modal */}
      <Modal
        visible={showCategoryModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowCategoryModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Category</Text>
            <FlatList
              data={categories}
              keyExtractor={(item) => item.id}
              style={styles.categoryList}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.catItem, category === item.name && styles.catItemActive]}
                  onPress={() => {
                    setCategory(item.name);
                    setShowCategoryModal(false);
                  }}
                >
                  <Text style={[styles.catItemText, category === item.name && styles.catItemTextActive]}>
                    {item.name}
                  </Text>
                </TouchableOpacity>
              )}
            />
            <View style={styles.newCatRow}>
              <TextInput
                style={styles.newCatInput}
                placeholder="New category..."
                placeholderTextColor="#666"
                value={newCategoryName}
                onChangeText={setNewCategoryName}
              />
              <TouchableOpacity style={styles.addCatBtn} onPress={handleAddCategory}>
                <Text style={styles.addCatText}>Add</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={() => setShowCategoryModal(false)}>
              <Text style={styles.closeBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0a0f' },
  content: { padding: 14 },
  section: { marginBottom: 14 },
  label: { color: '#888', fontSize: 12, fontWeight: '600', marginBottom: 6, textTransform: 'uppercase' },
  textArea: {
    backgroundColor: '#1a1a24',
    borderRadius: 8,
    padding: 12,
    color: '#fff',
    fontSize: 14,
    minHeight: 100,
    borderWidth: 1,
    borderColor: '#2a2a3a',
    lineHeight: 20,
  },
  selector: {
    backgroundColor: '#1a1a24',
    borderRadius: 8,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2a2a3a',
  },
  selectorText: { color: '#fff', fontSize: 14 },
  arrow: { color: '#666', fontSize: 10 },
  toggleRow: { flexDirection: 'row', gap: 8 },
  toggleBtn: {
    flex: 1,
    backgroundColor: '#1a1a24',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2a2a3a',
  },
  toggleBtnActive: { backgroundColor: '#ff6b35', borderColor: '#ff6b35' },
  toggleText: { color: '#888', fontSize: 13, fontWeight: '600' },
  toggleTextActive: { color: '#fff' },
  pickerWrap: { backgroundColor: '#1a1a24', borderRadius: 8, overflow: 'hidden', borderWidth: 1, borderColor: '#2a2a3a', marginBottom: 10 },
  picker: { color: '#fff', height: 50, backgroundColor: '#1a1a24' },
  pickerItem: { backgroundColor: '#1a1a24', color: '#fff', fontSize: 14 },
  previewBtn: { backgroundColor: '#2a2a3a', borderRadius: 8, padding: 12, alignItems: 'center' },
  previewBtnText: { color: '#ff6b35', fontSize: 14, fontWeight: '600' },
  recordSection: {
    backgroundColor: '#1a1a24',
    borderRadius: 8,
    padding: 14,
    borderWidth: 1,
    borderColor: '#2a2a3a',
    marginBottom: 14,
  },
  recordingStatus: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  recordDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#ff3b30', marginRight: 8 },
  recordTime: { color: '#ff3b30', fontSize: 16, fontWeight: '600' },
  recordBtns: { flexDirection: 'row', gap: 8 },
  stopBtn: { flex: 1, backgroundColor: '#ff3b30', borderRadius: 8, padding: 10, alignItems: 'center' },
  stopBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  cancelBtn: { backgroundColor: '#2a2a3a', borderRadius: 8, padding: 10, paddingHorizontal: 16 },
  cancelBtnText: { color: '#888', fontWeight: '600', fontSize: 14 },
  audioSaved: { alignItems: 'center' },
  savedText: { color: '#4cd964', fontSize: 14, marginBottom: 10, fontWeight: '600' },
  audioBtns: { flexDirection: 'row', gap: 8 },
  playBtn: { backgroundColor: '#2a2a3a', borderRadius: 8, padding: 10, paddingHorizontal: 20 },
  playBtnText: { color: '#ff6b35', fontWeight: '600', fontSize: 16 },
  reRecordBtn: { backgroundColor: '#2a2a3a', borderRadius: 8, padding: 10, paddingHorizontal: 16 },
  reRecordText: { fontSize: 16 },
  deleteBtn: { backgroundColor: '#2a2a3a', borderRadius: 8, padding: 10, paddingHorizontal: 16 },
  deleteBtnText: { fontSize: 16 },
  startRecordBtn: { backgroundColor: '#ff6b35', borderRadius: 8, padding: 12, alignItems: 'center' },
  startRecordText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  saveBtn: {
    backgroundColor: '#ff6b35',
    borderRadius: 8,
    padding: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#1a1a24', borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 16, maxHeight: '60%' },
  modalTitle: { color: '#fff', fontSize: 16, fontWeight: '700', marginBottom: 12, textAlign: 'center' },
  categoryList: { maxHeight: 200 },
  catItem: { backgroundColor: '#2a2a3a', borderRadius: 8, padding: 12, marginBottom: 6 },
  catItemActive: { backgroundColor: '#ff6b35' },
  catItemText: { color: '#fff', fontSize: 14 },
  catItemTextActive: { fontWeight: '600' },
  newCatRow: { flexDirection: 'row', gap: 8, marginTop: 10, marginBottom: 10 },
  newCatInput: { flex: 1, backgroundColor: '#2a2a3a', borderRadius: 8, padding: 10, color: '#fff', fontSize: 14 },
  addCatBtn: { backgroundColor: '#ff6b35', borderRadius: 8, paddingHorizontal: 16, justifyContent: 'center' },
  addCatText: { color: '#fff', fontWeight: '600' },
  closeBtn: { backgroundColor: '#2a2a3a', borderRadius: 8, padding: 12, alignItems: 'center' },
  closeBtnText: { color: '#888', fontSize: 14, fontWeight: '600' },
});
