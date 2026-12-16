import { Typography, themedStyles, wash } from '@/theme';

export const styles = themedStyles((Colors) => ({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.paper,
    ...wash(Colors),
  },
  content: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    padding: Typography.spacing.lg,
    gap: Typography.spacing.md,
  },
  title: {
    color: Colors.ink,
  },
  loader: {
    marginTop: Typography.spacing.xl,
  },
  notice: {
    padding: Typography.spacing.md,
    borderRadius: Typography.radius.md,
    backgroundColor: Colors.notice,
    borderWidth: 1,
    borderColor: Colors.noticeBorder,
  },
  noticeText: {
    color: Colors.noticeInk,
  },
  error: {
    color: Colors.error,
  },
  hint: {
    color: Colors.muted,
    textAlign: 'center',
  },
}));
