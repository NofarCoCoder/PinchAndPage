import { themedStyles } from '@/theme';

export const styles = themedStyles((Colors) => ({
  count: {
    color: Colors.muted,
    alignSelf: 'flex-end', // the end of the line: right in English, left in Hebrew
    marginTop: 2,
  },
  over: {
    color: Colors.error,
    fontWeight: '700',
  },
}));
