import { Audio } from 'expo-av';
import { File, Paths } from 'expo-file-system/next';

let recording: Audio.Recording | null = null;

/**
 * Request audio recording permissions
 */
export async function requestAudioPermissions(): Promise<boolean> {
  const { status } = await Audio.requestPermissionsAsync();
  return status === 'granted';
}

/**
 * Start recording audio
 */
export async function startRecording(): Promise<void> {
  try {
    // Request permissions if not granted
    const hasPermission = await requestAudioPermissions();
    if (!hasPermission) {
      throw new Error('Audio recording permission not granted');
    }
    
    // Set audio mode for recording
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      playsInSilentModeIOS: true,
    });
    
    // Create and start recording
    const { recording: newRecording } = await Audio.Recording.createAsync(
      Audio.RecordingOptionsPresets.HIGH_QUALITY
    );
    
    recording = newRecording;
    console.log('Recording started');
  } catch (error) {
    console.error('Error starting recording:', error);
    throw error;
  }
}

/**
 * Stop recording and return the file URI
 */
export async function stopRecording(): Promise<string | null> {
  if (!recording) {
    console.log('No active recording');
    return null;
  }
  
  try {
    await recording.stopAndUnloadAsync();
    
    // Reset audio mode
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
    });
    
    const uri = recording.getURI();
    recording = null;
    
    if (uri) {
      // Move to permanent storage using new File API
      const filename = `quote_audio_${Date.now()}.m4a`;
      const sourceFile = new File(uri);
      const destPath = Paths.document;
      const destFile = new File(destPath, filename);
      
      await sourceFile.move(destFile);
      
      console.log('Recording saved to:', destFile.uri);
      return destFile.uri;
    }
    
    return null;
  } catch (error) {
    console.error('Error stopping recording:', error);
    recording = null;
    throw error;
  }
}

/**
 * Cancel recording without saving
 */
export async function cancelRecording(): Promise<void> {
  if (!recording) return;
  
  try {
    await recording.stopAndUnloadAsync();
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
    });
    recording = null;
  } catch (error) {
    console.error('Error canceling recording:', error);
    recording = null;
  }
}

/**
 * Delete a recorded audio file
 */
export async function deleteAudioFile(uri: string): Promise<void> {
  try {
    const file = new File(uri);
    if (await file.exists()) {
      await file.delete();
      console.log('Audio file deleted:', uri);
    }
  } catch (error) {
    console.error('Error deleting audio file:', error);
  }
}

/**
 * Check if recording is in progress
 */
export function isRecording(): boolean {
  return recording !== null;
}
