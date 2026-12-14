import { cleanAmount, joinTime, splitTime } from '../utils/timeInput';
import { parseMinutes } from '../tags/recipeTags';

describe('time box', () => {
  it('accepts numbers only (and one decimal point for hours)', () => {
    expect(cleanAmount('45 min', 'minutes')).toBe('45');
    expect(cleanAmount('1.5', 'minutes')).toBe('15');
    expect(cleanAmount('abc', 'minutes')).toBe('');
    expect(cleanAmount('1.5', 'hours')).toBe('1.5');
    expect(cleanAmount('1,25', 'hours')).toBe('1.25');
    expect(cleanAmount('1.2.3', 'hours')).toBe('1.23');
    expect(cleanAmount('2h', 'hours')).toBe('2');
  });

  it('opens a saved time as a number and a unit', () => {
    expect(splitTime('25 min')).toEqual({ amount: '25', unit: 'minutes' });
    expect(splitTime('1h30')).toEqual({ amount: '1.5', unit: 'hours' });
    expect(splitTime('שעתיים')).toEqual({ amount: '2', unit: 'hours' });
    expect(splitTime('75 minutes')).toEqual({ amount: '75', unit: 'minutes' });
    expect(splitTime(undefined)).toEqual({ amount: '', unit: 'minutes' });
    expect(splitTime('overnight')).toEqual({ amount: '', unit: 'minutes' });
  });

  it('saves text the app reads back to the same number of minutes', () => {
    expect(joinTime({ amount: '45', unit: 'minutes' })).toBe('45 min');
    expect(joinTime({ amount: '1.5', unit: 'hours' })).toBe('1.5 hr');
    expect(joinTime({ amount: '', unit: 'hours' })).toBeUndefined();
    expect(joinTime({ amount: '0', unit: 'minutes' })).toBeUndefined();
    expect(parseMinutes(joinTime({ amount: '1.5', unit: 'hours' }))).toBe(90);
    expect(parseMinutes(joinTime({ amount: '2', unit: 'hours' }))).toBe(120);
    expect(parseMinutes(joinTime({ amount: '45', unit: 'minutes' }))).toBe(45);
  });
});
