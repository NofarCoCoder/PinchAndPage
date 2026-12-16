import { Typography, themedStyles } from '@/theme';

export const styles = themedStyles((Colors) => ({
  container: {
    marginBottom: Typography.spacing.md,
  },
  label: {
    color: Colors.ink,
    fontWeight: '500',
    marginBottom: 6,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: Typography.spacing.sm,
  },
  secondRow: {
    marginTop: Typography.spacing.sm,
  },
  pickerButton: {
    flex: 1,
    paddingHorizontal: 8,
    minHeight: Typography.minTap,
  },
  pickerButtonText: {
    fontSize: 14,
  },
  statusBlock: {
    marginTop: Typography.spacing.sm,
    gap: 6,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.border,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.accent,
  },
  statusText: {
    color: Colors.muted,
  },
  errorText: {
    color: Colors.error,
    marginTop: Typography.spacing.sm,
  },
  hint: {
    color: Colors.muted,
    marginTop: 6,
  },
}));
