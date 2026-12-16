import { Typography, themedStyles } from '@/theme';

export const styles = themedStyles((Colors) => ({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(23, 26, 38, 0.65)',
    justifyContent: 'center',
    padding: Typography.spacing.md,
  },
  screen: {
    flex: 1,
  },
  fieldHint: {
    color: Colors.noticeInk,
    backgroundColor: Colors.notice,
    borderRadius: 6,
    paddingHorizontal: Typography.spacing.sm,
    paddingVertical: 4,
    marginTop: -Typography.spacing.sm,
    marginBottom: Typography.spacing.md,
  },
  header: {
    alignItems: 'center',
    marginBottom: Typography.spacing.md,
  },
  title: {
    color: Colors.ink,
    textAlign: 'center',
  },
  field: {
    marginBottom: Typography.spacing.md,
  },
  label: {
    color: Colors.ink,
    fontWeight: '500',
    marginBottom: 4,
  },
  instructionsInput: {
    height: 130,
    textAlignVertical: 'top',
  },
  difficultyBlock: {
    marginBottom: Typography.spacing.md,
  },
  // An iOS segmented control.
  difficultyRow: {
    flexDirection: 'row',
    padding: 2,
    borderRadius: 9,
    borderCurve: 'continuous',
    backgroundColor: Colors.surface,
  },
  difficultyButton: {
    flex: 1,
    borderRadius: 7,
    borderCurve: 'continuous',
    paddingVertical: 8,
    alignItems: 'center',
  },
  difficultySelected: {
    backgroundColor: Colors.thumb,
    boxShadow: '0px 3px 8px rgba(0, 0, 0, 0.12), 0px 3px 1px rgba(0, 0, 0, 0.04)',
  },
  difficultyText: {
    color: Colors.ink,
    fontWeight: '500',
  },
  difficultyTextSelected: {
    color: Colors.ink,
    fontWeight: '600',
  },
  ingredientsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  addIngredientButton: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: Typography.spacing.xs,
  },
  addIngredientText: {
    color: Colors.accent,
    fontWeight: '700',
  },
  stepsHint: {
    color: Colors.muted,
    marginBottom: Typography.spacing.sm,
  },
  ingredientRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Typography.spacing.sm,
  },
  ingredientInput: {
    flex: 1,
    marginBottom: Typography.spacing.xs,
  },
  removeIngredientButton: {
    width: Typography.minTap,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeIngredientGlyph: {
    color: Colors.muted,
    fontSize: 22,
    lineHeight: 24,
  },
  fieldError: {
    color: Colors.error,
    marginBottom: Typography.spacing.sm,
  },
  mediaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Typography.spacing.sm,
    marginBottom: Typography.spacing.sm,
  },
  mediaTile: {
    width: 72,
    height: 72,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  mediaImage: {
    width: '100%',
    height: '100%',
  },
  videoTile: {
    flex: 1,
    backgroundColor: Colors.night,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoGlyph: {
    color: Colors.ivory,
    fontSize: 22,
  },
  removeMediaButton: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(23, 26, 38, 0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeMediaGlyph: {
    color: Colors.ivory,
    fontSize: 14,
    lineHeight: 16,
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
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Typography.spacing.md,
    marginTop: Typography.spacing.sm,
    paddingBottom: Typography.spacing.sm,
  },
  cancelButton: {
    minWidth: 100,
    borderColor: Colors.border,
  },
  submitButton: {
    minWidth: 150,
  },
}));
