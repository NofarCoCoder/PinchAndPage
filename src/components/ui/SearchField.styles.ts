import { Typography, themedStyles } from '@/theme';

export const styles = themedStyles((Colors) => ({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    minHeight: 40,
    paddingHorizontal: Typography.spacing.sm + 2,
    borderRadius: Typography.radius.sm + 2,
    borderCurve: 'continuous',
    // The iOS search bar: a grey fill, no outline.
    backgroundColor: Colors.fill,
  },
  input: {
    flex: 1,
    minHeight: 40,
    fontFamily: Typography.body,
    fontSize: 17,
    color: Colors.ink,
    textAlign: 'auto',
    outlineStyle: 'none',
  } as object,
}));
