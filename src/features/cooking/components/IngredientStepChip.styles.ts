import { Typography, themedStyles, glass } from '@/theme';

export const styles = themedStyles((Colors) => ({
  chip: {
    minWidth: 58,
    minHeight: 36,
    paddingHorizontal: 8,
    borderRadius: Typography.radius.pill,
    ...glass(Colors, true),
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipChosen: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  chipOpen: {
    borderColor: Colors.accent,
    borderWidth: 2,
  },
  chipText: {
    color: Colors.accent,
    fontWeight: '700',
  },
  chipTextChosen: {
    color: Colors.onAccent,
  },
  choices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: Typography.spacing.sm,
    padding: Typography.spacing.sm,
    borderRadius: Typography.radius.md,
    backgroundColor: Colors.accentSoft,
  },
  option: {
    minHeight: 36,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRadius: Typography.radius.pill,
    ...glass(Colors, true),
    borderWidth: 1,
    borderColor: Colors.border,
  },
  optionSelected: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  optionText: {
    color: Colors.ink,
    fontWeight: '600',
  },
  optionTextSelected: {
    color: Colors.onAccent,
  },
}));
