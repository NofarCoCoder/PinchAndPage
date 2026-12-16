import { Typography, themedStyles, wash, glass } from '@/theme';

export const styles = themedStyles((Colors, Shadows) => ({
  safeArea: { flex: 1, backgroundColor: Colors.paper, ...wash(Colors) },
  container: {
    padding: Typography.spacing.lg,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.md,
    padding: Typography.spacing.md,
    marginBottom: Typography.spacing.md,
    borderRadius: Typography.radius.md,
    borderCurve: 'continuous',
    ...glass(Colors),
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    boxShadow: Shadows.soft,
  },
  // Settings-style icon tiles: a white glyph on a rounded blue square.
  iconRing: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceText: { flex: 1 },
  choiceTitle: { color: Colors.ink, marginBottom: 2 },
  choiceDescription: { color: Colors.muted },
}));
