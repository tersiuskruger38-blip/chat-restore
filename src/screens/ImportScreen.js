import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ActivityIndicator,
  FlatList, Alert,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { Ionicons } from '@expo/vector-icons';
import { listEntries, extractEntry, extractEntries, addProgressListener } from '../../modules/zip-extractor';
import { saveMediaToGallery } from '../utils/galleryExport';
import { parseChat, processMessages } from '../parser/parser';
import { importChat } from '../database/db';
import { useTheme } from '../ThemeContext';

const MEDIA_DIR = `${FileSystem.documentDirectory}chat-restore/`;

// Native ZipFile API needs raw filesystem paths, not file:// URIs
function toNativePath(uri) {
  if (uri.startsWith('file://')) return uri.slice(7);
  if (uri.startsWith('file:')) return uri.slice(5);
  return uri;
}

export default function ImportScreen({ navigation, route }) {
  const { colors, fontSize, spacing } = useTheme();
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [progress, setProgress] = useState(null); // { current, total }
  const [authors, setAuthors] = useState(null);
  const [pendingData, setPendingData] = useState(null);

  const mountedRef = useRef(true);
  useEffect(() => {
    return () => { mountedRef.current = false; };
  }, []);

  // Helper to safely set state only if mounted
  function safeSetState(setter, value) {
    if (mountedRef.current) setter(value);
  }

  // Handle shared file from share intent
  useEffect(() => {
    const shared = route.params?.sharedFile;
    if (shared) {
      processFile(shared.uri, shared.fileName, shared.mimeType);
    }
  }, [route.params?.sharedFile]);

  async function pickFile() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/plain', 'application/zip', 'application/x-zip-compressed', 'application/octet-stream'],
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;

      const file = result.assets[0];
      await processFile(file.uri, file.name, file.mimeType);
    } catch (err) {
      console.error(err);
      Alert.alert('Error', err.message || 'Failed to import chat');
      setLoading(false);
      setProgress(null);
    }
  }

  async function processFile(uri, fileName, mimeType) {
    setLoading(true);
    setProgress(null);

    try {
      const isZip = fileName?.toLowerCase().endsWith('.zip') ||
        mimeType?.includes('zip');

      // Resolve file path for native APIs
      let filePath = toNativePath(uri);

      let chatText = '';
      let zipPath = null;
      let zipEntries = null;
      let zipMediaMap = {}; // entryName -> filename

      if (isZip) {
        zipPath = filePath;

        // Phase 1: List zip contents (instant — reads only central directory)
        setStatus('Reading zip contents...');
        const entries = await listEntries(zipPath);

        // Find the chat .txt file
        const txtEntry = entries.find(e => !e.isDirectory && e.name.toLowerCase().endsWith('.txt'));
        if (!txtEntry) {
          Alert.alert('Error', 'No .txt chat file found in the zip');
          setLoading(false);
          return;
        }

        // Build map of media files: filename -> zip entry name
        for (const entry of entries) {
          if (!entry.isDirectory && entry.name !== txtEntry.name) {
            const filename = entry.name.split('/').pop();
            if (filename) {
              zipMediaMap[filename] = entry.name;
            }
          }
        }
        zipEntries = entries;

        // Phase 2: Extract only the .txt file, parse it
        setStatus('Extracting chat text...');
        const tmpTxtUri = `${FileSystem.cacheDirectory}chat-import-${Date.now()}.txt`;
        const tmpTxtPath = toNativePath(tmpTxtUri);
        await extractEntry(zipPath, txtEntry.name, tmpTxtPath);

        chatText = await FileSystem.readAsStringAsync(tmpTxtUri);

        // Clean up temp txt file
        await FileSystem.deleteAsync(tmpTxtUri, { idempotent: true }).catch(() => {});
      } else {
        setStatus('Reading file...');
        chatText = await FileSystem.readAsStringAsync(filePath.startsWith('/') ? filePath : uri);
      }

      setStatus('Parsing messages...');
      const { messages, authors: detectedAuthors } = await parseChat(chatText);

      if (messages.length === 0) {
        Alert.alert('Error', 'No messages found in this file');
        setLoading(false);
        return;
      }

      if (detectedAuthors.length === 0) {
        Alert.alert('Error', 'No participants found in this chat export.');
        safeSetState(setLoading, false);
        return;
      }

      safeSetState(setPendingData, { messages, zipPath, zipMediaMap, fileName });
      safeSetState(setAuthors, detectedAuthors);
      safeSetState(setLoading, false);
      safeSetState(setStatus, '');
      safeSetState(setProgress, null);
    } catch (err) {
      console.error(err);
      Alert.alert('Error', err.message || 'Failed to import chat');
      safeSetState(setLoading, false);
      safeSetState(setProgress, null);
    }
  }

  async function selectAuthor(myName) {
    const { messages, zipPath, zipMediaMap, fileName } = pendingData;
    safeSetState(setLoading, true);
    safeSetState(setAuthors, null);

    try {
      safeSetState(setStatus, 'Processing messages...');
      const { processed, referencedMedia } = processMessages(messages, myName, null);

      const otherAuthors = {};
      for (const msg of processed) {
        if (msg.author && !msg.isMe) {
          otherAuthors[msg.author] = (otherAuthors[msg.author] || 0) + 1;
        }
      }
      const contactName = Object.entries(otherAuthors)
        .sort((a, b) => b[1] - a[1])[0]?.[0] || 'Chat';

      // Phase 3: Extract only referenced media directly to final location
      if (zipPath && referencedMedia.size > 0) {
        // Build list of zip entries to extract (only files referenced in messages)
        const entriesToExtract = [];
        const filenameToEntry = {};
        for (const mediaName of referencedMedia) {
          const entryName = zipMediaMap[mediaName];
          if (entryName) {
            entriesToExtract.push(entryName);
            filenameToEntry[mediaName] = entryName;
          }
        }

        if (entriesToExtract.length > 0) {
          setStatus(`Extracting media: 0 / ${entriesToExtract.length} files...`);
          setProgress({ current: 0, total: entriesToExtract.length });

          const chatMediaUri = `${MEDIA_DIR}${Date.now()}/`;
          const chatMediaDir = toNativePath(chatMediaUri);
          await FileSystem.makeDirectoryAsync(chatMediaUri, { intermediates: true });

          // Listen to progress events
          const sub = addProgressListener(({ completed, total, currentFile }) => {
            setProgress({ current: completed, total });
            setStatus(`Extracting media: ${completed} / ${total} files...`);
          });

          try {
            const extractedPaths = await extractEntries(zipPath, entriesToExtract, chatMediaDir);

            // Update media paths on processed messages
            for (const msg of processed) {
              if (msg.mediaFilename && filenameToEntry[msg.mediaFilename]) {
                const entryName = filenameToEntry[msg.mediaFilename];
                const extractedPath = extractedPaths[entryName];
                if (extractedPath) {
                  msg.mediaPath = extractedPath;
                  msg.mediaType = msg.mediaType || detectMediaType(msg.mediaFilename);
                }
              }
            }
          } finally {
            sub.remove();
          }
        }
      }

      if (!mountedRef.current) return;
      safeSetState(setStatus, 'Saving to database...');
      safeSetState(setProgress, null);
      const chatId = await importChat(fileName, contactName, myName, processed);

      // Save images/videos to gallery so Google Photos can back them up
      try {
        setStatus('Saving to gallery...');
        const galleryResult = await saveMediaToGallery(processed, contactName, ({ current, total }) => {
          setProgress({ current, total });
          setStatus(`Saving to gallery: ${current} / ${total}...`);
        });
        if (galleryResult.failed > 0) {
          console.warn(`[Import] Gallery save: ${galleryResult.saved} saved, ${galleryResult.failed} failed`);
        }
      } catch (galleryErr) {
        console.warn('[Import] Gallery export failed:', galleryErr.message);
        // Continue — chat was imported successfully regardless
      }

      safeSetState(setLoading, false);
      navigation.navigate('ChatList', { refresh: Date.now() });
    } catch (err) {
      console.error(err);
      if (err.message === 'DUPLICATE_IMPORT') {
        Alert.alert('Already imported', 'This chat has already been imported.');
      } else {
        Alert.alert('Error', err.message || 'Failed to save chat');
      }
      safeSetState(setLoading, false);
      safeSetState(setProgress, null);
    }
  }

  function detectMediaType(filename) {
    const ext = filename.split('.').pop()?.toLowerCase();
    const map = {
      jpg: 'image', jpeg: 'image', png: 'image', gif: 'image', webp: 'image',
      opus: 'voice', ogg: 'voice', mp3: 'audio', m4a: 'audio', aac: 'audio',
      mp4: 'video', '3gp': 'video', avi: 'video', mov: 'video',
    };
    return map[ext] || 'document';
  }

  const progressPercent = progress ? Math.round((progress.current / progress.total) * 100) : 0;

  const styles = React.useMemo(() => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.listBackground },
    content: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
    loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },
    statusText: { marginTop: spacing.md, fontSize: fontSize.md, color: colors.textSecondary, textAlign: 'center' },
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
    progressBarContainer: {
      width: '100%',
      height: 6,
      backgroundColor: colors.listDivider,
      borderRadius: 3,
      marginTop: spacing.lg,
      overflow: 'hidden',
    },
    progressBar: {
      height: '100%',
      backgroundColor: colors.accent,
      borderRadius: 3,
    },
    progressText: {
      marginTop: spacing.sm,
      fontSize: fontSize.sm,
      color: colors.textSecondary,
    },
  }), [colors]);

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
          {progress && (
            <>
              <View style={styles.progressBarContainer}>
                <View style={[styles.progressBar, { width: `${progressPercent}%` }]} />
              </View>
              <Text style={styles.progressText}>{progressPercent}%</Text>
            </>
          )}
        </View>
      ) : (
        <View style={styles.content}>
          <Ionicons name="chatbubbles-outline" size={80} color={colors.headerLight} />
          <Text style={styles.title}>Import Chat Export</Text>
          <Text style={styles.instructions}>
            Select a .zip or .txt chat export file.{'\n\n'}
            Compatible with WhatsApp and similar exports.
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
