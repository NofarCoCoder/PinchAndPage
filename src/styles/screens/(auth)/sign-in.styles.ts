import { Typography, themedStyles } from '@/theme';

export const styles = themedStyles((Colors) => ({
  // Compact, so the whole form fits on the screen without scrolling.
  header: {
    marginBottom: Typography.spacing.md,
  },
  brand: {
    fontFamily: Typography.serif,
    fontSize: 17,
    lineHeight: 22,
    color: Colors.accent,
    marginBottom: 2,
  },
  title: {
    color: Colors.ink,
    fontSize: 28,
    lineHeight: 34,
    marginBottom: 2,
  },
  subtitle: {
    color: Colors.muted,
  },
  // The form sits straight on the page; the page is the card.
  formCard: {},
  inputGroup: {
    marginBottom: 0,
  },
  buttonContainer: {
    marginTop: Typography.spacing.xs,
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 12,
    gap: Typography.spacing.sm,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.border,
  },
  dividerText: {
    color: Colors.muted,
    fontWeight: '600',
  },
  socialButtonsGroup: {
    gap: Typography.spacing.sm,
  },
  socialButton: {
    minHeight: 48,
  },
  errorBanner: {
    backgroundColor: Colors.errorSoft,
    borderWidth: 1,
    borderColor: Colors.errorBorder,
    borderRadius: 8,
    padding: Typography.spacing.sm,
    marginBottom: Typography.spacing.md,
  },
  errorBannerText: {
    color: Colors.error,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Typography.spacing.sm,
    gap: Typography.spacing.xs,
  },
  footerPrompt: {
    color: Colors.muted,
  },
  linkButton: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
    paddingHorizontal: Typography.spacing.xs,
  },
  linkText: {
    color: Colors.accent,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
}));
