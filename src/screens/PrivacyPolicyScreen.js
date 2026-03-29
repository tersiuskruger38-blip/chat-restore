import React, { useMemo } from 'react';
import { ScrollView, Text, StyleSheet } from 'react-native';
import { useTheme } from '../ThemeContext';

export default function PrivacyPolicyScreen() {
  const { colors, fontSize, spacing } = useTheme();

  const styles = useMemo(() => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.listBackground },
    content: { padding: spacing.xl, paddingBottom: 48 },
    title: { fontSize: fontSize.xl + 2, fontWeight: '700', color: colors.textPrimary },
    updated: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: spacing.xs, marginBottom: spacing.lg },
    heading: { fontSize: fontSize.lg, fontWeight: '600', color: colors.textPrimary, marginTop: spacing.lg, marginBottom: spacing.sm },
    body: { fontSize: fontSize.md, color: colors.textSecondary, lineHeight: 22 },
  }), [colors]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Privacy Policy</Text>
      <Text style={styles.updated}>Last updated: March 28, 2026</Text>

      <Text style={styles.heading}>Data Collection</Text>
      <Text style={styles.body}>
        ChatRestore does not collect, transmit, or share any personal data. The app operates entirely offline. No analytics, tracking, advertisements, or telemetry of any kind are used.
      </Text>

      <Text style={styles.heading}>Data Storage</Text>
      <Text style={styles.body}>
        All imported chat histories and media files are stored locally on your device using an on-device database. This data never leaves your device and is not accessible to us or any third party.
      </Text>

      <Text style={styles.heading}>Permissions</Text>
      <Text style={styles.body}>
        The app requests audio recording and playback permissions solely to enable voice note playback within imported chats. No audio is recorded or transmitted.
      </Text>

      <Text style={styles.heading}>Third-Party Services</Text>
      <Text style={styles.body}>
        ChatRestore does not integrate with any third-party services, APIs, or cloud platforms. There are no external network requests made by the app.
      </Text>

      <Text style={styles.heading}>Children's Privacy</Text>
      <Text style={styles.body}>
        This app does not knowingly collect information from children under 13. Since no data is collected from any user, this policy applies equally to all users.
      </Text>

      <Text style={styles.heading}>Changes to This Policy</Text>
      <Text style={styles.body}>
        Any changes to this privacy policy will be reflected in an updated version of the app. We encourage you to review this policy periodically.
      </Text>

      <Text style={styles.heading}>Contact</Text>
      <Text style={styles.body}>
        If you have questions about this privacy policy, please reach out via the app's Play Store listing page.
      </Text>
    </ScrollView>
  );
}
