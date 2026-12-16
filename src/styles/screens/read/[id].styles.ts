import { Typography, themedStyles } from '@/theme';

export const styles = themedStyles((Colors) => ({
  // The ribbon hangs near the spine, which is on the reading start side.
  ribbon: {
    start: 26,
  },
  table: {
    flex: 1,
    backgroundColor: Colors.night,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    paddingHorizontal: Typography.spacing.sm,
    paddingTop: Typography.spacing.xs,
  },
  topButton: {
    width: Typography.minTap,
    height: Typography.minTap,
    borderRadius: Typography.minTap / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    backgroundColor: 'rgba(246, 240, 226, 0.12)',
  },
  bookTitle: {
    flex: 1,
    textAlign: 'center',
    color: 'rgba(246, 240, 226, 0.75)',
    fontFamily: Typography.serif,
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leaf: {
    backfaceVisibility: 'hidden',
  },
  shade: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#000000',
  },
  coverPage: {
    width: '100%',
    height: '100%',
    aspectRatio: undefined,
  },
  paper: {
    flex: 1,
    backgroundColor: Colors.page,
    overflow: 'hidden',
  },
  paperLtr: {
    borderTopRightRadius: 6,
    borderBottomRightRadius: 6,
    borderTopLeftRadius: 2,
    borderBottomLeftRadius: 2,
  },
  paperRtl: {
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 6,
    borderTopRightRadius: 2,
    borderBottomRightRadius: 2,
  },
  gutter: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 18,
    flexDirection: 'row',
  },
  gutterLeft: {
    left: 0,
  },
  gutterRight: {
    right: 0,
    flexDirection: 'row-reverse',
  },
  gutterBand: {
    flex: 1,
    backgroundColor: '#000000',
  },
  pageScroll: {
    paddingHorizontal: '9%',
    paddingTop: Typography.spacing.lg,
    paddingBottom: Typography.spacing.lg,
  },
  plate: {
    alignSelf: 'center',
    width: '82%',
    aspectRatio: 4 / 3,
    padding: 4,
    borderWidth: 1,
    borderColor: Colors.champagne,
    marginBottom: Typography.spacing.md,
  },
  plateImage: {
    flex: 1,
  },
  recipeTitle: {
    fontFamily: Typography.serif,
    fontWeight: '500',
    fontSize: 26,
    lineHeight: 32,
    color: Colors.ink,
    textAlign: 'center',
  },
  ornament: {
    alignSelf: 'center',
    width: 40,
    height: 1.5,
    backgroundColor: Colors.champagne,
    marginVertical: Typography.spacing.sm,
  },
  meta: {
    color: Colors.muted,
    textAlign: 'center',
  },
  sectionHeading: {
    fontFamily: Typography.serif,
    fontWeight: '500',
    fontSize: 18,
    lineHeight: 24,
    color: Colors.accent,
    marginTop: Typography.spacing.lg,
    marginBottom: Typography.spacing.xs,
  },
  ingredient: {
    color: Colors.ink,
    lineHeight: 24,
  },
  more: {
    color: Colors.muted,
    marginTop: 2,
  },
  step: {
    flexDirection: 'row',
    gap: Typography.spacing.sm,
    marginBottom: Typography.spacing.sm,
  },
  stepNumber: {
    fontFamily: Typography.serif,
    fontWeight: '500',
    fontSize: 18,
    lineHeight: 24,
    color: Colors.champagne,
    minWidth: 16,
  },
  stepText: {
    flex: 1,
    color: Colors.ink,
    lineHeight: 24,
  },
  recipeSheet: {
    flex: 1,
  },
  recipeScroll: {
    // Room for the action circles above and the page number below.
    paddingTop: Typography.spacing.lg + 30,
    paddingBottom: 44,
  },
  pageActions: {
    position: 'absolute',
    top: 10,
    flexDirection: 'row',
    gap: 8,
  },
  // The outer corner, away from the spine.
  pageActionsLtr: {
    right: 12,
  },
  pageActionsRtl: {
    left: 12,
  },
  pageAction: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.champagne,
    backgroundColor: Colors.page,
  },
  pageActionCook: {
    backgroundColor: Colors.accentDeep,
    borderColor: Colors.accentDeep,
  },
  pageActionPressed: {
    opacity: 0.7,
    transform: [{ scale: 0.94 }],
  },
  playIcon: {
    marginLeft: 2, // the triangle looks centered nudged toward its point (it points right in both languages)
  },
  folioBand: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.page,
  },
  folio: {
    fontFamily: Typography.serif,
    fontSize: 14,
    lineHeight: 20,
    color: Colors.muted,
    textAlign: 'center',
  },
  endPage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: '12%',
  },
  endTitle: {
    fontFamily: Typography.serif,
    fontWeight: '500',
    fontSize: 24,
    lineHeight: 32,
    color: Colors.ink,
    textAlign: 'center',
  },
  endText: {
    color: Colors.muted,
    textAlign: 'center',
    marginTop: Typography.spacing.sm,
  },
  arrowDisabled: {
    opacity: 0.3,
  },
  arrow: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Typography.spacing.md,
    paddingBottom: Typography.spacing.sm,
  },
  footerText: {
    flex: 1,
    textAlign: 'center',
    color: 'rgba(246, 240, 226, 0.75)',
  },
}));
