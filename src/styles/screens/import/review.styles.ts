import { Typography, themedStyles, wash } from '@/theme';

export const styles = themedStyles((Colors) => ({
  safeArea: { flex: 1, backgroundColor: Colors.paper, ...wash(Colors) },
  sourceNote: {
    backgroundColor: Colors.surface,
    borderRadius: 8,
    padding: Typography.spacing.md,
    marginBottom: Typography.spacing.md,
  },
  sourceText: { color: Colors.ink },
  sourceHost: { color: Colors.muted, marginTop: 4 },
}));
