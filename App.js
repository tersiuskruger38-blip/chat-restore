import React, { useState, useEffect, useRef } from 'react';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Alert, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { getDatabase } from './src/database/db';
import { ThemeProvider, useTheme } from './src/ThemeContext';
import { getSharedFile, clearIntent, addShareIntentListener } from './modules/share-intent-receiver';
import ChatListScreen from './src/screens/ChatListScreen';
import ChatViewScreen from './src/screens/ChatViewScreen';
import ImportScreen from './src/screens/ImportScreen';
import AboutScreen from './src/screens/AboutScreen';
import PrivacyPolicyScreen from './src/screens/PrivacyPolicyScreen';
import MediaGalleryScreen from './src/screens/MediaGalleryScreen';
import ChatStatsScreen from './src/screens/ChatStatsScreen';

const Stack = createNativeStackNavigator();

const LARGE_FILE_THRESHOLD = 500 * 1024 * 1024; // 500MB

function AppContent() {
  const { colors, isDark } = useTheme();
  const [ready, setReady] = useState(false);
  const navigationRef = useRef(null);

  useEffect(() => {
    getDatabase().then(() => setReady(true));
  }, []);

  // Handle share intents
  useEffect(() => {
    if (!ready) return;

    function handleSharedFile(file) {
      if (!file) return;
      clearIntent();

      if (file.fileSize > LARGE_FILE_THRESHOLD) {
        Alert.alert(
          'Large file',
          'This file is too large to import via share. Save it to your device first, then use the Import button to select it.',
        );
        return;
      }

      navigationRef.current?.navigate('Import', { sharedFile: file });
    }

    // Cold start — check if app was opened via share
    getSharedFile().then(handleSharedFile).catch(() => {});

    // Warm resume — app already open, user shares another file
    const sub = addShareIntentListener(handleSharedFile);
    return () => sub.remove();
  }, [ready]);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.listBackground }}>
        <ActivityIndicator size="large" color={colors.headerDark} />
      </View>
    );
  }

  const navTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme.colors : DefaultTheme.colors),
      background: colors.listBackground,
      card: colors.headerDark,
      text: '#FFFFFF',
      border: colors.listDivider,
      primary: colors.accent,
    },
  };

  return (
    <>
      <StatusBar style="light" backgroundColor={colors.headerDark} />
      <NavigationContainer ref={navigationRef} theme={navTheme}>
        <Stack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: colors.headerDark },
            headerTintColor: '#FFFFFF',
            headerTitleStyle: { fontWeight: '600' },
          }}
        >
          <Stack.Screen
            name="ChatList"
            component={ChatListScreen}
            options={{ title: 'ChatRestore' }}
          />
          <Stack.Screen
            name="ChatView"
            component={ChatViewScreen}
            options={({ route }) => ({ title: route.params?.contactName || 'Chat' })}
          />
          <Stack.Screen
            name="Import"
            component={ImportScreen}
            options={{ title: 'Import Chat' }}
          />
          <Stack.Screen
            name="About"
            component={AboutScreen}
            options={{ title: 'About' }}
          />
          <Stack.Screen
            name="PrivacyPolicy"
            component={PrivacyPolicyScreen}
            options={{ title: 'Privacy Policy' }}
          />
          <Stack.Screen
            name="MediaGallery"
            component={MediaGalleryScreen}
            options={{ title: 'Media' }}
          />
          <Stack.Screen
            name="ChatStats"
            component={ChatStatsScreen}
            options={{ title: 'Chat Statistics' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </>
  );
}

class ErrorBoundary extends React.Component {
  state = { hasError: false, error: null };

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info?.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={errorStyles.container}>
          <Ionicons name="warning-outline" size={64} color="#FF3B30" />
          <Text style={errorStyles.title}>Something went wrong</Text>
          <Text style={errorStyles.message}>
            {this.state.error?.message || 'An unexpected error occurred'}
          </Text>
          <TouchableOpacity
            style={errorStyles.button}
            onPress={() => this.setState({ hasError: false, error: null })}
          >
            <Text style={errorStyles.buttonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

const errorStyles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: '#111B21' },
  title: { fontSize: 22, fontWeight: '700', color: '#E9EDEF', marginTop: 16 },
  message: { fontSize: 14, color: '#8696A0', marginTop: 8, textAlign: 'center' },
  button: { marginTop: 24, backgroundColor: '#075E54', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 24 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AppContent />
      </ThemeProvider>
    </ErrorBoundary>
  );
}
