import { Typography, themedStyles } from '@/theme';

export const styles = themedStyles((Colors) => ({
  chip: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
    paddingHorizontal: Typography.spacing.md,
    borderRadius: Typography.radius.pill,
    backgroundColor: Colors.surface,
  },
  tag: {
    minHeight: 28,
    paddingHorizontal: Typography.spacing.sm + 2,
    borderWidth: 0,
    backgroundColor: Colors.accentSoft,
  },
  selected: {
    backgroundColor: Colors.accent,
  },
  pressed: {
    opacity: 0.8,
  },
  text: {
    color: Colors.ink,
    fontWeight: '500',
  },
  tagText: {
    fontSize: 13,
    color: Colors.accent,
  },
  textSelected: {
    color: Colors.onAccent,
    fontWeight: '600',
  },
}));
