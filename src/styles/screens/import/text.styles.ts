import { Typography, themedStyles, wash } from '@/theme';

export const styles = themedStyles((Colors) => ({
  safeArea: { flex: 1, backgroundColor: Colors.paper, ...wash(Colors) },
  container: { padding: Typography.spacing.lg, maxWidth: 640, width: '100%', alignSelf: 'center' },
  pasteButton: { alignSelf: 'flex-start', marginBottom: Typography.spacing.md },
  textArea: { minHeight: 260, textAlignVertical: 'top' },
  errorBox: {
    backgroundColor: Colors.notice,
    borderColor: Colors.noticeBorder,
    borderWidth: 1,
    borderRadius: 8,
    padding: Typography.spacing.md,
    marginVertical: Typography.spacing.sm,
  },
  errorText: { color: Colors.noticeInk },
  progress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    marginVertical: Typography.spacing.md,
  },
  progressText: { color: Colors.muted, flex: 1 },
  submit: { marginTop: Typography.spacing.md },
}));
