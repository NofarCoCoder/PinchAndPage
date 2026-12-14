/** The View page in the side menu: language, light or dark, colors, font and text size. */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import '@/i18n';
import { SettingsPanel } from '@/features/settings/components/SettingsPanel';
import { getLook, setLook } from '@/theme/look';
import { customPalette, contrastOk } from '@/testUtils/contrast';

jest.mock('@/features/settings/components/menuReopen', () => ({ reopenMenuAfterRedraw: jest.fn() }));

afterEach(() => setLook({ palette: 'sapphire', font: 'system', textSize: 'normal' }));

describe('View page', () => {
  it('has every look setting in one place', async () => {
    await render(<SettingsPanel />);
    for (const id of ['language-dropdown', 'appearance-dark', 'theme-blue', 'color-wheel', 'font-system', 'text-size-normal']) {
      expect(screen.getByTestId(id)).toBeTruthy();
    }
  });

  it('a color on the wheel becomes the theme, and only that dot is marked', async () => {
    await render(<SettingsPanel />);
    const dots = screen.getAllByTestId(/^wheel-#/);
    expect(dots.length).toBe(54);
    await fireEvent.press(dots[5]);
    const picked = dots[5].props.testID.replace('wheel-', '');
    expect(getLook()).toMatchObject({ palette: 'custom', custom: picked });
    const marked = screen.getAllByTestId(/^wheel-#/).filter((dot) => dot.props.accessibilityState?.selected);
    expect(marked.map((dot) => dot.props.testID)).toEqual([`wheel-${picked}`]);
  });

  it('every color on the wheel gives readable buttons and text, light and dark', async () => {
    await render(<SettingsPanel />);
    const colors = screen.getAllByTestId(/^wheel-#/).map((dot) => dot.props.testID.replace('wheel-', ''));
    for (const color of colors) {
      const { light, dark } = customPalette(color);
      expect(contrastOk(light, color)).toBe(true);
      expect(contrastOk(dark, color)).toBe(true);
    }
  });

  it('a ready-made theme turns the wheel color off', async () => {
    setLook({ palette: 'custom', custom: '#B5651D' });
    await render(<SettingsPanel />);
    await fireEvent.press(screen.getByTestId('theme-olive'));
    expect(getLook().palette).toBe('olive');
  });

  it('text size and font are remembered choices', async () => {
    await render(<SettingsPanel />);
    await fireEvent.press(screen.getByTestId('text-size-large'));
    await fireEvent.press(screen.getByTestId('font-classic'));
    expect(getLook()).toMatchObject({ textSize: 'large', font: 'classic' });
  });
});
