import { Typography, themedStyles } from '@/theme';

export const styles = themedStyles((Colors) => ({
  safeArea: { flex: 1 },
  container: {
    paddingHorizontal: Typography.spacing.lg,
    paddingVertical: Typography.spacing.xl,
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
  },
  header: { alignItems: 'center', marginBottom: Typography.spacing.xl },
  title: { color: Colors.ink, marginBottom: Typography.spacing.xs },
  subtitle: { color: Colors.muted, textAlign: 'center' },
  filters: { marginBottom: Typography.spacing.md },
  filterLabel: { color: Colors.ink, fontWeight: '500', marginBottom: Typography.spacing.xs },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Typography.spacing.xs, alignItems: 'center' },
  muted: { color: Colors.muted },
  loading: { flexDirection: 'row', alignItems: 'center', gap: Typography.spacing.sm, paddingVertical: Typography.spacing.md },
  count: { color: Colors.muted, marginBottom: Typography.spacing.sm },
  list: { gap: Typography.spacing.md },
  pressed: { opacity: 0.85 },
  card: { padding: Typography.spacing.md },
  cardTitle: { color: Colors.ink, marginBottom: 4 },
  bookLabel: { color: Colors.accent, fontWeight: '600' },
  match: { color: Colors.muted, marginTop: 4 },
  tags: { marginTop: Typography.spacing.sm },
}));
