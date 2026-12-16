import { themedStyles } from '@/theme';

export const styles = themedStyles((Colors) => ({
  button: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.fill,
  },
  onPhoto: {
    backgroundColor: Colors.glassStrong,
  },
  pressed: {
    opacity: 0.6,
  },
}));
