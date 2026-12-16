import { Typography, themedStyles, glass } from '@/theme';

export const styles = themedStyles((Colors) => ({
  sheet: {
    flex: 1,
    backgroundColor: Colors.paper,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Typography.spacing.sm,
    paddingHorizontal: Typography.spacing.md,
    paddingVertical: Typography.spacing.sm,
  },
  title: {
    color: Colors.ink,
    flexShrink: 1,
  },
  tabs: {
    flexDirection: 'row',
    marginHorizontal: Typography.spacing.md,
    padding: 3,
    borderRadius: 10,
    backgroundColor: Colors.buttonSecondary,
  },
  tab: {
    flex: 1,
    minHeight: Typography.minTap,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  tabSelected: {
    backgroundColor: Colors.ink,
  },
  tabText: {
    color: Colors.ink,
    fontWeight: '600',
  },
  tabTextSelected: {
    color: Colors.onAccent,
  },
  content: {
    padding: Typography.spacing.md,
    gap: Typography.spacing.md,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  hint: {
    color: Colors.muted,
  },
  error: {
    color: Colors.error,
  },
  card: {
    borderRadius: 16,
    ...glass(Colors),
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Typography.spacing.md,
    gap: Typography.spacing.sm,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
  },
  cardCompact: {
    paddingVertical: Typography.spacing.sm,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepNumber: {
    fontFamily: Typography.heading,
    fontWeight: '700',
    fontSize: 28,
    lineHeight: 32,
    color: Colors.accent,
  },
  tools: {
    flexDirection: 'row',
    gap: Typography.spacing.xs,
  },
  tool: {
    minWidth: Typography.minTap,
    minHeight: Typography.minTap,
    borderRadius: Typography.minTap / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.buttonSecondary,
  },
  toolWide: {
    paddingHorizontal: Typography.spacing.md,
  },
  toolDisabled: {
    opacity: 0.35,
  },
  toolText: {
    color: Colors.ink,
    fontWeight: '700',
  },
  toolDanger: {
    color: Colors.error,
  },
  input: {
    minHeight: 72,
    fontFamily: Typography.body,
    fontSize: Typography.sizes.bodyLarge,
    lineHeight: 26,
    color: Colors.ink,
    textAlignVertical: 'top',
    padding: 0,
  },
  inputCompact: {
    flex: 1,
    minHeight: 0,
  },
  addButton: {
    minHeight: 52,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: {
    color: Colors.accent,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.7,
  },
}));
