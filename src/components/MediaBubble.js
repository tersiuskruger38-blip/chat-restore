import React, { useState } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, Modal, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useVideoPlayer, VideoView } from 'expo-video';
import { colors, fontSize } from '../theme';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

function ImageContent({ mediaPath }) {
  const [fullscreen, setFullscreen] = useState(false);

  return (
    <>
      <TouchableOpacity onPress={() => setFullscreen(true)} activeOpacity={0.9}>
        <Image source={{ uri: mediaPath }} style={styles.image} resizeMode="cover" />
      </TouchableOpacity>
      <Modal visible={fullscreen} transparent animationType="fade">
        <TouchableOpacity
          style={styles.fullscreenOverlay}
          onPress={() => setFullscreen(false)}
          activeOpacity={1}
        >
          <Image
            source={{ uri: mediaPath }}
            style={styles.fullscreenImage}
            resizeMode="contain"
          />
          <TouchableOpacity style={styles.closeBtn} onPress={() => setFullscreen(false)}>
            <Ionicons name="close" size={28} color="#fff" />
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

function VideoContent({ mediaPath }) {
  const player = useVideoPlayer(mediaPath, p => {
    p.loop = false;
  });

  return (
    <View style={styles.videoContainer}>
      <VideoView
        player={player}
        style={styles.video}
        allowsFullscreen
        allowsPictureInPicture={false}
      />
    </View>
  );
}

export default function MediaBubble({ mediaPath, mediaType, isMe, timestamp, message }) {
  const time = new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const isImage = mediaType === 'image';
  const isVideo = mediaType === 'video';

  return (
    <View style={[styles.row, isMe ? styles.rowMe : styles.rowOther]}>
      <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleOther]}>
        {isImage && <ImageContent mediaPath={mediaPath} />}
        {isVideo && <VideoContent mediaPath={mediaPath} />}
        {!isImage && !isVideo && (
          <View style={styles.docRow}>
            <Ionicons name="document-outline" size={24} color={colors.headerDark} />
            <Text style={styles.docText} numberOfLines={1}>{message}</Text>
          </View>
        )}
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
    maxWidth: '80%',
    paddingHorizontal: 4,
    paddingTop: 4,
    paddingBottom: 4,
    borderRadius: 8,
    overflow: 'hidden',
  },
  bubbleMe: { backgroundColor: colors.bubbleMe, borderBottomRightRadius: 0 },
  bubbleOther: { backgroundColor: colors.bubbleOther, borderBottomLeftRadius: 0 },
  image: { width: 240, height: 240, borderRadius: 6 },
  videoContainer: { width: 240, height: 180, borderRadius: 6, overflow: 'hidden' },
  video: { width: '100%', height: '100%' },
  docRow: { flexDirection: 'row', alignItems: 'center', padding: 8 },
  docText: { fontSize: fontSize.sm, color: colors.textPrimary, marginLeft: 8, flex: 1 },
  time: { fontSize: fontSize.xs, color: colors.textTime, alignSelf: 'flex-end', marginTop: 2, marginRight: 4 },
  fullscreenOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullscreenImage: { width: SCREEN_WIDTH, height: SCREEN_HEIGHT * 0.8 },
  closeBtn: { position: 'absolute', top: 50, right: 20 },
});
