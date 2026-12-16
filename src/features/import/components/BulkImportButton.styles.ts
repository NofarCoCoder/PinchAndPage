import { Typography, themedStyles, glass } from '@/theme';

export const styles = themedStyles((Colors) => ({
  stack: {
    gap: Typography.spacing.sm,
    marginBottom: Typography.spacing.md,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.accentDeep,
    ...glass(Colors),
    overflow: 'hidden',
  },
  buttonDone: {
    backgroundColor: Colors.accentDeep,
  },
  fill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    backgroundColor: Colors.accentSoft,
  },
  body: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.md,
    paddingVertical: Typography.spacing.sm,
    paddingHorizontal: Typography.spacing.md,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.accentDeep,
  },
  iconDone: {
    backgroundColor: Colors.success,
  },
  text: {
    flex: 1,
  },
  title: {
    color: Colors.ink,
    fontWeight: '700',
  },
  titleDone: {
    color: Colors.ivory,
  },
  subtitle: {
    color: Colors.muted,
    marginTop: 2,
  },
  subtitleDone: {
    color: Colors.ivory,
    opacity: 0.85,
  },
  count: {
    fontFamily: Typography.heading,
    fontSize: 16,
    color: Colors.accent,
  },
  close: {
    paddingHorizontal: Typography.spacing.md,
    alignSelf: 'stretch',
    justifyContent: 'center',
  },
}));
