import { StyleSheet } from 'react-native';
import { Typography, themedStyles, glass } from '@/theme';

export const styles = themedStyles((Colors) => ({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
    paddingHorizontal: Typography.spacing.md,
    borderRadius: 12,
    ...glass(Colors, true),
    borderWidth: 1,
    borderColor: Colors.border,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 999,
    ...glass(Colors, true),
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    boxShadow: '0px 4px 14px rgba(16, 18, 27, 0.12)',
  },
  fieldOpen: {
    borderColor: Colors.ink,
  },
  chevronSmall: {
    width: 6,
    height: 6,
    borderRightWidth: 1.5,
    borderBottomWidth: 1.5,
    marginTop: -3,
    marginHorizontal: 1,
  },
  // Floats under the pill, on the screen's right edge, over whatever is below.
  listFloating: {
    position: 'absolute',
    top: 40,
    right: 0,
    minWidth: 150,
    zIndex: 10,
    boxShadow: '0px 10px 30px rgba(16, 18, 27, 0.18)',
  },
  fieldText: {
    color: Colors.ink,
    fontWeight: '600',
  },
  // A drawn chevron: two borders of a small square, rotated to point down (or up when open).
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
    minHeight: 48,
    paddingHorizontal: Typography.spacing.md,
  },
  optionDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  optionText: {
    color: Colors.ink,
  },
  optionTextSelected: {
    fontWeight: '600',
  },
  check: {
    color: Colors.accent,
    fontWeight: '700',
  },
  pressed: {
    backgroundColor: Colors.buttonSecondary,
  },
}));
