import { Typography, themedStyles } from '@/theme';

/** Widest a form card gets on a computer: one comfortable column of fields. */
export const DIALOG_MAX_WIDTH = 560;
/** Widest a form shown as a full page gets. */
export const PAGE_MAX_WIDTH = 720;

export const styles = themedStyles((Colors) => ({
  dialog: {
    width: '100%',
    maxWidth: DIALOG_MAX_WIDTH,
    maxHeight: '100%',
    alignSelf: 'center',
    // Shrink to fit the screen; the scroll view inside takes up the rest.
    flexShrink: 1,
    overflow: 'hidden',
    backgroundColor: Colors.paper,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  page: {
    flex: 1,
    width: '100%',
    maxWidth: PAGE_MAX_WIDTH,
    alignSelf: 'center',
  },
  scroll: {
    flexGrow: 0,
  },
  dialogContent: {
    padding: Typography.spacing.lg,
  },
  pageContent: {
    paddingHorizontal: Typography.spacing.lg,
    paddingTop: Typography.spacing.md,
    paddingBottom: Typography.spacing.xl,
  },
}));
