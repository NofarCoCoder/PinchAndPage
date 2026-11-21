import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { Colors, Typography } from '@/theme';
import { isVideoUrl } from '../constants';
import { useMediaUrl } from '../hooks/useMediaUrl';
import { MediaImage } from './MediaImage';

export interface MediaGalleryProps {
  urls?: string[];
  height?: number;
}

function VideoPlayer({ url }: { url: string }) {
  const { uri, error } = useMediaUrl(url);

  if (!uri) {
    return (
      <View style={[styles.videoView, styles.videoPending]}>
        {error ? (
          <Text variant="bodySmall" style={styles.videoLabel}>
            This video could not be loaded. Check your connection.
          </Text>
        ) : (
          <ActivityIndicator color={Colors.paper} />
        )}
      </View>
    );
  }

  return <VideoPlayerView uri={uri} />;
}

function VideoPlayerView({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (instance) => {
    instance.play();
  });

  return (
    <VideoView
      player={player}
      style={styles.videoView}
      nativeControls
      surfaceType="textureView"
      contentFit="contain"
    />
  );
}

export function MediaGallery({ urls, height = 220 }: MediaGalleryProps) {
  const [activeVideo, setActiveVideo] = useState<string | null>(null);
  const { width } = useWindowDimensions();

  const items = urls ?? [];
  if (items.length === 0) return null;

  const tileWidth = Math.min(width - 48, 640);

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        style={{ height }}
        contentContainerStyle={styles.track}
      >
        {items.map((url, index) => {
          const key = `${url}-${index}`;

          if (isVideoUrl(url)) {
            return (
              <Pressable
                key={key}
                onPress={() => setActiveVideo(url)}
                style={[styles.tile, styles.videoTile, { width: tileWidth }]}
                accessibilityRole="button"
                accessibilityLabel="Play video"
              >
                <Text style={styles.playGlyph}>▶</Text>
                <Text variant="caption" style={styles.videoLabel}>
                  Play video
                </Text>
              </Pressable>
            );
          }

          return (
            <View key={key} style={[styles.tile, { width: tileWidth }]}>
              <MediaImage
                url={url}
                style={styles.image}
                contentFit="cover"
                accessibilityLabel={`Recipe photo ${index + 1}`}
              />
            </View>
          );
        })}
      </ScrollView>

      {items.length > 1 ? (
        <Text variant="caption" style={styles.hint}>
          Swipe to see all {items.length} attachments
        </Text>
      ) : null}

      <Modal
        visible={activeVideo !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setActiveVideo(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            {activeVideo ? <VideoPlayer url={activeVideo} /> : null}
            <Button
              label="Close video"
              variant="outline"
              onPress={() => setActiveVideo(null)}
              style={styles.closeButton}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: Typography.spacing.lg,
  },
  track: {
    flexDirection: 'row',
  },
  tile: {
    height: '100%',
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  videoTile: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.ink,
    borderColor: Colors.ink,
  },
  playGlyph: {
    color: Colors.paper,
    fontSize: 34,
    marginBottom: 4,
  },
  videoLabel: {
    color: Colors.paper,
    fontWeight: '600',
  },
  hint: {
    color: Colors.muted,
    marginTop: 6,
    textAlign: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    padding: Typography.spacing.md,
  },
  modalCard: {
    backgroundColor: Colors.ink,
    borderRadius: 12,
    padding: Typography.spacing.md,
    ...Platform.select({
      web: { maxWidth: 720, width: '100%', alignSelf: 'center' as const },
    }),
  },
  videoView: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 8,
    overflow: 'hidden',
  },
  videoPending: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: Typography.spacing.md,
  },
  closeButton: {
    marginTop: Typography.spacing.md,
    borderColor: Colors.paper,
  },
});
