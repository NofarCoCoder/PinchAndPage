import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Text } from '@/components/ui/Text';
import { Button } from '@/components/ui/Button';
import { Colors } from '@/theme';
import { isVideoUrl } from '../constants';
import { useMediaUrl } from '../hooks/useMediaUrl';
import { MediaImage } from './MediaImage';
import { useTranslation } from 'react-i18next';

import { styles } from './MediaGallery.styles';
export interface MediaGalleryProps {
  urls?: string[];
  height?: number;
}

function VideoPlayer({ url }: { url: string }) {
  const { uri, error } = useMediaUrl(url);
  const { t } = useTranslation();

  if (!uri) {
    return (
      <View style={[styles.videoView, styles.videoPending]}>
        {error ? (
          <Text variant="bodySmall" style={styles.videoLabel}>
            {t('media.videoFailed')}
          </Text>
        ) : (
          <ActivityIndicator color={Colors.ivory} />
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
  const { t } = useTranslation();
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
                accessibilityLabel={t('media.playVideo')}
              >
                <Text style={styles.playGlyph}>▶</Text>
                <Text variant="caption" style={styles.videoLabel}>
                  {t('media.playVideo')}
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
                accessibilityLabel={t('media.recipePhoto', { number: index + 1 })}
              />
            </View>
          );
        })}
      </ScrollView>

      {items.length > 1 ? (
        <Text variant="caption" style={styles.hint}>
          {t('media.swipe', { count: items.length })}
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
              label={t('media.closeVideo')}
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
