import { Typography, themedStyles, wash, glass } from '@/theme';

export const styles = themedStyles((Colors) => ({
  tagList: {
    marginTop: Typography.spacing.md,
  },
  safeArea: {
    flex: 1,
    backgroundColor: Colors.paper,
    ...wash(Colors),
  },
  container: {
    paddingHorizontal: Typography.spacing.lg,
    paddingVertical: Typography.spacing.lg,
    // On a computer the page keeps a reading width, so buttons aren't stretched edge to edge.
    width: '100%',
    maxWidth: 760,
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
  favoriteButton: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
    paddingHorizontal: Typography.spacing.xs,
  },
  starIcon: {
    fontSize: 26,
    color: Colors.border,
  },
  starIconActive: {
    color: Colors.star,
  },
  editButton: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
  },
  editButtonText: {
    color: Colors.accent,
    fontWeight: '600',
  },
  deleteButton: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
  },
  deleteButtonText: {
    color: Colors.muted,
  },
  headerCard: {
    marginBottom: Typography.spacing.lg,
    padding: Typography.spacing.lg,
  },
  title: {
    color: Colors.ink,
    marginBottom: Typography.spacing.md,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    flexWrap: 'wrap',
  },
  badge: {
    backgroundColor: Colors.buttonSecondary,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: {
    color: Colors.ink,
    fontWeight: '600',
  },
  dateText: {
    color: Colors.muted,
    marginLeft: 'auto',
  },
  exportRow: {
    flexDirection: 'row',
    gap: Typography.spacing.sm,
    marginTop: -Typography.spacing.sm,
    marginBottom: Typography.spacing.xl,
  },
  exportButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Typography.spacing.xs,
    minHeight: 46,
    paddingHorizontal: Typography.spacing.sm,
    borderRadius: Typography.radius.md,
    ...glass(Colors),
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  exportPressed: {
    backgroundColor: Colors.accentSoft,
  },
  exportText: {
    color: Colors.accent,
    fontWeight: '600',
  },
  cookButtonWrapper: {
    marginBottom: Typography.spacing.xl,
  },
  cookButton: {
    minHeight: 56,
    borderRadius: 10,
  },
  cookButtonText: {
    fontSize: 18,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: Typography.spacing.sm,
  },
  sectionTitle: {
    color: Colors.ink,
  },
  sectionHint: {
    color: Colors.muted,
  },
  ingredientLine: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoButton: {
    width: Typography.minTap,
    height: Typography.minTap,
    borderRadius: Typography.minTap / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoPressed: {
    backgroundColor: Colors.accentSoft,
  },
  ingredientsCard: {
    padding: Typography.spacing.md,
    marginBottom: Typography.spacing.xl,
    gap: Typography.spacing.md,
  },
  ingredientRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.md,
    minHeight: 44,
  },
  // Round checks, as in Reminders and in cooking mode.
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: Colors.muted,
    alignItems: 'center',
    justifyContent: 'center',
    ...glass(Colors),
  },
  checkboxActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  ingredientText: {
    color: Colors.ink,
    flex: 1,
  },
  ingredientChecked: {
    color: Colors.muted,
    textDecorationLine: 'line-through',
  },
  instructionsCard: {
    padding: Typography.spacing.lg,
    marginBottom: Typography.spacing.xxl,
  },
  instructionsText: {
    color: Colors.ink,
    lineHeight: 28,
  },
}));
