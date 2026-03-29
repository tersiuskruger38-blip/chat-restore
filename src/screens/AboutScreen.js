import React, { useMemo } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../ThemeContext';

export default function AboutScreen({ navigation }) {
  const { colors, fontSize, spacing } = useTheme();

  const styles = useMemo(() => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.listBackground },
    content: { alignItems: 'center', padding: spacing.xl, paddingBottom: 48 },
    appName: { fontSize: fontSize.xl + 4, fontWeight: '700', color: colors.textPrimary, marginTop: spacing.md },
    version: { fontSize: fontSize.md, color: colors.textSecondary, marginTop: spacing.xs },
    section: { width: '100%', marginTop: spacing.lg },
    sectionTitle: { fontSize: fontSize.lg, fontWeight: '600', color: colors.textPrimary, marginBottom: spacing.sm },
    body: { fontSize: fontSize.md, color: colors.textSecondary, lineHeight: 22 },
    lib: { fontSize: fontSize.md, color: colors.textSecondary, marginTop: 4 },
    policyBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      width: '100%',
      marginTop: spacing.xl,
      padding: spacing.md,
      backgroundColor: colors.searchBar,
      borderRadius: 12,
      gap: 10,
    },
    policyBtnText: { flex: 1, fontSize: fontSize.md, color: colors.headerDark, fontWeight: '500' },
  }), [colors]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Ionicons name="chatbubbles" size={64} color={colors.headerDark} />
      <Text style={styles.appName}>ChatRestore</Text>
      <Text style={styles.version}>Version 1.0.0</Text>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About</Text>
        <Text style={styles.body}>
          ChatRestore lets you import and browse exported chat histories on your device. All data stays on your phone — nothing is uploaded or shared.
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Disclaimer</Text>
        <Text style={styles.body}>
          ChatRestore is not affiliated with, endorsed by, or connected to WhatsApp, Meta Platforms, Inc., or any other messaging service. All trademarks belong to their respective owners.
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Open Source Libraries</Text>
        <Text style={styles.lib}>whatsapp-chat-parser — MIT License</Text>
        <Text style={styles.lib}>Expo & React Native — MIT License</Text>
        <Text style={styles.lib}>react-native-zip-archive — MIT License</Text>
        <Text style={styles.lib}>React Navigation — MIT License</Text>
      </View>

      <TouchableOpacity
        style={styles.policyBtn}
        onPress={() => navigation.navigate('PrivacyPolicy')}
      >
        <Ionicons name="shield-checkmark-outline" size={20} color={colors.headerDark} />
        <Text style={styles.policyBtnText}>Privacy Policy</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
      </TouchableOpacity>
    </ScrollView>
  );
}
