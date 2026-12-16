import { Typography, themedStyles } from '@/theme';

/** The colour wheel's size; the dots are placed around its middle. */
export const WHEEL = 280;

export const styles = themedStyles((Colors) => ({
  wheelWrap: {
    alignItems: 'center',
    gap: Typography.spacing.sm,
  },
  wheel: {
    width: WHEEL,
    height: WHEEL,
    direction: 'ltr',
  },
  dot: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    boxShadow: '0px 1px 3px rgba(0, 0, 0, 0.18)',
  },
  dotSelected: {
    borderWidth: 3,
    borderColor: Colors.ink,
    transform: [{ scale: 1.25 }],
    zIndex: 1,
  },
  dotPressed: {
    transform: [{ scale: 0.9 }],
  },
  wheelCenter: {
    position: 'absolute',
    left: WHEEL / 2 - 26,
    top: WHEEL / 2 - 26,
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'rgba(255, 255, 255, 0.9)',
    boxShadow: '0px 4px 14px rgba(0, 0, 0, 0.2)',
  },
  wheelHint: {
    color: Colors.muted,
    textAlign: 'center',
  },
  sizeRow: {
    flexDirection: 'row',
    padding: 2,
    borderRadius: 9,
    borderCurve: 'continuous',
    backgroundColor: Colors.surface,
  },
  sizeOption: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
    borderCurve: 'continuous',
  },
  sizeSelected: {
    backgroundColor: Colors.thumb,
    boxShadow: '0px 3px 8px rgba(0, 0, 0, 0.12), 0px 3px 1px rgba(0, 0, 0, 0.04)',
  },
  sizeGlyph: {
    color: Colors.ink,
    fontWeight: '600',
  },
  themeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Typography.spacing.sm,
  },
  themeTile: {
    width: '31%',
    flexGrow: 1,
    alignItems: 'center',
    gap: 6,
  },
  preview: {
    width: '100%',
    aspectRatio: 0.9,
    borderRadius: 14,
    borderCurve: 'continuous',
    padding: 8,
    gap: 6,
    justifyContent: 'flex-end',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  previewCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 6,
    padding: 6,
    gap: 4,
  },
  previewLine: {
    height: 4,
    borderRadius: 2,
  },
  previewButton: {
    height: 12,
    borderRadius: 4,
  },
  check: {
    position: 'absolute',
    top: 6,
    end: 6,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeName: {
    color: Colors.muted,
  },
  themeNameSelected: {
    color: Colors.ink,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.7,
  },
  fontList: {
    borderRadius: 12,
    borderCurve: 'continuous',
    backgroundColor: Colors.raised,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  fontRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Typography.spacing.sm,
    minHeight: 60,
    paddingHorizontal: Typography.spacing.md,
    paddingVertical: Typography.spacing.sm,
  },
  fontDivider: {
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  rowPressed: {
    backgroundColor: Colors.fill,
  },
  fontText: {
    flex: 1,
    gap: 2,
  },
  fontName: {
    color: Colors.ink,
    fontSize: 18,
    lineHeight: 24,
  },
  fontSample: {
    color: Colors.muted,
    fontSize: 14,
    lineHeight: 19,
  },
}));
