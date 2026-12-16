import { themedStyles, wash } from '@/theme';

export const styles = themedStyles((Colors) => ({
  container: {
    flex: 1,
    backgroundColor: Colors.paper,
    ...wash(Colors),
  },
  content: {
    flex: 1,
    padding: 16,
  },
}));
