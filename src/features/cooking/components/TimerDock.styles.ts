import { Typography, themedStyles } from '@/theme';

export const styles = themedStyles((Colors) => ({
  dock: {
    gap: Typography.spacing.sm,
    paddingTop: Typography.spacing.sm,
  },
  timer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    paddingVertical: Typography.spacing.sm,
    paddingHorizontal: Typography.spacing.md,
    borderRadius: Typography.radius.md,
    backgroundColor: Colors.night,
  },
  timerFinished: {
    backgroundColor: Colors.error,
  },
  timerText: {
    flex: 1,
  },
  label: {
    color: 'rgba(246, 240, 226, 0.75)', // Colors.ivory, softer
  },
  clock: {
    color: Colors.ivory,
    fontVariant: ['tabular-nums'],
  },
  onAlert: {
    color: Colors.ivory,
  },
  actions: {
    flexDirection: 'row',
    gap: Typography.spacing.xs,
  },
  action: {
    minWidth: Typography.minTap,
    minHeight: Typography.minTap,
    borderRadius: Typography.minTap / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(246, 240, 226, 0.14)', // Colors.ivory at 14% on the dark timer
  },
  actionWide: {
    paddingHorizontal: Typography.spacing.md,
  },
  actionLight: {
    backgroundColor: Colors.ivory,
  },
  actionText: {
    color: Colors.ivory,
    fontWeight: '700',
  },
  actionTextLight: {
    color: Colors.error,
  },
  pressed: {
    opacity: 0.7,
  },
}));
