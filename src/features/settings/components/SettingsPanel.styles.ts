import { Typography, themedStyles } from '@/theme';

export const styles = themedStyles((Colors) => ({
  section: {
    marginBottom: Typography.spacing.xl,
  },
  label: {
    color: Colors.ink,
    fontWeight: '600',
    marginBottom: Typography.spacing.sm,
    marginStart: Typography.spacing.xs,
  },
  hint: {
    color: Colors.muted,
    marginTop: Typography.spacing.sm,
    marginStart: Typography.spacing.xs,
  },
}));
