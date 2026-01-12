import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Text, StyleSheet } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Audio } from 'expo-av';
import { AppProvider } from './src/context/AppContext';

import QuotesScreen from './src/screens/QuotesScreen';
import AddQuoteScreen from './src/screens/AddQuoteScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import HistoryScreen from './src/screens/HistoryScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

// Tab icon component
function TabIcon({ name, focused }) {
  const icons = {
    Quotes: focused ? '📖' : '📄',
    Settings: focused ? '⚙️' : '🔧',
    History: focused ? '📜' : '📋',
  };
  return <Text style={styles.tabIcon}>{icons[name]}</Text>;
}

// Quotes stack navigator
function QuotesStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: '#0a0a0f' },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: 'bold' },
        contentStyle: { backgroundColor: '#0a0a0f' },
        headerBackTitleVisible: false,
      }}
    >
      <Stack.Screen 
        name="QuotesList" 
        component={QuotesScreen}
        options={{ title: 'My Quotes' }}
      />
      <Stack.Screen 
        name="AddQuote" 
        component={AddQuoteScreen}
        options={{ title: 'Add Quote' }}
      />
      <Stack.Screen 
        name="EditQuote" 
        component={AddQuoteScreen}
        options={{ title: 'Edit Quote' }}
      />
    </Stack.Navigator>
  );
}

// Main tab navigator
function MainTabs() {
  const insets = useSafeAreaInsets();
  
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused }) => (
          <TabIcon name={route.name} focused={focused} />
        ),
        tabBarActiveTintColor: '#ff6b35',
        tabBarInactiveTintColor: '#666',
        tabBarStyle: {
          backgroundColor: '#0a0a0f',
          borderTopColor: '#1a1a24',
          borderTopWidth: 1,
          paddingTop: 4,
          paddingBottom: Math.max(insets.bottom, 4),
          height: 52 + Math.max(insets.bottom, 4),
          elevation: 0,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '600',
          marginTop: 1,
        },
        headerStyle: {
          backgroundColor: '#0a0a0f',
        },
        headerTintColor: '#fff',
        headerTitleStyle: {
          fontWeight: 'bold',
          fontSize: 16,
        },
      })}
    >
      <Tab.Screen 
        name="Quotes" 
        component={QuotesStack}
        options={{ headerShown: false }}
      />
      <Tab.Screen 
        name="History" 
        component={HistoryScreen}
        options={{ title: 'Reading History' }}
      />
      <Tab.Screen 
        name="Settings" 
        component={SettingsScreen}
        options={{ title: 'Settings' }}
      />
    </Tab.Navigator>
  );
}

export default function App() {
  useEffect(() => {
    // Set up audio mode for playback
    const setupAudio = async () => {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
        shouldDuckAndroid: true,
      });
    };
    setupAudio();
  }, []);

  return (
    <SafeAreaProvider>
      <AppProvider>
        <NavigationContainer
          theme={{
            dark: true,
            colors: {
              primary: '#ff6b35',
              background: '#0a0a0f',
              card: '#0a0a0f',
              text: '#fff',
              border: '#1a1a24',
              notification: '#ff6b35',
            },
            fonts: {
              regular: {
                fontFamily: 'System',
                fontWeight: 'normal',
              },
              medium: {
                fontFamily: 'System',
                fontWeight: '500',
              },
              bold: {
                fontFamily: 'System',
                fontWeight: 'bold',
              },
              heavy: {
                fontFamily: 'System',
                fontWeight: '700',
              },
            },
          }}
        >
          <StatusBar style="light" />
          <MainTabs />
        </NavigationContainer>
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  tabIcon: {
    fontSize: 20,
  },
});
