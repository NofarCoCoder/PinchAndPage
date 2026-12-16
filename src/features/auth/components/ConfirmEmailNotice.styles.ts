import { Typography, themedStyles } from '@/theme';

export const styles = themedStyles((Colors) => ({
  notice: {
    backgroundColor: Colors.notice,
    borderWidth: 1,
    borderColor: Colors.noticeBorder,
    borderRadius: 10,
    padding: Typography.spacing.sm,
    marginBottom: Typography.spacing.md,
    gap: Typography.spacing.xs,
  },
  row: {
    flexDirection: 'row',
    gap: Typography.spacing.sm,
  },
  icon: {
    marginTop: 1,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: Colors.noticeInk,
    fontWeight: '600',
  },
  body: {
    color: Colors.noticeInk,
  },
  error: {
    color: Colors.error,
  },
  resend: {
    alignSelf: 'flex-end',
    paddingVertical: 6,
    paddingHorizontal: Typography.spacing.sm,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.noticeBorder,
  },
  resendDisabled: {
    opacity: 0.55,
  },
  resendText: {
    color: Colors.noticeInk,
    fontWeight: '600',
  },
}));
