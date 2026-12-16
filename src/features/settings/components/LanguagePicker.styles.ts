import { Typography, themedStyles } from '@/theme';

export const styles = themedStyles((Colors) => ({
  row: {
    flexDirection: 'row',
    gap: Typography.spacing.sm,
  },
  compact: {
    alignSelf: 'flex-end',
  },
  segmented: {
    flexDirection: 'row',
    padding: 2,
    borderRadius: 9,
    borderCurve: 'continuous',
    backgroundColor: Colors.surface,
  },
  segment: {
    flex: 1,
    minHeight: Typography.minTap,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
    borderCurve: 'continuous',
  },
  segmentSelected: {
    backgroundColor: Colors.thumb,
    boxShadow: '0px 3px 8px rgba(0, 0, 0, 0.12), 0px 3px 1px rgba(0, 0, 0, 0.04)',
  },
  segmentPressed: {
    opacity: 0.7,
  },
  segmentText: {
    color: Colors.ink,
    fontWeight: '600',
  },
  segmentTextSelected: {
    color: Colors.ink,
  },
}));
