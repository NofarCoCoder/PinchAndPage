import { Typography, themedStyles } from '@/theme';

export const styles = themedStyles((Colors) => ({
  back: {
    minHeight: Typography.minTap,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexShrink: 1,
  },
  chevron: {
    marginStart: -6,
  },
  text: {
    color: Colors.accent,
  },
  pressed: {
    opacity: 0.5,
  },
}));
