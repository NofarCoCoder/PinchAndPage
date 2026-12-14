import { Colors, Palettes, Shadows, getActiveScheme, setActiveScheme, themedStyles } from '..';
import { resolveScheme } from '../appearance';
import { scaleTextStyle, textScaleFor } from '../scale';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
}));

afterEach(() => setActiveScheme('light'));

describe('light and dark', () => {
  it('has the same color names in both palettes', () => {
    expect(Object.keys(Palettes.dark).sort()).toEqual(Object.keys(Palettes.light).sort());
  });

  it('answers with the active scheme, for colors, shadows and styles', () => {
    const styles = themedStyles((colors, shadows) => ({ page: { backgroundColor: colors.paper, boxShadow: shadows.soft } }));
    expect(getActiveScheme()).toBe('light');
    expect(Colors.paper).toBe(Palettes.light.paper);
    expect(styles.page.backgroundColor).toBe(Palettes.light.paper);
    setActiveScheme('dark');
    expect(Colors.paper).toBe(Palettes.dark.paper);
    expect(Shadows.soft).toContain('rgba(0, 0, 0');
    expect(styles.page.backgroundColor).toBe(Palettes.dark.paper);
  });

  it('keeps surfaces meant to stay dark, dark', () => {
    expect(Palettes.light.night).toBe('#1C1C1E');
    expect(Palettes.dark.night).toBe('#0B0B0C');
  });

  it('follows the phone unless the person chose', () => {
    expect(resolveScheme('system', 'dark')).toBe('dark');
    expect(resolveScheme('system', null)).toBe('light');
    expect(resolveScheme('light', 'dark')).toBe('light');
    expect(resolveScheme('dark', 'light')).toBe('dark');
  });
});

describe('text on tablets', () => {
  it('is 20% larger on iPad-sized screens only', () => {
    expect(textScaleFor(430, 932)).toBe(1);
    expect(textScaleFor(820, 1180)).toBe(1.2);
    expect(textScaleFor(1180, 820)).toBe(1.2);
  });

  it('scales font size and line height', () => {
    expect(scaleTextStyle({ fontSize: 16, lineHeight: 24 }, 1)).toEqual({ fontSize: 16, lineHeight: 24 });
    const scaled = scaleTextStyle({ fontSize: 16, lineHeight: 24 }, 1.2) as unknown[];
    expect(scaled[1]).toEqual({ fontSize: 19, lineHeight: 29 });
  });
});
