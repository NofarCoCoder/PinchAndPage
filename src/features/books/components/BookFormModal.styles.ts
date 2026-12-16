import { StyleSheet } from 'react-native';
import { Typography, themedStyles, glass } from '@/theme';

export const styles = themedStyles((Colors) => ({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(23, 26, 38, 0.6)',
    justifyContent: 'center',
    padding: Typography.spacing.md,
  },
  header: {
    alignItems: 'center',
    marginBottom: Typography.spacing.lg,
  },
  title: {
    color: Colors.ink,
    textAlign: 'center',
  },
  field: {
    marginBottom: Typography.spacing.md,
  },
  preview: {
    alignItems: 'center',
    paddingVertical: Typography.spacing.md,
    marginBottom: Typography.spacing.md,
    borderRadius: Typography.radius.md,
    backgroundColor: Colors.surface,
  },
  previewCover: {
    width: 150,
  },
  sectionTitle: {
    color: Colors.ink,
    marginTop: Typography.spacing.sm,
    marginBottom: Typography.spacing.sm,
  },
  label: {
    color: Colors.ink,
    fontWeight: '600',
    marginTop: Typography.spacing.sm,
    marginBottom: Typography.spacing.sm,
  },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.md,
  },
  photoPicker: {
    flex: 1,
  },
  layoutRow: {
    flexDirection: 'row',
    gap: Typography.spacing.sm,
  },
  layoutOption: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: Typography.spacing.sm,
    borderRadius: Typography.radius.md,
    ...glass(Colors),
    borderWidth: 1,
    borderColor: Colors.border,
  },
  optionSelected: {
    borderColor: Colors.accent,
    borderWidth: 2,
    backgroundColor: Colors.accentSoft,
  },
  optionText: {
    color: Colors.muted,
    fontWeight: '600',
  },
  optionTextSelected: {
    color: Colors.accent,
  },
  layoutIcon: {
    width: 26,
    height: 34,
    borderWidth: 1.5,
    borderRadius: 3,
    overflow: 'hidden',
    alignItems: 'center',
  },
  layoutIconTop: {
    width: '100%',
    height: '55%',
    opacity: 0.35,
  },
  layoutIconWindow: {
    width: 14,
    height: 12,
    marginTop: 5,
    opacity: 0.35,
  },
  layoutIconTitle: {
    position: 'absolute',
    bottom: 0,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Typography.spacing.md,
    minHeight: Typography.minTap,
    marginTop: Typography.spacing.sm,
  },
  switchLabel: {
    flex: 1,
    color: Colors.ink,
  },
  swatches: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  swatchRing: {
    width: Typography.minTap,
    height: Typography.minTap,
    borderRadius: Typography.minTap / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  swatchRingSelected: {
    borderColor: Colors.accent,
  },
  swatch: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(23, 26, 38, 0.2)',
  },
  fontRow: {
    gap: Typography.spacing.sm,
    paddingBottom: Typography.spacing.md,
  },
  fontOption: {
    minWidth: 92,
    paddingHorizontal: Typography.spacing.sm,
    alignItems: 'center',
    gap: 2,
    paddingVertical: Typography.spacing.sm,
    borderRadius: Typography.radius.md,
    ...glass(Colors),
    borderWidth: 1,
    borderColor: Colors.border,
  },
  fontSample: {
    color: Colors.ink,
  },
  removeCoverButton: {
    minHeight: Typography.minTap,
    justifyContent: 'center',
  },
  removeCoverText: {
    color: Colors.error,
    fontWeight: '600',
  },
  errorBanner: {
    backgroundColor: Colors.errorSoft,
    borderWidth: 1,
    borderColor: Colors.errorBorder,
    borderRadius: 8,
    padding: Typography.spacing.sm,
    marginBottom: Typography.spacing.md,
  },
  errorBannerText: {
    color: Colors.error,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Typography.spacing.md,
    marginTop: Typography.spacing.sm,
  },
  cancelButton: {
    minWidth: 100,
    borderColor: Colors.border,
  },
  submitButton: {
    minWidth: 140,
  },
}));
