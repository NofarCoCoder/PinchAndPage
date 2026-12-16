import { Typography, themedStyles } from '@/theme';

export const styles = themedStyles((Colors) => ({
  wrapper: {
    marginBottom: Typography.spacing.lg,
  },
  back: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
    alignSelf: 'flex-start',
    marginBottom: Typography.spacing.sm,
  },
  backText: {
    color: Colors.accent,
    fontWeight: '700',
  },
  title: {
    color: Colors.ink,
  },
  subtitle: {
    color: Colors.muted,
    marginTop: Typography.spacing.xs,
  },
}));
