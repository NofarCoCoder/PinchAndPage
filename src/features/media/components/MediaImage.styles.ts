import { themedStyles } from '@/theme';

export const styles = themedStyles((Colors) => ({
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
  },
  placeholderText: {
    color: Colors.muted,
  },
}));
