import { Typography, themedStyles, glass } from '../../theme';

// An inset-grouped cell: white on the grouped background, no outline.
export const styles = themedStyles((Colors, Shadows) => ({
  container: {
    ...glass(Colors),
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    padding: Typography.spacing.md,
    borderRadius: Typography.radius.md,
    borderCurve: 'continuous',
    boxShadow: Shadows.soft,
    // Ensure a proper min-height for card content
    minHeight: 100,
  },
  descriptionContainer: {
    marginBottom: Typography.spacing.md,
  },
}));
