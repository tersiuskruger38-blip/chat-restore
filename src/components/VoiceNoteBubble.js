import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Ionicons } from '@expo/vector-icons';
import { colors, fontSize } from '../theme';

export default function VoiceNoteBubble({ mediaPath, isMe, timestamp }) {
  const player = useAudioPlayer(mediaPath);
  const status = useAudioPlayerStatus(player);
  const isPlaying = status.playing;
  const durationMs = status.duration || 0;
  const positionMs = status.currentTime || 0;
  const progress = durationMs > 0 ? positionMs / durationMs : 0;

  const time = new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  function formatDuration(ms) {
    const totalSec = Math.floor(ms / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${min}:${sec.toString().padStart(2, '0')}`;
  }

  async function togglePlay() {
    if (isPlaying) {
      player.pause();
    } else {
      if (positionMs >= durationMs && durationMs > 0) {
        player.seekTo(0);
      }
      player.play();
    }
  }

  return (
    <View style={[styles.row, isMe ? styles.rowMe : styles.rowOther]}>
      <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleOther]}>
        <View style={styles.content}>
          <TouchableOpacity onPress={togglePlay} style={styles.playBtn}>
            <Ionicons
              name={isPlaying ? 'pause' : 'play'}
              size={24}
              color={colors.headerDark}
            />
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
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: 8, marginVertical: 1 },
  rowMe: { alignItems: 'flex-end' },
  rowOther: { alignItems: 'flex-start' },
  bubble: {
    maxWidth: '75%',
    minWidth: 200,
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 4,
    borderRadius: 8,
  },
  bubbleMe: { backgroundColor: colors.bubbleMe, borderBottomRightRadius: 0 },
  bubbleOther: { backgroundColor: colors.bubbleOther, borderBottomLeftRadius: 0 },
  content: { flexDirection: 'row', alignItems: 'center' },
  playBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  waveContainer: { flex: 1 },
  progressBg: {
    height: 4,
    backgroundColor: 'rgba(0,0,0,0.15)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.headerDark,
    borderRadius: 2,
  },
  duration: { fontSize: 11, color: colors.textTime, marginTop: 2 },
  time: { fontSize: fontSize.xs, color: colors.textTime, alignSelf: 'flex-end', marginTop: 2 },
});
