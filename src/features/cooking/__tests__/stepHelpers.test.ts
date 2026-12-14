import { formatClock, timesInStep } from '../utils/stepTimes';
import { ingredientKeywords, ingredientsForStep } from '../utils/stepIngredients';

const secondsOf = (step: string) => timesInStep(step).map((time) => time.seconds);

describe('timesInStep', () => {
  it('finds minutes, hours and seconds in English', () => {
    expect(secondsOf('Bake for 25 minutes until golden.')).toEqual([1500]);
    expect(secondsOf('Simmer 1 hour.')).toEqual([3600]);
    expect(secondsOf('Whisk for 30 seconds')).toEqual([30]);
    expect(secondsOf('Roast 1½ hours')).toEqual([5400]);
    expect(secondsOf('Rest 1.5 hrs')).toEqual([5400]);
  });

  it('starts ranges at the shorter time', () => {
    expect(secondsOf('Bake 10-12 min')).toEqual([600]);
    expect(secondsOf('Cook 20 to 25 minutes')).toEqual([1200]);
  });

  it('joins "1 hour 15 minutes" into one timer', () => {
    expect(secondsOf('Braise for 1 hour 15 minutes.')).toEqual([4500]);
    expect(secondsOf('Braise for 1 hour and 15 minutes.')).toEqual([4500]);
  });

  it('keeps separate times separate', () => {
    expect(secondsOf('Fry 5 minutes, then bake 20 minutes.')).toEqual([300, 1200]);
  });

  it('finds Hebrew times, in numbers and in words', () => {
    expect(secondsOf('אופים 25 דקות עד להזהבה')).toEqual([1500]);
    expect(secondsOf("מבשלים 10 דק'")).toEqual([600]);
    expect(secondsOf('מתפיחים חצי שעה')).toEqual([1800]);
    expect(secondsOf('אופים שעה וחצי')).toEqual([5400]);
    expect(secondsOf('מקררים שעתיים')).toEqual([7200]);
    expect(secondsOf('מבשלים כשעה')).toEqual([3600]);
    expect(secondsOf('מניחים לנוח רבע שעה')).toEqual([900]);
  });

  it('ignores numbers that are not times', () => {
    expect(secondsOf('Preheat the oven to 180°C.')).toEqual([]);
    expect(secondsOf('Add 2 eggs and 3 cups of flour.')).toEqual([]);
  });

  it('formats a countdown', () => {
    expect(formatClock(65)).toBe('1:05');
    expect(formatClock(3725)).toBe('1:02:05');
    expect(formatClock(0)).toBe('0:00');
  });
});

describe('ingredientsForStep', () => {
  const english = ['3 ripe bananas', '2 cups all-purpose flour', '1 tsp baking soda', '2 large eggs', '½ cup sugar', 'Pinch of salt'];

  it('keeps only an ingredient’s naming words', () => {
    expect(ingredientKeywords('2 cups all-purpose flour')).toEqual(['all', 'purpose', 'flour']);
    expect(ingredientKeywords('2 large eggs')).toEqual(['egg']);
  });

  it('matches the ingredients a step mentions, with plurals', () => {
    expect(ingredientsForStep('Mash the bananas in a bowl.', english)).toEqual([0]);
    expect(ingredientsForStep('Beat in the egg and sugar.', english)).toEqual([3, 4]);
    expect(ingredientsForStep('Fold in the flour, soda and salt.', english)).toEqual([1, 2, 5]);
    expect(ingredientsForStep('Preheat the oven to 180°C.', english)).toEqual([]);
  });

  it('matches Hebrew ingredients through prefixes and plurals', () => {
    const hebrew = ['3 ביצים', '1 כוס סוכר', '2 כוסות קמח', '1 בצל גדול קצוץ', 'מלח לפי הטעם'];
    expect(ingredientsForStep('מקציפים את הביצים עם הסוכר', hebrew)).toEqual([0, 1]);
    expect(ingredientsForStep('מוסיפים בהדרגה את הקמח ומלח', hebrew)).toEqual([2, 4]);
    expect(ingredientsForStep('מטגנים את הבצל עד שהוא שקוף', hebrew)).toEqual([3]);
    expect(ingredientsForStep('מחממים תנור ל-180 מעלות', hebrew)).toEqual([]);
  });
});

describe('steps chosen for ingredients in the recipe editor', () => {
  const { stepForEachIngredient, ingredientsForStepWithChoices } = jest.requireActual('../utils/stepIngredients');
  const steps = ['Simmer the tomatoes with cumin.', 'Crack in the eggs.', 'Serve with bread.'];
  const ingredients = ['4 eggs', '1 can tomatoes', '1 tsp cumin', 'Salt'];

  it('shows the first step that mentions each ingredient, or none', () => {
    expect(stepForEachIngredient(ingredients, steps)).toEqual([
      { step: 2, chosen: false },
      { step: 1, chosen: false },
      { step: 1, chosen: false },
      { step: 0, chosen: false },
    ]);
  });

  it('uses the step the person chose, and ignores steps that no longer exist', () => {
    const chosen = [null, null, 3, 9];
    expect(stepForEachIngredient(ingredients, steps, chosen)[2]).toEqual({ step: 3, chosen: true });
    expect(stepForEachIngredient(ingredients, steps, chosen)[3]).toEqual({ step: 0, chosen: false });
  });

  it('puts chosen ingredients only in their step in cooking mode', () => {
    const chosen = [null, null, 3, 2];
    expect(ingredientsForStepWithChoices(0, steps, ingredients, chosen)).toEqual([1]);
    expect(ingredientsForStepWithChoices(1, steps, ingredients, chosen)).toEqual([0, 3]);
    expect(ingredientsForStepWithChoices(2, steps, ingredients, chosen)).toEqual([2]);
    // 0 = not one step: shown in none.
    expect(ingredientsForStepWithChoices(1, steps, ingredients, [0, null, null, null])).toEqual([]);
  });

  it('never lists an ingredient in two steps: the first step that mentions it keeps it', () => {
    const twice = ['Fry the onion in oil.', 'Add the tomatoes.', 'Drizzle with oil and serve.'];
    const list = ['2 tbsp olive oil', '1 onion', '3 tomatoes'];
    expect(ingredientsForStepWithChoices(0, twice, list)).toEqual([0, 1]);
    expect(ingredientsForStepWithChoices(2, twice, list)).toEqual([]);
    // Chosen for step 3: now only there.
    expect(ingredientsForStepWithChoices(0, twice, list, [3, null, null])).toEqual([1]);
    expect(ingredientsForStepWithChoices(2, twice, list, [3, null, null])).toEqual([0]);
    expect(ingredientsForStepWithChoices(1, steps, ingredients, [0, null, null, null])).toEqual([]);
  });
});
