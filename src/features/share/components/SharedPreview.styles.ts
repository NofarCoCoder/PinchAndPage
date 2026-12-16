import { Typography, glass, themedStyles } from '@/theme';

export const styles = themedStyles((Colors, Shadows) => ({
  card: {
    gap: Typography.spacing.sm,
    padding: Typography.spacing.lg,
    borderRadius: Typography.radius.lg,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    ...glass(Colors),
    boxShadow: Shadows.soft,
  },
  hero: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: Typography.radius.md,
  },
  title: {
    color: Colors.ink,
  },
  heading: {
    color: Colors.ink,
    marginTop: Typography.spacing.sm,
  },
  line: {
    color: Colors.ink,
  },
  muted: {
    color: Colors.muted,
  },
  bookHead: {
    flexDirection: 'row',
    gap: Typography.spacing.md,
    alignItems: 'center',
  },
  list: {
    gap: Typography.spacing.sm,
    marginTop: Typography.spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    color: Colors.ink,
    fontWeight: '500',
  },
  thumb: {
    borderRadius: 10,
    backgroundColor: Colors.surface,
  },
  thumbEmpty: {
    backgroundColor: Colors.accentSoft,
  },
}));
