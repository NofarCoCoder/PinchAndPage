import { Typography, glass, themedStyles } from '@/theme';

export const styles = themedStyles((Colors, Shadows) => ({
  ribbon: {
    position: 'absolute',
    top: -2,
    zIndex: 3,
  },
  ribbonBody: {
    width: '100%',
    boxShadow: '1px 2px 3px rgba(0, 0, 0, 0.25)',
  },
  tails: {
    flexDirection: 'row',
  },
  tail: {
    width: 0,
    height: 0,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Typography.spacing.lg,
  },
  panel: {
    width: '100%',
    maxWidth: 360,
    padding: Typography.spacing.lg,
    borderRadius: Typography.radius.lg,
    gap: Typography.spacing.sm,
    ...glass(Colors, true),
    boxShadow: Shadows.book,
  },
  title: {
    color: Colors.ink,
  },
  hint: {
    color: Colors.muted,
  },
  colors: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Typography.spacing.sm,
    marginVertical: Typography.spacing.sm,
  },
  swatch: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.9)',
    boxShadow: '0px 1px 3px rgba(0, 0, 0, 0.2)',
  },
  swatchSelected: {
    borderWidth: 3,
    borderColor: Colors.ink,
  },
  disabled: {
    opacity: 0.4,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Typography.spacing.sm,
    minHeight: 48,
    borderRadius: Typography.radius.md,
    backgroundColor: Colors.fill,
  },
  primary: {
    backgroundColor: Colors.accent,
  },
  primaryText: {
    color: Colors.onAccent,
    fontWeight: '600',
  },
  removeText: {
    color: Colors.error,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.7,
  },
}));
