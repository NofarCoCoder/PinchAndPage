import { StyleSheet } from 'react-native';
import { Typography, themedStyles, wash } from '@/theme';

export const styles = themedStyles((Colors) => ({
  bar: {
    flexDirection: 'row',
    paddingHorizontal: Typography.spacing.md,
    paddingBottom: Typography.spacing.xs,
    backgroundColor: 'transparent',
  },
  menuButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuButtonText: {
    color: Colors.onAccent,
    fontFamily: Typography.heading,
    fontWeight: '500',
  },
  overlay: {
    flex: 1,
    flexDirection: 'row',
  },
  panel: {
    height: '100%',
    backgroundColor: Colors.paper,
    ...wash(Colors),
    zIndex: 2,
    overflow: 'hidden',
    boxShadow: '0px 0px 32px rgba(23, 26, 38, 0.22)',
  },
  scroll: {
    flexGrow: 1,
  },
  accountTop: {
    backgroundColor: Colors.accentDeep,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: Typography.spacing.sm,
  },
  grip: {
    flex: 1,
  },
  closeOnBlue: {
    width: Typography.minTap,
    height: Typography.minTap,
    borderRadius: Typography.minTap / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)', // white at 12%
  },
  pressed: {
    opacity: 0.7,
  },
  pressedFill: {
    backgroundColor: Colors.accentSoft,
  },
  settingsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Typography.spacing.sm,
    paddingBottom: Typography.spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
    marginBottom: Typography.spacing.md,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    minHeight: Typography.minTap,
    paddingHorizontal: Typography.spacing.sm,
    borderRadius: Typography.minTap / 2,
  },
  headerTitle: {
    color: Colors.ink,
  },
  iconButton: {
    width: Typography.minTap,
    height: Typography.minTap,
    borderRadius: Typography.minTap / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelContent: {
    paddingHorizontal: Typography.spacing.md,
    paddingTop: Typography.spacing.lg,
    paddingBottom: Typography.spacing.xl,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(23, 26, 38, 0.45)', // Colors.ink at 45%: dims the screen behind the menu
  },
}));
