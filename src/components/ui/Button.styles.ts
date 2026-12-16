import { Typography, themedStyles, glass, sheen } from '../../theme';

// iOS buttons: a filled system-blue button for the main action, a tinted one
// for the second, a grey bordered one for alternatives, and plain blue text.
export const styles = themedStyles((Colors) => ({
  button: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: Typography.radius.md,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 44,
    minHeight: 50,
  },
  primary: {
    backgroundColor: Colors.accent,
    ...sheen(Colors),
  },
  secondary: {
    backgroundColor: Colors.buttonSecondary,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  // The iOS grey button: a neutral fill that reads on white sheets and grey pages.
  outline: {
    ...glass(Colors),
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    boxShadow: '0px 1px 1px rgba(16, 18, 27, 0.04), 0px 6px 16px rgba(16, 18, 27, 0.06)',
  },
  ghost: {
    backgroundColor: 'transparent',
  },
  primaryPressed: {
    backgroundColor: Colors.buttonPrimary,
  },
  pressed: {
    opacity: 0.6,
  },
  disabled: {
    opacity: 0.4,
  },
  text: {
    fontFamily: Typography.body,
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.41,
    textAlign: 'center',
  },
  primaryText: {
    color: Colors.onAccent,
  },
  secondaryText: {
    color: Colors.accent,
  },
  outlineText: {
    color: Colors.accent,
  },
  ghostText: {
    color: Colors.accent,
  },
}));
