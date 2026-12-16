import { Typography, themedStyles, wash, glass } from "@/theme";

export const styles = themedStyles((Colors) => ({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.paper,
    ...wash(Colors),
    paddingHorizontal: Typography.spacing.md,
  },
  centerContainer: {
    flex: 1,
    backgroundColor: Colors.paper,
    ...wash(Colors),
    justifyContent: "center",
    alignItems: "center",
    padding: Typography.spacing.lg,
  },
  mutedText: {
    color: Colors.muted,
    marginTop: Typography.spacing.sm,
  },
  errorTitle: {
    color: Colors.ink,
    marginBottom: Typography.spacing.xs,
    textAlign: "center",
  },
  errorSubtitle: {
    color: Colors.muted,
    textAlign: "center",
    marginBottom: Typography.spacing.lg,
  },
  pressed: {
    opacity: 0.75,
  },

  // Top bar
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: Typography.spacing.sm,
    paddingVertical: Typography.spacing.xs,
  },
  iconButton: {
    width: Typography.minTap,
    height: Typography.minTap,
    borderRadius: Typography.minTap / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  iconButtonOn: {
    backgroundColor: Colors.accent,
  },
  recipeTitle: {
    flex: 1,
    color: Colors.ink,
    textAlign: "center",
  },

  // Progress
  segments: {
    flexDirection: "row",
    gap: 4,
    marginTop: Typography.spacing.xs,
    marginBottom: Typography.spacing.md,
  },
  segment: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.border,
  },
  segmentDone: {
    backgroundColor: Colors.accent,
  },
  segmentCurrent: {
    backgroundColor: Colors.ink,
  },

  content: {
    paddingBottom: Typography.spacing.lg,
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
  },

  // Step
  stepHead: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: Typography.spacing.sm,
  },
  stepNumber: {
    fontFamily: Typography.heading,
    fontWeight: "500",
    fontSize: 72,
    lineHeight: 80,
    color: Colors.accent,
  },
  stepOf: {
    color: Colors.muted,
  },
  stepText: {
    fontFamily: Typography.body,
    fontSize: 26,
    lineHeight: 38,
    color: Colors.ink,
    marginTop: Typography.spacing.xs,
    marginBottom: Typography.spacing.lg,
  },

  // Timer buttons
  timerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Typography.spacing.sm,
    marginBottom: Typography.spacing.lg,
  },
  timerChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 48,
    paddingHorizontal: Typography.spacing.md,
    borderRadius: 24,
    backgroundColor: Colors.accent,
    justifyContent: "center",
  },
  timerChipText: {
    color: Colors.onAccent,
    fontWeight: "700",
  },

  flex: {
    flex: 1,
  },

  // Ingredients page
  introTitle: {
    color: Colors.ink,
  },
  introSubtitle: {
    color: Colors.muted,
    marginTop: Typography.spacing.xs,
  },
  readyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Typography.spacing.sm,
    marginTop: Typography.spacing.md,
    marginBottom: Typography.spacing.sm,
  },
  readyTrack: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    overflow: "hidden",
  },
  readyFill: {
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.accent,
  },
  readyText: {
    color: Colors.muted,
  },
  introList: {
    ...glass(Colors),
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: Typography.radius.md,
    paddingVertical: Typography.spacing.xs,
    paddingHorizontal: Typography.spacing.md,
  },
  hintRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: Typography.spacing.sm,
  },
  hintText: {
    color: Colors.muted,
    flex: 1,
  },

  // Finished page
  finishContent: {
    flexGrow: 1,
    justifyContent: "center",
  },
  finishInner: {
    alignItems: "center",
    paddingVertical: Typography.spacing.lg,
  },
  finishBadge: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: Colors.accent,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Typography.spacing.lg,
  },
  finishTitle: {
    color: Colors.ink,
    textAlign: "center",
  },
  finishText: {
    color: Colors.muted,
    textAlign: "center",
    marginTop: Typography.spacing.sm,
    marginBottom: Typography.spacing.lg,
    maxWidth: 420,
  },
  finishButton: {
    alignSelf: "stretch",
    maxWidth: 420,
    width: "100%",
    marginTop: Typography.spacing.sm,
    alignItems: "center",
  },
  reminderText: {
    color: Colors.muted,
    textAlign: "center",
    marginTop: Typography.spacing.xs,
    marginBottom: Typography.spacing.md,
  },
  failedText: {
    color: Colors.error,
    textAlign: "center",
    marginTop: Typography.spacing.xs,
  },
  savedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Typography.spacing.xs,
    marginBottom: Typography.spacing.md,
  },
  savedText: {
    color: Colors.success,
    fontWeight: "600",
  },

  // Voice
  speakButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.accentSoft,
  },
  speakButtonOn: {
    backgroundColor: Colors.accent,
  },

  // Ingredients
  stepIngredients: {
    backgroundColor: Colors.buttonSecondary,
    borderRadius: 16,
    paddingVertical: Typography.spacing.sm,
    paddingHorizontal: Typography.spacing.md,
    marginBottom: Typography.spacing.md,
  },
  sectionLabel: {
    color: Colors.accent,
    fontWeight: "700",
    marginTop: Typography.spacing.xs,
    marginBottom: Typography.spacing.xs,
  },
  ingredientRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Typography.spacing.xs,
    minHeight: 48,
  },
  ingredientMain: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: Typography.spacing.md,
    minHeight: 48,
  },
  infoButton: {
    width: Typography.minTap,
    height: Typography.minTap,
    borderRadius: Typography.minTap / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  infoPressed: {
    backgroundColor: Colors.accentSoft,
  },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: Colors.muted,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.paper,
  },
  checkboxActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  checkmark: {
    color: Colors.onAccent,
    fontSize: 14,
    fontWeight: "700",
  },
  ingredientText: {
    color: Colors.ink,
    flex: 1,
  },
  ingredientChecked: {
    color: Colors.muted,
    textDecorationLine: "line-through",
  },
  allRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Typography.spacing.sm,
  },
  editLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: Typography.minTap,
    justifyContent: "center",
    paddingHorizontal: Typography.spacing.sm,
    borderRadius: 8,
  },
  editLinkText: {
    color: Colors.accent,
    fontWeight: "700",
  },
  allToggle: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: Typography.minTap,
    paddingHorizontal: Typography.spacing.xs,
  },
  allToggleText: {
    color: Colors.ink,
    fontWeight: "600",
  },
  allList: {
    paddingHorizontal: Typography.spacing.md,
  },

  // Footer
  footer: {
    flexDirection: "row",
    gap: Typography.spacing.md,
    // Previous / Next stay a comfortable size on a computer instead of spanning the screen.
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
    paddingTop: Typography.spacing.sm,
    paddingBottom: Typography.spacing.md,
  },
  footerButton: {
    flex: 1,
    minHeight: 56,
  },
  footerNextButton: {
    flex: 2,
    minHeight: 56,
  },
}));
