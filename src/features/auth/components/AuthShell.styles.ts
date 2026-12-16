import { Typography, themedStyles } from '@/theme';

export const styles = themedStyles((Colors, Shadows) => ({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.paper,
  },
  fill: {
    flex: 1,
  },
  // Computer: the open book lies on the table, in the middle of the screen.
  table: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Typography.spacing.xl,
    paddingVertical: Typography.spacing.lg,
  },
  book: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 1040,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: Colors.page,
    boxShadow: Shadows.book,
  },
  cover: {
    flex: 1,
    backgroundColor: Colors.night,
    overflow: 'hidden',
  },
  photo: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  },
  // Sapphire over the photo, then the shade that deepens toward the name.
  tint: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(38,59,115,0.12)',
  },
  frame: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: Colors.champagne,
  },
  frameOuter: {
    top: 22,
    bottom: 22,
    start: 22,
    end: 22,
    opacity: 0.9,
  },
  frameInner: {
    top: 29,
    bottom: 29,
    start: 29,
    end: 29,
    opacity: 0.45,
  },
  // On a phone the frame is finer and closer to the edge.
  bandFrameOuter: {
    top: 14,
    bottom: 14,
    start: 14,
    end: 14,
    opacity: 0.85,
  },
  bandFrameInner: {
    top: 19,
    bottom: 19,
    start: 19,
    end: 19,
    opacity: 0.4,
  },
  page: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: Colors.page,
  },
  gutter: {
    flexDirection: 'row',
  },
  gutterStrip: {
    width: 6,
    backgroundColor: Colors.night,
  },
  pageInner: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 56,
    paddingTop: 44,
    paddingBottom: 20,
  },
  // Phone: the cover is a band at the top, the form is the page below it.
  column: {
    flexGrow: 1,
  },
  columnCentered: {
    justifyContent: 'center',
  },
  // Grows into any height the form leaves, so a tall phone has no empty space at the bottom.
  coverBand: {
    flexGrow: 1,
    backgroundColor: Colors.night,
    borderBottomStartRadius: 22,
    borderBottomEndRadius: 22,
    overflow: 'hidden',
  },
  phonePage: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    paddingHorizontal: Typography.spacing.lg,
    paddingTop: Typography.spacing.lg,
    paddingBottom: Typography.spacing.md,
  },
}));
