import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ActivityIndicator,
  FlatList, Alert,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { unzip } from 'react-native-zip-archive';
import { Ionicons } from '@expo/vector-icons';
import { parseChat, processMessages } from '../parser/parser';
import { createChat, bulkInsertMessages, updateChatSummary } from '../database/db';
import { colors, fontSize, spacing } from '../theme';

const MEDIA_DIR = `${FileSystem.documentDirectory}chat-restore/`;

export default function ImportScreen({ navigation }) {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [authors, setAuthors] = useState(null);
  const [pendingData, setPendingData] = useState(null);

  async function pickFile() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/plain', 'application/zip', 'application/x-zip-compressed', 'application/octet-stream'],
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;

      const file = result.assets[0];
      setLoading(true);

      const isZip = file.name.toLowerCase().endsWith('.zip') ||
        file.mimeType?.includes('zip');

      let chatText = '';
      let mediaFiles = {};
      let filename = file.name;

      if (isZip) {
        setStatus('Extracting zip...');
        const extractDir = `${FileSystem.cacheDirectory}wa-extract-${Date.now()}/`;
        await FileSystem.makeDirectoryAsync(extractDir, { intermediates: true });
        await unzip(file.uri, extractDir);

        // Recursively scan for all files in the extracted zip
        async function scanDir(dir) {
          const entries = await FileSystem.readDirectoryAsync(dir);
          const results = [];
          for (const entry of entries) {
            const fullPath = dir + entry;
            const info = await FileSystem.getInfoAsync(fullPath);
            if (info.isDirectory) {
              results.push(...await scanDir(fullPath + '/'));
            } else {
              results.push({ name: entry, path: fullPath });
            }
          }
          return results;
        }

        const allFiles = await scanDir(extractDir);
        const txtEntry = allFiles.find(f => f.name.toLowerCase().endsWith('.txt'));
        if (!txtEntry) {
          Alert.alert('Error', 'No .txt chat file found in the zip');
          setLoading(false);
          return;
        }

        chatText = await FileSystem.readAsStringAsync(txtEntry.path);
        filename = txtEntry.name;

        // Index all media files by filename
        for (const f of allFiles) {
          if (f.path !== txtEntry.path) {
            mediaFiles[f.name] = f.path;
          }
        }
      } else {
        setStatus('Reading file...');
        chatText = await FileSystem.readAsStringAsync(file.uri);
      }

      setStatus('Parsing messages...');
      const { messages, authors: detectedAuthors } = await parseChat(chatText);

      if (messages.length === 0) {
        Alert.alert('Error', 'No messages found in this file');
        setLoading(false);
        return;
      }

      setPendingData({ messages, mediaFiles, filename });
      setAuthors(detectedAuthors);
      setLoading(false);
      setStatus('');
    } catch (err) {
      console.error(err);
      Alert.alert('Error', err.message || 'Failed to import chat');
      setLoading(false);
    }
  }

  async function selectAuthor(myName) {
    const { messages, mediaFiles, filename } = pendingData;
    setLoading(true);
    setAuthors(null);

    try {
      setStatus('Processing messages...');
      const processed = processMessages(messages, myName, mediaFiles);

      // Determine contact name (most frequent non-me author)
      const otherAuthors = {};
      for (const msg of processed) {
        if (msg.author && !msg.isMe) {
          otherAuthors[msg.author] = (otherAuthors[msg.author] || 0) + 1;
        }
      }
      const contactName = Object.entries(otherAuthors)
        .sort((a, b) => b[1] - a[1])[0]?.[0] || 'Chat';

      // Move media files to permanent storage
      if (Object.keys(mediaFiles).length > 0) {
        setStatus('Saving media files...');
        const chatMediaDir = `${MEDIA_DIR}${Date.now()}/`;
        await FileSystem.makeDirectoryAsync(chatMediaDir, { intermediates: true });

        for (const msg of processed) {
          if (msg.mediaPath) {
            const destName = msg.mediaPath.split('/').pop();
            const destPath = chatMediaDir + destName;
            try {
              await FileSystem.copyAsync({ from: msg.mediaPath, to: destPath });
              msg.mediaPath = destPath;
            } catch {
              msg.mediaPath = null;
              msg.mediaType = null;
            }
          }
        }
      }

      setStatus('Saving to database...');
      const chatId = await createChat(filename, contactName, myName);
      await bulkInsertMessages(chatId, processed);
      await updateChatSummary(chatId);

      setLoading(false);
      navigation.navigate('ChatList', { refresh: Date.now() });
    } catch (err) {
      console.error(err);
      Alert.alert('Error', err.message || 'Failed to save chat');
      setLoading(false);
    }
  }

  if (authors) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Which one is you?</Text>
        <Text style={styles.subtitle}>Select your name as it appears in the chat</Text>
        <FlatList
          data={authors}
          keyExtractor={(item) => item}
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.authorItem} onPress={() => selectAuthor(item)}>
              <Ionicons name="person-circle-outline" size={28} color={colors.headerDark} />
              <Text style={styles.authorName}>{item}</Text>
              <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          )}
          style={styles.authorList}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.headerDark} />
          <Text style={styles.statusText}>{status}</Text>
        </View>
      ) : (
        <View style={styles.content}>
          <Ionicons name="chatbubbles-outline" size={80} color={colors.headerLight} />
          <Text style={styles.title}>Import WhatsApp Chat</Text>
          <Text style={styles.instructions}>
            Ask your friend to export the chat from WhatsApp:{'\n\n'}
            Chat → ⋮ Menu → More → Export Chat{'\n\n'}
            Then send you the .zip or .txt file
          </Text>
          <TouchableOpacity style={styles.importBtn} onPress={pickFile}>
            <Ionicons name="folder-open-outline" size={22} color="#fff" />
            <Text style={styles.importBtnText}>Select File</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.listBackground },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  statusText: { marginTop: spacing.md, fontSize: fontSize.md, color: colors.textSecondary },
  title: { fontSize: fontSize.xl, fontWeight: '600', color: colors.textPrimary, marginTop: spacing.lg, textAlign: 'center' },
  subtitle: { fontSize: fontSize.md, color: colors.textSecondary, marginTop: spacing.sm, textAlign: 'center', paddingHorizontal: spacing.lg },
  instructions: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.md,
    lineHeight: 22,
  },
  importBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.headerDark,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 28,
    marginTop: spacing.xl,
    gap: 8,
  },
  importBtnText: { fontSize: fontSize.lg, color: '#fff', fontWeight: '600' },
  authorList: { marginTop: spacing.md },
  authorItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.listDivider,
  },
  authorName: { flex: 1, fontSize: fontSize.lg, color: colors.textPrimary, marginLeft: 12 },
});
