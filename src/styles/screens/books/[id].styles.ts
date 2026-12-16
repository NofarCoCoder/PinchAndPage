import { Typography, themedStyles, wash } from '@/theme';

export const styles = themedStyles((Colors) => ({
  recipeTagList: {
    marginTop: Typography.spacing.sm,
  },
  safeArea: {
    flex: 1,
    backgroundColor: Colors.paper,
    ...wash(Colors),
  },
  container: {
    paddingHorizontal: Typography.spacing.lg,
    paddingVertical: Typography.spacing.lg,
    // On a computer the page keeps a comfortable width instead of stretching across the screen.
    width: '100%',
    maxWidth: 900,
    alignSelf: 'center',
  },
  centerContainer: {
    flex: 1,
    backgroundColor: Colors.paper,
    ...wash(Colors),
    justifyContent: 'center',
    alignItems: 'center',
    padding: Typography.spacing.lg,
  },
  loadingText: {
    color: Colors.muted,
    marginTop: Typography.spacing.sm,
  },
  errorTitle: {
    color: Colors.ink,
    marginBottom: Typography.spacing.xs,
  },
  errorSubtitle: {
    color: Colors.muted,
    textAlign: 'center',
    marginBottom: Typography.spacing.lg,
  },
  navBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Typography.spacing.md,
  },
  backButton: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
    paddingRight: Typography.spacing.sm,
  },
  backButtonText: {
    color: Colors.accent,
    fontWeight: '700',
  },
  navActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.md,
  },
  editVolumeButton: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
    paddingHorizontal: Typography.spacing.xs,
  },
  editVolumeText: {
    color: Colors.accent,
    fontWeight: '600',
  },
  deleteVolumeButton: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
  },
  deleteVolumeText: {
    color: Colors.muted,
  },
  volumeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Typography.spacing.lg,
    marginBottom: Typography.spacing.xl,
  },
  viewRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  // An iOS segmented control.
  segments: {
    flex: 1,
    flexDirection: 'row',
    padding: 2,
    borderRadius: 9,
    borderCurve: 'continuous',
    backgroundColor: Colors.surface,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 32,
    borderRadius: 7,
    borderCurve: 'continuous',
  },
  segmentSelected: {
    backgroundColor: Colors.thumb,
    boxShadow: '0px 3px 8px rgba(0, 0, 0, 0.12), 0px 3px 1px rgba(0, 0, 0, 0.04)',
  },
  segmentText: {
    color: Colors.ink,
    fontWeight: '500',
  },
  segmentTextSelected: {
    color: Colors.ink,
  },
  readRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    minHeight: 50,
    paddingHorizontal: Typography.spacing.md,
    borderRadius: Typography.radius.md,
    backgroundColor: Colors.accentDeep,
  },
  readText: {
    flex: 1,
    color: Colors.onDeep,
    fontWeight: '600',
  },
  volumeCoverWrap: {
    width: 112,
  },
  volumeTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Typography.spacing.xs,
  },
  heartButton: {
    width: Typography.minTap,
    height: Typography.minTap,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
  },
  volumeDetails: {
    flex: 1,
  },
  volumeTitle: {
    color: Colors.ink,
    marginVertical: Typography.spacing.xs,
  },
  volumeDescription: {
    color: Colors.muted,
    marginBottom: Typography.spacing.sm,
  },
  volumeMeta: {
    color: Colors.muted,
  },
  recipesSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Typography.spacing.md,
  },
  recipesSectionTitle: {
    color: Colors.ink,
  },
  recipesSectionSubtitle: {
    color: Colors.muted,
  },
  addRecipeButton: {
    minHeight: Typography.minTap,
    paddingHorizontal: Typography.spacing.md,
  },
  recipesLoading: {
    alignItems: 'center',
    paddingVertical: Typography.spacing.xl,
  },
  recipesList: {
    gap: Typography.spacing.md,
    marginBottom: Typography.spacing.xl,
  },
  recipeCardPressable: {
    borderRadius: 12,
  },
  recipeCard: {
    padding: Typography.spacing.md,
    minHeight: 80,
  },
  recipeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Typography.spacing.xs,
  },
  recipeTitle: {
    flex: 1,
    color: Colors.ink,
    marginRight: Typography.spacing.sm,
  },
  starButton: {
    padding: Typography.spacing.xs,
    minWidth: 32,
    alignItems: 'center',
  },
  starText: {
    fontSize: 22,
    color: Colors.border,
  },
  starActive: {
    color: Colors.star,
  },
  recipeTagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    marginTop: Typography.spacing.xs,
  },
  // "Check me": read from a photo in bulk and not checked yet.
  reviewBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.noticeBorder,
    backgroundColor: Colors.notice,
  },
  reviewBadgeText: {
    color: Colors.noticeInk,
    fontWeight: '700',
  },
  tagBadge: {
    backgroundColor: Colors.buttonSecondary,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  tagText: {
    color: Colors.ink,
    fontWeight: '600',
  },
  recipeIngredientsCount: {
    color: Colors.muted,
    marginLeft: 'auto',
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: Typography.spacing.xl,
    paddingHorizontal: Typography.spacing.lg,
  },
  emptyTitle: {
    color: Colors.ink,
    marginBottom: Typography.spacing.xs,
  },
  emptySubtitle: {
    color: Colors.muted,
    textAlign: 'center',
    marginBottom: Typography.spacing.lg,
  },
}));
