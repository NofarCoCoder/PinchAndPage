import { Typography, themedStyles } from '@/theme';

export const styles = themedStyles((Colors, Shadows) => ({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(23, 26, 38, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Typography.spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: Colors.paper,
    borderRadius: Typography.radius.lg,
    padding: Typography.spacing.lg,
    alignItems: 'center',
    boxShadow: Shadows.book,
  },
  badge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Typography.spacing.md,
  },
  title: {
    color: Colors.ink,
    textAlign: 'center',
  },
  text: {
    color: Colors.muted,
    textAlign: 'center',
    marginTop: Typography.spacing.xs,
    marginBottom: Typography.spacing.lg,
  },
  button: {
    alignSelf: 'stretch',
    marginTop: Typography.spacing.sm,
  },
  uploading: {
    flexDirection: 'row',
    gap: Typography.spacing.sm,
    alignItems: 'center',
    paddingVertical: Typography.spacing.md,
  },
  muted: {
    color: Colors.muted,
  },
  error: {
    color: Colors.error,
    textAlign: 'center',
  },
}));
