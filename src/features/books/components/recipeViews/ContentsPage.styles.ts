import { StyleSheet } from 'react-native';
import { Typography, themedStyles } from '@/theme';

export const styles = themedStyles((Colors) => ({
  sheet: {
    backgroundColor: Colors.page,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: Colors.pageEdge,
    paddingHorizontal: Typography.spacing.lg,
    paddingVertical: Typography.spacing.xl,
    // A second sheet peeking out underneath, like a page on a stack of pages.
    boxShadow: `3px 3px 0px ${Colors.page}, 3px 3px 0px 1px ${Colors.pageEdge}, 0px 6px 18px rgba(23, 26, 38, 0.08)`,
  },
  heading: {
    fontFamily: Typography.serif,
    fontWeight: '500',
    fontSize: 26,
    lineHeight: 34,
    color: Colors.ink,
    textAlign: 'center',
  },
  doubleRule: {
    alignSelf: 'center',
    width: 72,
    gap: 3,
    marginTop: Typography.spacing.sm,
    marginBottom: Typography.spacing.lg,
  },
  rule: {
    height: 1.5,
    backgroundColor: Colors.champagne,
  },
  ruleThin: {
    height: StyleSheet.hairlineWidth,
  },
  entry: {
    paddingVertical: 10,
    borderRadius: 4,
  },
  entryPressed: {
    backgroundColor: Colors.pageEdge,
  },
  entryLine: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  entryTitle: {
    fontFamily: Typography.serif,
    fontWeight: '500',
    fontSize: 18,
    lineHeight: 24,
    color: Colors.ink,
    flexShrink: 1,
    maxWidth: '82%',
  },
  leader: {
    flex: 1,
    minWidth: 16,
    color: Colors.muted,
    fontSize: 14,
    lineHeight: 22,
    overflow: 'hidden',
  },
  pageNumber: {
    fontFamily: Typography.serif,
    fontWeight: '500',
    fontSize: 17,
    lineHeight: 24,
    color: Colors.ink,
    minWidth: 22,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  entryMeta: {
    color: Colors.muted,
    marginTop: 1,
  },
}));
