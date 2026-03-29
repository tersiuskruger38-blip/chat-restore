import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { spacing, fontSize } from './theme';

const lightColors = {
  headerDark: '#075E54',
  headerLight: '#128C7E',
  chatBackground: '#ECE5DD',
  bubbleMe: '#DCF8C6',
  bubbleOther: '#FFFFFF',
  bubbleSystem: '#E1F2FB',
  textPrimary: '#111B21',
  textSecondary: '#667781',
  textTime: '#667781',
  listBackground: '#FFFFFF',
  listDivider: '#E0E0E0',
  searchBar: '#F0F2F5',
  accent: '#25D366',
  fabGreen: '#25D366',
  danger: '#FF3B30',
};

const darkColors = {
  headerDark: '#1F2C34',
  headerLight: '#2A3942',
  chatBackground: '#0B141A',
  bubbleMe: '#005C4B',
  bubbleOther: '#1F2C34',
  bubbleSystem: '#182229',
  textPrimary: '#E9EDEF',
  textSecondary: '#8696A0',
  textTime: '#8696A0',
  listBackground: '#111B21',
  listDivider: '#233138',
  searchBar: '#1F2C34',
  accent: '#25D366',
  fabGreen: '#25D366',
  danger: '#FF453A',
};

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const systemScheme = useColorScheme();
  const [mode, setMode] = useState(systemScheme || 'light');
  const [userOverride, setUserOverride] = useState(false);

  useEffect(() => {
    if (systemScheme && !userOverride) setMode(systemScheme);
  }, [systemScheme, userOverride]);

  const value = useMemo(() => ({
    colors: mode === 'dark' ? darkColors : lightColors,
    isDark: mode === 'dark',
    toggleTheme: () => {
      setUserOverride(true);
      setMode(prev => prev === 'dark' ? 'light' : 'dark');
    },
    spacing,
    fontSize,
  }), [mode]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return { colors: lightColors, isDark: false, toggleTheme: () => {}, spacing, fontSize };
  }
  return ctx;
}
