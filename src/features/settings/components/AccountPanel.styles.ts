import { StyleSheet } from 'react-native';
import { Typography, themedStyles, glass } from '@/theme';

export const styles = themedStyles((Colors) => ({
  // Header: a sapphire band with a champagne-ringed monogram.
  header: {
    backgroundColor: Colors.accentDeep,
    alignItems: 'center',
    paddingTop: Typography.spacing.md,
    paddingBottom: Typography.spacing.lg,
    paddingHorizontal: Typography.spacing.lg,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: Colors.onDeep,
    fontFamily: Typography.heading,
    fontWeight: '500',
    fontSize: 32,
    lineHeight: 40,
  },
  headerName: {
    color: Colors.onDeep,
    textAlign: 'center',
    marginTop: Typography.spacing.sm,
  },
  headerEmail: {
    color: 'rgba(255, 255, 255, 0.7)', // white at 70%
    marginTop: 2,
  },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.lg,
    marginTop: Typography.spacing.md,
  },
  stat: {
    alignItems: 'center',
    minWidth: 64,
  },
  statNumber: {
    color: Colors.onDeep,
    fontFamily: Typography.heading,
    fontWeight: '500',
    fontSize: 24,
    lineHeight: 30,
  },
  statLabel: {
    color: 'rgba(255, 255, 255, 0.7)',
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
  },

  // Sections
  sectionTitle: {
    color: Colors.muted,
    fontWeight: '600',
    marginBottom: Typography.spacing.sm,
    marginStart: Typography.spacing.xs,
  },
  sectionGap: {
    marginTop: Typography.spacing.lg,
  },
  group: {
    ...glass(Colors),
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: 12,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    minHeight: 54,
    paddingHorizontal: Typography.spacing.md,
  },
  rowIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: Colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowPressed: {
    backgroundColor: Colors.buttonSecondary,
  },
  rowLabel: {
    color: Colors.ink,
    flex: 1,
  },
  rowValue: {
    color: Colors.muted,
    flexShrink: 1,
    maxWidth: '55%',
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.border,
    marginStart: 56,
  },
  editRow: {
    padding: Typography.spacing.md,
  },
  editActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: Typography.spacing.sm,
  },
  signOutText: {
    color: Colors.accent,
    fontWeight: '600',
  },

  // Delete account: a quiet link that opens an explicit second step.
  deleteLink: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: Typography.minTap,
    justifyContent: 'center',
    paddingHorizontal: Typography.spacing.md,
    marginTop: Typography.spacing.md,
    borderRadius: 8,
  },
  deleteLinkText: {
    color: Colors.error,
    fontWeight: '600',
  },
  dangerBox: {
    marginTop: Typography.spacing.md,
    padding: Typography.spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.error,
    ...glass(Colors),
    gap: Typography.spacing.sm,
  },
  dangerText: {
    color: Colors.ink,
  },
  errorText: {
    color: Colors.error,
  },
  dangerButton: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
    paddingHorizontal: Typography.spacing.md,
    borderRadius: 8,
    backgroundColor: Colors.error,
  },
  rowPressedDanger: {
    opacity: 0.8,
  },
  dangerButtonText: {
    color: Colors.onDeep,
    fontWeight: '600',
  },
}));
