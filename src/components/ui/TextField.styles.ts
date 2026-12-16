import { Typography, themedStyles } from '../../theme';

// iOS text fields: a soft grey fill (tertiarySystemFill), no outline, rounded
// corners; it reads on both the grouped background and white cells.
export const styles = themedStyles((Colors) => ({
  container: {
    marginBottom: Typography.spacing.sm,
  },
  label: {
    marginBottom: 6,
    color: Colors.muted,
    fontWeight: '500',
  },
  input: {
    minHeight: 48,
    paddingHorizontal: 14,
    fontFamily: Typography.body,
    fontSize: 17,
    color: Colors.ink,
    borderWidth: 1,
    borderColor: 'transparent',
    borderRadius: Typography.radius.sm + 2,
    borderCurve: 'continuous',
    paddingVertical: 10,
    backgroundColor: Colors.fill,
  },
  inputError: {
    borderColor: Colors.error,
  },
  errorText: {
    color: Colors.error,
    marginTop: 4,
  },
}));
