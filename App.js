import React, { useState, useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { getDatabase } from './src/database/db';
import ChatListScreen from './src/screens/ChatListScreen';
import ChatViewScreen from './src/screens/ChatViewScreen';
import ImportScreen from './src/screens/ImportScreen';
import { colors } from './src/theme';

const Stack = createNativeStackNavigator();

export default function App() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    getDatabase().then(() => setReady(true));
  }, []);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.listBackground }}>
        <ActivityIndicator size="large" color={colors.headerDark} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="light" backgroundColor={colors.headerDark} />
      <NavigationContainer>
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
            options={({ route }) => ({ title: route.params.contactName })}
          />
          <Stack.Screen
            name="Import"
            component={ImportScreen}
            options={{ title: 'Import Chat' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </>
  );
}
