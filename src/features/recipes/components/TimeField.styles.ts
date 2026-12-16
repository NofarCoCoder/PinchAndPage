import { Typography, themedStyles, glass } from '@/theme';

export const styles = themedStyles((Colors) => ({
  label: {
    color: Colors.muted,
    marginBottom: Typography.spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Typography.spacing.sm,
  },
  box: {
    minHeight: 48,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: Colors.fill,
  },
  boxOpen: {
    borderColor: Colors.accent,
  },
  number: {
    flex: 1,
    minWidth: 0, // a text box otherwise keeps a built-in width and pushes the row wider than the form
    width: 0,
    paddingHorizontal: Typography.spacing.md,
    color: Colors.ink,
    fontFamily: Typography.body,
    textAlign: 'center',
  },
  unitColumn: {
    width: 140,
  },
  unit: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Typography.spacing.md,
  },
  unitText: {
    color: Colors.ink,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.75,
  },
  // A drawn chevron, like the language drop-down.
  chevron: {
    width: 9,
    height: 9,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderColor: Colors.ink,
    transform: [{ rotate: '45deg' }],
    marginTop: -4,
    marginHorizontal: 4,
  },
  chevronOpen: {
    transform: [{ rotate: '-135deg' }],
    marginTop: 4,
  },
  list: {
    marginTop: Typography.spacing.xs,
    borderRadius: 12,
    ...glass(Colors, true),
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 46,
    paddingHorizontal: Typography.spacing.md,
  },
  optionDivider: {
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  optionText: {
    color: Colors.ink,
  },
  optionSelected: {
    fontWeight: '700',
  },
  check: {
    color: Colors.accent,
    fontWeight: '700',
  },
}));
