import { conversionsFor, kitchenNumber, parseAmount, swapsFor } from '../utils/ingredientHelp';
import { parseMinutes } from '../../recipes/tags/recipeTags';
import { formatMinutes } from '../../../lib/time';

const conv = (text: string) => Object.fromEntries(conversionsFor(text).map((c) => [c.unit, c.amount]));

describe('parseAmount', () => {
  it('reads numbers, fractions and units in English and Hebrew', () => {
    expect(parseAmount('2 cups flour')).toEqual({ amount: 2, unit: 'cup', name: 'flour' });
    expect(parseAmount('1 1/2 tbsp sugar')).toEqual({ amount: 1.5, unit: 'tbsp', name: 'sugar' });
    expect(parseAmount('½ cup milk')).toEqual({ amount: 0.5, unit: 'cup', name: 'milk' });
    expect(parseAmount('250g butter')).toEqual({ amount: 250, unit: 'g', name: 'butter' });
    expect(parseAmount('200 גרם קמח')).toEqual({ amount: 200, unit: 'g', name: 'קמח' });
    expect(parseAmount('2 כוסות חלב')).toEqual({ amount: 2, unit: 'cup', name: 'חלב' });
    expect(parseAmount('חצי כוס סוכר')).toEqual({ amount: 0.5, unit: 'cup', name: 'סוכר' });
    expect(parseAmount('3 eggs')).toEqual({ amount: 3, unit: undefined, name: 'eggs' });
    expect(parseAmount('Pinch of salt')).toBeUndefined();
  });
});

describe('conversionsFor', () => {
  it('converts grams of flour to cups (King Arthur: 120 g per cup)', () => {
    expect(conv('240 g flour')).toEqual({ cup: '2' });
  });

  it('measures liquids in cups and liters, not grams', () => {
    expect(conv('1 cup milk')).toEqual({ l: '¼' });
    expect(conv('500 מ״ל חלב')).toEqual({ cup: '2', l: '½' });
    expect(conv('1 ליטר מים')).toEqual({ cup: '4¼' });
    expect(conv('100 ml oil')).toEqual({ cup: '½', l: '0.1' });
  });

  it('measures solids in grams and cups', () => {
    expect(conv('100 גרם חמאה')).toEqual({ cup: '½' });
    expect(conv('2 כוסות קמח')).toEqual({ g: '245' });
    expect(conv('1 kg sugar')).toEqual({ g: '1000', cup: '5' });
    expect(conv('100 גרם שוקולד חלב')).toEqual({});
  });

  it('never offers ounces, pounds, spoons, kilograms or millilitres', () => {
    const units = ['240 g flour', '1 cup milk', '2 tbsp sugar', '1 tsp oil', '1 lb butter', '500 ml water', '3 כפות שמן', '2 כוסות סוכר']
      .flatMap((text) => conversionsFor(text).map((c) => c.unit));
    expect(units.length).toBeGreaterThan(0);
    expect(units.every((unit) => ['g', 'cup', 'l'].includes(unit))).toBe(true);
  });

  it('leaves out cups for small amounts', () => {
    expect(conv('1 tsp sugar')).toEqual({ g: '4.2' });
    expect(conv('2 tbsp za’atar')).toEqual({});
  });

  it('gives nothing without a unit', () => {
    expect(conversionsFor('3 eggs')).toEqual([]);
  });

  it('writes kitchen fractions', () => {
    expect(kitchenNumber(0.75)).toBe('¾');
    expect(kitchenNumber(1.5)).toBe('1½');
    expect(kitchenNumber(2.02)).toBe('2');
    expect(kitchenNumber(0.33)).toBe('⅓');
  });
});

describe('swapsFor', () => {
  it('offers plant milks and water for milk', () => {
    const swaps = swapsFor('1 cup milk').map((s) => s.en);
    expect(swaps).toContain('Water, same amount');
    expect(swaps[0]).toMatch(/Oat, soy or almond milk/);
  });

  it('turns milk chocolate into dark chocolate', () => {
    expect(swapsFor('100 g milk chocolate')[0].en).toMatch(/^Dark chocolate/);
    expect(swapsFor('100 גרם שוקולד חלב')[0].he).toMatch(/^שוקולד מריר/);
  });

  it('picks the specific dairy rule first', () => {
    expect(swapsFor('1 cup buttermilk')[0].en).toMatch(/Plant milk \+ 1 tbsp lemon juice/);
    expect(swapsFor('200 ml heavy cream')[0].en).toMatch(/Non-dairy whipping cream/);
    expect(swapsFor('½ cup sour cream')[0].en).toMatch(/Plant yogurt/);
    expect(swapsFor('250 גרם גבינת שמנת')[0].he).toMatch(/גבינת שמנת צמחית/);
  });

  it('only swaps dairy ingredients, and only for non-dairy ones', () => {
    for (const other of ['2 eggs', '2 ביצים', '1 cup flour', '2 tbsp honey', '1 tsp baking powder', '100 g dark chocolate']) {
      expect(swapsFor(other)).toEqual([]);
    }
    const all = ['1 cup milk', '100 g butter', '1 cup cream', 'שוקולד לבן', '100 גרם גבינה צהובה'].flatMap(swapsFor);
    expect(all.length).toBeGreaterThan(0);
    expect(all.every((swap) => swap.tags.includes('dairy-free'))).toBe(true);
    expect(all.some((swap) => /milk|butter|cream|yogurt|חלב |חמאה,|שמנת,/i.test(swap.en.replace(/plant milk|oat, soy or almond milk|vegan butter|coconut cream|non-dairy whipping cream|dairy-free|plant yogurt/gi, '')))).toBe(false);
  });

  it('does not suggest swaps for something already non-dairy', () => {
    expect(swapsFor('1 cup oat milk')).toEqual([]);
    expect(swapsFor('2 tbsp peanut butter')).toEqual([]);
    expect(swapsFor('200 מ״ל שמנת צמחית')).toEqual([]);
    expect(swapsFor('100 גרם חמאה פרווה')).toEqual([]);
  });

  it('works in Hebrew', () => {
    expect(swapsFor('100 גרם חמאה')[0].he).toMatch(/מרגרינה/);
    expect(swapsFor('כוס חלב')[0].tags).toContain('dairy-free');
  });
});

describe('Hebrew unit marks', () => {
  it('reads מ״ל, ק״ג and ג׳ written with Hebrew or plain quote marks', () => {
    expect(parseAmount('250 מ״ל חלב')).toEqual({ amount: 250, unit: 'ml', name: 'חלב' });
    expect(parseAmount('250 מ"ל חלב')).toEqual({ amount: 250, unit: 'ml', name: 'חלב' });
    expect(parseAmount('250 מל חלב')).toEqual({ amount: 250, unit: 'ml', name: 'חלב' });
    expect(parseAmount('1 ק״ג קמח')?.unit).toBe('kg');
    expect(parseAmount('100 ג׳ סוכר')?.unit).toBe('g');
    expect(conv('480 מ״ל מים').cup).toBe('2');
    expect(conv('480 מ״ל מים').l).toBe('½');
  });
});

describe('times of an hour or more', () => {
  const t = ((key: string, options: Record<string, unknown> = {}) => {
    const count = options.count as number;
    const table: Record<string, string> = {
      'time.minutes': `${count} min`,
      'time.hours': `${count} hr`,
      'time.hoursMinutes': `${options.hours} ${options.minutes}`,
      'time.hoursHalf': `${options.hours} 30 min`,
    };
    return table[key];
  }) as never;

  it('formats hours, never long minute counts', () => {
    expect(formatMinutes(45, t)).toBe('45 min');
    expect(formatMinutes(60, t)).toBe('1 hr');
    expect(formatMinutes(90, t)).toBe('1 hr 30 min');
    expect(formatMinutes(135, t)).toBe('2 hr 15 min');
  });

  it('reads the times people type', () => {
    expect(parseMinutes('90 minutes')).toBe(90);
    expect(parseMinutes('1h30')).toBe(90);
    expect(parseMinutes('1 hr 15 min')).toBe(75);
    expect(parseMinutes('2 שעות')).toBe(120);
    expect(parseMinutes('שעתיים')).toBe(120);
    expect(parseMinutes('שעה וחצי')).toBe(90);
    expect(parseMinutes('45 דקות')).toBe(45);
  });
});
