import { themedStyles, wash } from '@/theme';

export const styles = themedStyles((Colors) => ({
  backdrop: {
    flex: 1,
    backgroundColor: Colors.paper,
    ...wash(Colors),
  },
}));
