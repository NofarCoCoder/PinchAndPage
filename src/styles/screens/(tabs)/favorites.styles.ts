import { Typography, themedStyles } from '@/theme';

export const styles = themedStyles((Colors) => ({
  tags: {
    marginTop: Typography.spacing.sm,
  },
  safeArea: {
    flex: 1,
    // The tabs' shared wash shows through.
  },
  container: {
    paddingHorizontal: Typography.spacing.lg,
    paddingVertical: Typography.spacing.xl,
  },
  header: {
    alignItems: 'center',
    marginBottom: Typography.spacing.xl,
  },
  title: {
    color: Colors.ink,
    marginBottom: Typography.spacing.xs,
  },
  subtitle: {
    color: Colors.muted,
    textAlign: 'center',
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: Typography.spacing.xl,
    gap: Typography.spacing.sm,
  },
  loadingText: {
    color: Colors.muted,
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
  list: {
    gap: Typography.spacing.md,
  },
  cardPressable: {
    borderRadius: 12,
  },
  card: {
    padding: Typography.spacing.md,
    minHeight: 80,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Typography.spacing.sm,
  },
  cardTitle: {
    color: Colors.ink,
    flex: 1,
  },
  star: {
    color: Colors.star,
    fontSize: 22,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    marginTop: Typography.spacing.xs,
  },
  bookLabel: {
    color: Colors.muted,
    flexShrink: 1,
  },
  badge: {
    backgroundColor: Colors.buttonSecondary,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeText: {
    color: Colors.ink,
    fontWeight: '600',
  },
}));
