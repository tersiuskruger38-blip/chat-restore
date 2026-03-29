import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, Modal, Dimensions } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import { Ionicons } from '@expo/vector-icons';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useTheme } from '../ThemeContext';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Ensure paths have file:// prefix for RN components
function toUri(path) {
  if (!path) return path;
  if (path.startsWith('file://') || path.startsWith('content://')) return path;
  return 'file://' + path;
}

function ImageContent({ mediaPath }) {
  const [fullscreen, setFullscreen] = useState(false);

  return (
    <>
      <TouchableOpacity onPress={() => setFullscreen(true)} activeOpacity={0.9}>
        <Image source={{ uri: toUri(mediaPath) }} style={{ width: 240, height: 240, borderRadius: 6 }} resizeMode="cover" />
      </TouchableOpacity>
      <Modal visible={fullscreen} transparent animationType="fade">
        <TouchableOpacity
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center' }}
          onPress={() => setFullscreen(false)}
          activeOpacity={1}
        >
          <Image
            source={{ uri: toUri(mediaPath) }}
            style={{ width: SCREEN_WIDTH, height: SCREEN_HEIGHT * 0.8 }}
            resizeMode="contain"
          />
          <TouchableOpacity style={{ position: 'absolute', top: 50, right: 20 }} onPress={() => setFullscreen(false)}>
            <Ionicons name="close" size={28} color="#fff" />
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

function VideoContent({ mediaPath }) {
  const [fileExists, setFileExists] = useState(true);
  const player = useVideoPlayer(toUri(mediaPath), p => { p.loop = false; });

  useEffect(() => {
    if (mediaPath) {
      const uri = mediaPath.startsWith('file://') ? mediaPath : 'file://' + mediaPath;
      FileSystem.getInfoAsync(uri).then(info => {
        if (!info.exists) setFileExists(false);
      }).catch(() => setFileExists(false));
    }
  }, [mediaPath]);

  if (!fileExists) {
    return (
      <View style={{ width: 240, height: 180, borderRadius: 6, backgroundColor: 'rgba(0,0,0,0.06)', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="videocam-off-outline" size={32} color="#8696A0" />
        <Text style={{ fontSize: 11, color: '#8696A0', marginTop: 4 }}>Video unavailable</Text>
      </View>
    );
  }

  return (
    <View style={{ width: 240, height: 180, borderRadius: 6, overflow: 'hidden' }}>
      <VideoView
        player={player}
        style={{ width: '100%', height: '100%' }}
        allowsFullscreen
        allowsPictureInPicture={false}
      />
    </View>
  );
}

export default function MediaBubble({ mediaPath, mediaType, isMe, timestamp, message }) {
  const { colors, fontSize } = useTheme();
  const time = new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const isImage = mediaType === 'image';
  const isVideo = mediaType === 'video';

  const styles = useMemo(() => StyleSheet.create({
    row: { paddingHorizontal: 10, marginVertical: 1 },
    rowMe: { alignItems: 'flex-end' },
    rowOther: { alignItems: 'flex-start' },
    bubble: {
      maxWidth: '78%',
      padding: 3,
      borderRadius: 7.5,
      overflow: 'hidden',
      elevation: 1,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.08,
      shadowRadius: 1,
    },
    bubbleMe: { backgroundColor: colors.bubbleMe, borderBottomRightRadius: 2 },
    bubbleOther: { backgroundColor: colors.bubbleOther, borderBottomLeftRadius: 2 },
    docRow: { flexDirection: 'row', alignItems: 'center', padding: 8 },
    docText: { fontSize: fontSize.sm, color: colors.textPrimary, marginLeft: 8, flex: 1 },
    placeholder: {
      width: 200,
      height: 120,
      borderRadius: 6,
      backgroundColor: 'rgba(0,0,0,0.06)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    placeholderText: { fontSize: 11, color: colors.textSecondary, marginTop: 4 },
    time: { fontSize: 11, color: colors.textTime, alignSelf: 'flex-end', marginTop: 2, marginRight: 4 },
  }), [colors]);

  const iconForType = { image: 'image-outline', video: 'videocam-outline', voice: 'mic-outline', audio: 'musical-note-outline' };
  const placeholderIcon = iconForType[mediaType] || 'document-outline';
  // Extract just the filename from the message text
  const displayName = message?.replace(/\s*\(.*\)\s*$/, '') || mediaType;

  function renderMedia() {
    if (!mediaPath) {
      return (
        <View style={styles.placeholder}>
          <Ionicons name={placeholderIcon} size={32} color={colors.textSecondary} />
          <Text style={styles.placeholderText} numberOfLines={1}>{displayName}</Text>
        </View>
      );
    }
    if (isImage) return <ImageContent mediaPath={mediaPath} />;
    if (isVideo) return <VideoContent mediaPath={mediaPath} />;
    return (
      <View style={styles.docRow}>
        <Ionicons name="document-outline" size={24} color={colors.headerDark} />
        <Text style={styles.docText} numberOfLines={1}>{displayName}</Text>
      </View>
    );
  }

  return (
    <View style={[styles.row, isMe ? styles.rowMe : styles.rowOther]}>
      <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleOther]}>
        {renderMedia()}
        <Text style={styles.time}>{time}</Text>
      </View>
    </View>
  );
}
