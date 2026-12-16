import { Typography, themedStyles } from '@/theme';

export const styles = themedStyles((Colors) => ({
  banner: {
    flexDirection: 'row',
    gap: Typography.spacing.sm,
    padding: Typography.spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.noticeBorder,
    backgroundColor: Colors.notice,
    marginBottom: Typography.spacing.md,
  },
  text: { flex: 1 },
  title: { color: Colors.noticeInk, fontWeight: '700' },
  body: { color: Colors.noticeInk, marginTop: 2 },
  actions: { flexDirection: 'row', gap: Typography.spacing.sm, marginTop: Typography.spacing.sm },
  primary: {
    minHeight: 36,
    paddingHorizontal: Typography.spacing.md,
    borderRadius: 18,
    justifyContent: 'center',
    backgroundColor: Colors.accentDeep,
  },
  primaryText: { color: Colors.onDeep, fontWeight: '700' },
  secondary: {
    minHeight: 36,
    paddingHorizontal: Typography.spacing.md,
    borderRadius: 18,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.noticeInk,
  },
  secondaryText: { color: Colors.noticeInk, fontWeight: '600' },
  pressed: { opacity: 0.7 },
}));
