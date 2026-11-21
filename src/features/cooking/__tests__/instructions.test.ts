import { splitInstructions } from '../utils/instructions';

describe('splitInstructions', () => {
  it('returns no steps for empty text', () => {
    expect(splitInstructions('')).toEqual([]);
    expect(splitInstructions('   \n  ')).toEqual([]);
  });

  it('treats each line as a step and drops blank lines', () => {
    expect(splitInstructions('Boil water\n\nAdd pasta\r\nDrain')).toEqual([
      'Boil water',
      'Add pasta',
      'Drain',
    ]);
  });

  it('strips numbering and bullets from line-based steps', () => {
    expect(splitInstructions('1. Chop onions\n2) Fry them\n- Season\n• Serve')).toEqual([
      'Chop onions',
      'Fry them',
      'Season',
      'Serve',
    ]);
  });

  it('splits a numbered list typed on one line', () => {
    expect(splitInstructions('1. Chop the onions. 2. Stir in the rice. 3. Simmer 20 min.')).toEqual([
      'Chop the onions.',
      'Stir in the rice.',
      'Simmer 20 min.',
    ]);
  });

  it('keeps a single paragraph as one step', () => {
    expect(splitInstructions('Mix everything and bake at 180°C for 25 minutes.')).toEqual([
      'Mix everything and bake at 180°C for 25 minutes.',
    ]);
  });
});
