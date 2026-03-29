import React, { useState, useCallback, useMemo } from 'react';
import {
  View, Text, FlatList, Image, TouchableOpacity, Pressable, StyleSheet, Modal, Dimensions,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useVideoPlayer, VideoView } from 'expo-video';
import { getMediaMessages } from '../database/db';
import { useTheme } from '../ThemeContext';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const NUM_COLUMNS = 3;
const GAP = 2;
const TILE_SIZE = (SCREEN_WIDTH - GAP * (NUM_COLUMNS + 1)) / NUM_COLUMNS;

function toUri(path) {
  if (!path) return path;
  if (path.startsWith('file://') || path.startsWith('content://')) return path;
  return 'file://' + path;
}

function VideoViewer({ mediaPath }) {
  const player = useVideoPlayer(toUri(mediaPath), p => { p.loop = false; });
  return (
    <VideoView
      player={player}
      style={{ width: SCREEN_WIDTH, height: SCREEN_HEIGHT * 0.7 }}
      allowsFullscreen
      allowsPictureInPicture={false}
    />
  );
}

export default function MediaGalleryScreen({ route }) {
  const { chatId } = route.params;
  const { colors } = useTheme();
  const [media, setMedia] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [filter, setFilter] = useState('all'); // 'all', 'image', 'video'

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      getMediaMessages(chatId).then(msgs => {
        setMedia(msgs.filter(m => m.media_path));
        setLoading(false);
      });
    }, [chatId])
  );

  const filtered = useMemo(() => {
    if (filter === 'all') return media;
    return media.filter(m => m.media_type === filter);
  }, [media, filter]);

  const imageCount = useMemo(() => media.filter(m => m.media_type === 'image').length, [media]);
  const videoCount = useMemo(() => media.filter(m => m.media_type === 'video').length, [media]);
  const selected = selectedIndex !== null ? filtered[selectedIndex] : null;

  const styles = useMemo(() => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.listBackground },
    filterBar: {
      flexDirection: 'row',
      paddingHorizontal: 12,
      paddingVertical: 10,
      gap: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.listDivider,
    },
    filterChip: {
      paddingHorizontal: 14,
      paddingVertical: 6,
      borderRadius: 16,
      backgroundColor: colors.searchBar,
    },
    filterChipActive: {
      backgroundColor: colors.headerDark,
    },
    filterText: {
      fontSize: 13,
      color: colors.textSecondary,
      fontWeight: '500',
    },
    filterTextActive: {
      color: '#FFFFFF',
    },
    grid: { padding: GAP },
    tile: {
      width: TILE_SIZE,
      height: TILE_SIZE,
      margin: GAP / 2,
      borderRadius: 4,
      overflow: 'hidden',
      backgroundColor: colors.searchBar,
    },
    tileImage: {
      width: '100%',
      height: '100%',
    },
    videoOverlay: {
      position: 'absolute',
      bottom: 4,
      left: 4,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
    },
    empty: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 40,
    },
    emptyText: {
      fontSize: 15,
      color: colors.textSecondary,
      marginTop: 12,
      textAlign: 'center',
    },
    modalBg: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.95)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    modalClose: {
      position: 'absolute',
      top: 50,
      right: 20,
      zIndex: 10,
    },
    modalDate: {
      position: 'absolute',
      bottom: 40,
      alignSelf: 'center',
      backgroundColor: 'rgba(0,0,0,0.6)',
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 8,
    },
    modalDateText: {
      color: '#fff',
      fontSize: 13,
    },
    navButton: {
      position: 'absolute',
      top: '50%',
      padding: 12,
      zIndex: 10,
    },
  }), [colors]);

  if (loading) {
    return (
      <View style={[styles.container, { alignItems: 'center', justifyContent: 'center' }]}>
        <ActivityIndicator size="large" color={colors.headerDark} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.filterBar}>
        {[
          { key: 'all', label: `All (${media.length})` },
          { key: 'image', label: `Photos (${imageCount})` },
          { key: 'video', label: `Videos (${videoCount})` },
        ].map(f => (
          <TouchableOpacity
            key={f.key}
            style={[styles.filterChip, filter === f.key && styles.filterChipActive]}
            onPress={() => setFilter(f.key)}
          >
            <Text style={[styles.filterText, filter === f.key && styles.filterTextActive]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {filtered.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="images-outline" size={48} color={colors.textSecondary} />
          <Text style={styles.emptyText}>No media found</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          numColumns={NUM_COLUMNS}
          keyExtractor={item => String(item.id)}
          contentContainerStyle={styles.grid}
          renderItem={({ item, index }) => (
            <Pressable
              style={({ pressed }) => [styles.tile, pressed && { opacity: 0.7 }]}
              onPress={() => setSelectedIndex(index)}
            >
              <Image
                source={{ uri: toUri(item.media_path) }}
                style={styles.tileImage}
                resizeMode="cover"
              />
              {item.media_type === 'video' && (
                <View style={styles.videoOverlay}>
                  <Ionicons name="play-circle" size={20} color="rgba(255,255,255,0.9)" />
                </View>
              )}
            </Pressable>
          )}
        />
      )}

      <Modal visible={selected !== null} transparent animationType="fade">
        <View style={styles.modalBg}>
          <TouchableOpacity style={styles.modalClose} onPress={() => setSelectedIndex(null)}>
            <Ionicons name="close" size={28} color="#fff" />
          </TouchableOpacity>

          {selectedIndex > 0 && (
            <TouchableOpacity
              style={[styles.navButton, { left: 0 }]}
              onPress={() => setSelectedIndex(i => i - 1)}
            >
              <Ionicons name="chevron-back" size={32} color="#fff" />
            </TouchableOpacity>
          )}

          {selectedIndex < filtered.length - 1 && (
            <TouchableOpacity
              style={[styles.navButton, { right: 0 }]}
              onPress={() => setSelectedIndex(i => i + 1)}
            >
              <Ionicons name="chevron-forward" size={32} color="#fff" />
            </TouchableOpacity>
          )}

          {selected?.media_type === 'video' ? (
            <VideoViewer mediaPath={selected.media_path} />
          ) : (
            <Image
              source={{ uri: toUri(selected?.media_path) }}
              style={{ width: SCREEN_WIDTH, height: SCREEN_HEIGHT * 0.8 }}
              resizeMode="contain"
            />
          )}

          {selected && (
            <View style={styles.modalDate}>
              <Text style={styles.modalDateText}>
                {new Date(selected.date).toLocaleDateString(undefined, {
                  day: 'numeric', month: 'long', year: 'numeric',
                })}
                {' · '}
                {selected.author || 'You'}
              </Text>
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
}
