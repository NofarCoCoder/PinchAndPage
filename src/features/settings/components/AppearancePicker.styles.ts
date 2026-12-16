import { themedStyles } from '@/theme';

export const styles = themedStyles((Colors) => ({
  row: {
    flexDirection: 'row',
    padding: 2,
    borderRadius: 9,
    borderCurve: 'continuous',
    backgroundColor: Colors.surface,
  },
  option: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minHeight: 52,
    borderRadius: 7,
    borderCurve: 'continuous',
  },
  optionSelected: {
    backgroundColor: Colors.thumb,
    boxShadow: '0px 3px 8px rgba(0, 0, 0, 0.12), 0px 3px 1px rgba(0, 0, 0, 0.04)',
  },
  pressed: {
    opacity: 0.8,
  },
  text: {
    color: Colors.ink,
    fontWeight: '600',
  },
  textSelected: {
    color: Colors.ink,
  },
}));
