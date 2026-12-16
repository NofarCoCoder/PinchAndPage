import { Platform } from 'react-native';
import { Typography, themedStyles } from '@/theme';

export const styles = themedStyles((Colors) => ({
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
    backgroundColor: Colors.night,
    borderColor: Colors.night,
  },
  playGlyph: {
    color: Colors.ivory,
    fontSize: 34,
    marginBottom: 4,
  },
  videoLabel: {
    color: Colors.ivory,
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
}));
