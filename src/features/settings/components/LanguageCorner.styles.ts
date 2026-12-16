import { themedStyles } from '@/theme';

export const styles = themedStyles(() => ({
  corner: {
    position: 'absolute',
    zIndex: 2,
  },
  ltr: {
    direction: 'ltr',
    alignItems: 'flex-end',
  },
}));
