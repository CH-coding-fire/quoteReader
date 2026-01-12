# Quote Reader

A mobile app for reading quotes at intervals using Text-to-Speech or recorded audio.

## Features

- **Quote Management**: Add, edit, and delete quotes with categories
- **Text-to-Speech**: Natural voice synthesis for Chinese and English (offline)
- **Voice Recording**: Record custom audio for each quote
- **Category System**: Organize quotes by categories with weighted random selection
- **Probability Settings**: Set chance percentages for each category
- **Background Notifications**: Shows quote text when app is in background
- **Reading History**: View log of which quotes were read and when
- **Interval Timer**: Configurable interval for quote reading

## Setup

```bash
# Install dependencies
npm install

# Start the development server
npx expo start
```

## Running on Device

- **iOS**: `npx expo start --ios` (macOS only) or use Expo Go app
- **Android**: `npx expo start --android` or use Expo Go app

## Permissions Required

- **Microphone**: For recording custom voice notes
- **Notifications**: For background quote alerts
- **Background Fetch**: For scheduled quote reading

## Tech Stack

- Expo SDK 54
- React Native
- expo-speech (TTS)
- expo-av (Audio recording)
- expo-notifications
- AsyncStorage (Data persistence)
- React Navigation

## Project Structure

```
src/
├── types/          # TypeScript interfaces
├── utils/          # Storage and quote selection logic
├── services/       # TTS, notifications, audio recording
├── context/        # React context for app state
└── screens/        # UI screens
```
