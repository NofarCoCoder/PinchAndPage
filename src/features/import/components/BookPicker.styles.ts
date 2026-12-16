import { Typography, themedStyles } from '@/theme';

export const styles = themedStyles((Colors) => ({
  block: {
    marginBottom: Typography.spacing.md,
  },
  label: {
    color: Colors.ink,
    fontWeight: '500',
    marginBottom: Typography.spacing.xs,
  },
  loader: {
    alignSelf: 'flex-start',
  },
  muted: {
    color: Colors.muted,
  },
  createButton: {
    alignSelf: 'flex-start',
    marginTop: Typography.spacing.sm,
  },
  row: {
    gap: Typography.spacing.sm,
    paddingVertical: 2,
  },
  error: {
    color: Colors.error,
    marginTop: Typography.spacing.xs,
  },
}));
