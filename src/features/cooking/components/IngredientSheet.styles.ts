import { DIALOG_MAX_WIDTH } from '@/components/ui/DialogCard.styles';
import { Typography, themedStyles, glass } from '@/theme';

export const styles = themedStyles((Colors, Shadows) => ({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(23, 26, 38, 0.4)',
  },
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    maxHeight: '80%',
    backgroundColor: Colors.paper,
    borderTopLeftRadius: Typography.radius.lg,
    borderTopRightRadius: Typography.radius.lg,
    paddingBottom: Typography.spacing.xl,
    boxShadow: Shadows.book,
    width: '100%',
    maxWidth: DIALOG_MAX_WIDTH,
    // Pinned to both sides, so "auto" margins keep it centred on a wide screen.
    marginHorizontal: 'auto',
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    marginTop: Typography.spacing.sm,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    paddingHorizontal: Typography.spacing.lg,
    paddingTop: Typography.spacing.md,
    paddingBottom: Typography.spacing.sm,
  },
  title: {
    flex: 1,
    color: Colors.ink,
  },
  close: {
    width: Typography.minTap,
    height: Typography.minTap,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Typography.minTap / 2,
    backgroundColor: Colors.surface,
  },
  body: {
    paddingHorizontal: Typography.spacing.lg,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.xs,
    marginBottom: Typography.spacing.sm,
  },
  sectionGap: {
    marginTop: Typography.spacing.lg,
  },
  sectionTitle: {
    color: Colors.accent,
    fontWeight: '700',
  },
  conversions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Typography.spacing.sm,
  },
  conversion: {
    minWidth: 84,
    paddingVertical: Typography.spacing.sm,
    paddingHorizontal: Typography.spacing.md,
    borderRadius: Typography.radius.md,
    ...glass(Colors),
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  conversionAmount: {
    fontFamily: Typography.heading,
    fontWeight: '500',
    fontSize: 26,
    lineHeight: 32,
    color: Colors.ink,
  },
  conversionUnit: {
    color: Colors.muted,
  },
  note: {
    color: Colors.muted,
    marginTop: Typography.spacing.sm,
  },
  empty: {
    color: Colors.muted,
  },
  swap: {
    ...glass(Colors),
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Typography.radius.md,
    padding: Typography.spacing.md,
    marginBottom: Typography.spacing.sm,
  },
  swapText: {
    color: Colors.ink,
  },
  swapNote: {
    color: Colors.muted,
    marginTop: 2,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: Typography.spacing.sm,
  },
  tag: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Typography.radius.pill,
    backgroundColor: Colors.accentSoft,
  },
  tagText: {
    color: Colors.accent,
    fontWeight: '600',
  },
  tagVegan: {
    backgroundColor: Colors.successSoft,
  },
  tagVeganText: {
    color: Colors.success,
  },
}));
