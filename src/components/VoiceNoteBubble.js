import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../ThemeContext';

function toUri(path) {
  if (!path) return path;
  if (path.startsWith('file://') || path.startsWith('content://')) return path;
  return 'file://' + path;
}

function formatDuration(ms) {
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, '0')}`;
}

// Inner component that uses audio hooks — only rendered when mediaPath is valid
function VoiceNotePlayer({ mediaPath, isMe, timestamp, colors, fontSize }) {
  const player = useAudioPlayer(toUri(mediaPath));
  const status = useAudioPlayerStatus(player);
  const isPlaying = status.playing;
  const durationMs = isFinite(status.duration) ? (status.duration || 0) : 0;
  const positionMs = isFinite(status.currentTime) ? (status.currentTime || 0) : 0;
  const progress = durationMs > 0 ? Math.min(positionMs / durationMs, 1) : 0;

  const time = new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  async function togglePlay() {
    try {
      if (isPlaying) {
        player.pause();
      } else {
        if (positionMs >= durationMs && durationMs > 0) {
          player.seekTo(0);
        }
        player.play();
      }
    } catch (err) {
      console.warn('[VoiceNote] Playback error:', err.message);
    }
  }

  const styles = useMemo(() => StyleSheet.create({
    content: { flexDirection: 'row', alignItems: 'center' },
    playBtn: {
      width: 34, height: 34, borderRadius: 17,
      backgroundColor: '#25D366', alignItems: 'center', justifyContent: 'center', marginRight: 10,
    },
    waveContainer: { flex: 1 },
    progressBg: { height: 3, backgroundColor: 'rgba(0,0,0,0.12)', borderRadius: 1.5, overflow: 'hidden' },
    progressFill: { height: '100%', backgroundColor: '#25D366', borderRadius: 1.5 },
    duration: { fontSize: 11, color: colors.textTime, marginTop: 3 },
    time: { fontSize: 11, color: colors.textTime, alignSelf: 'flex-end', marginTop: 2 },
  }), [colors]);

  return (
    <>
      <View style={styles.content}>
        <TouchableOpacity onPress={togglePlay} style={styles.playBtn}>
          <Ionicons name={isPlaying ? 'pause' : 'play'} size={20} color="#fff" />
        </TouchableOpacity>
        <View style={styles.waveContainer}>
          <View style={styles.progressBg}>
            <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
          </View>
          <Text style={styles.duration}>
            {isPlaying ? formatDuration(positionMs) : formatDuration(durationMs)}
          </Text>
        </View>
      </View>
      <Text style={styles.time}>{time}</Text>
    </>
  );
}

// Wrapper that handles missing files without calling hooks
export default function VoiceNoteBubble({ mediaPath, isMe, timestamp }) {
  const { colors, fontSize } = useTheme();

  const bubbleStyles = useMemo(() => StyleSheet.create({
    row: { paddingHorizontal: 10, marginVertical: 1 },
    rowMe: { alignItems: 'flex-end' },
    rowOther: { alignItems: 'flex-start' },
    bubble: {
      maxWidth: '75%', minWidth: 200,
      paddingHorizontal: 10, paddingTop: 8, paddingBottom: 4,
      borderRadius: 7.5, elevation: 1,
      shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 1,
    },
    bubbleMe: { backgroundColor: colors.bubbleMe, borderBottomRightRadius: 2 },
    bubbleOther: { backgroundColor: colors.bubbleOther, borderBottomLeftRadius: 2 },
    unavailable: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
    unavailableText: { fontSize: 13, color: colors.textSecondary, fontStyle: 'italic' },
  }), [colors]);

  const hasFile = !!mediaPath;

  return (
    <View style={[bubbleStyles.row, isMe ? bubbleStyles.rowMe : bubbleStyles.rowOther]}>
      <View style={[bubbleStyles.bubble, isMe ? bubbleStyles.bubbleMe : bubbleStyles.bubbleOther]}>
        {hasFile ? (
          <VoiceNotePlayer mediaPath={mediaPath} isMe={isMe} timestamp={timestamp} colors={colors} fontSize={fontSize} />
        ) : (
          <View style={bubbleStyles.unavailable}>
            <Ionicons name="mic-off-outline" size={20} color={colors.textSecondary} />
            <Text style={bubbleStyles.unavailableText}>Voice note unavailable</Text>
          </View>
        )}
      </View>
    </View>
  );
}
