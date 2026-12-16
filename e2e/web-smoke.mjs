// End-to-end walk through Phase 1 on the web build, against e2e/mock-supabase.mjs.
//
//   1. EXPO_PUBLIC_SUPABASE_URL=http://localhost:54329 EXPO_PUBLIC_SUPABASE_ANON_KEY=test \
//        npx expo export --platform web --output-dir dist-e2e
//   2. node e2e/mock-supabase.mjs & node e2e/static-server.mjs dist-e2e 8090 &
//   3. CHROME_PATH=/path/to/chrome node e2e/web-smoke.mjs
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const APP = process.env.APP_URL || 'http://localhost:8090';
const MOCK = process.env.MOCK_URL || 'http://localhost:54329';
const SHOTS = process.env.SHOTS_DIR || path.resolve('e2e/screenshots');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
const step = async (name, fn) => {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`  ✓ ${name}`);
  } catch (error) {
    results.push({ name, ok: false, error: String(error?.message || error) });
    console.log(`  ✗ ${name}\n      ${error?.message || error}`);
    throw error;
  }
};

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--proxy-server=direct://', '--proxy-bypass-list=*'],
});
const page = await browser.newPage();
await page.setViewport({ width: 430, height: 932, deviceScaleFactor: 1 }); // phone-sized
const consoleErrors = [];
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});
page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`));
page.on('dialog', (dialog) => dialog.accept()); // confirm() for deletes

// A short pause first so entrance animations have settled.
const shot = async (name) => {
  await new Promise((r) => setTimeout(r, 350));
  return page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
};
const bodyText = () => page.evaluate(() => document.body.innerText);
const waitForText = (text, timeout = 15000) =>
  page.waitForFunction((t) => document.body.innerText.includes(t), { timeout }, text);
const waitForNoText = (text, timeout = 15000) =>
  page.waitForFunction((t) => !document.body.innerText.includes(t), { timeout }, text);

async function clickText(text, { exact = true } = {}) {
  const handle = await page.waitForFunction(
    (t, ex) => {
      const nodes = [...document.querySelectorAll('[role="button"],button,[tabindex="0"],a')];
      const visible = nodes.filter((n) => n.offsetParent !== null || n.getClientRects().length > 0);
      return (
        visible.find((n) => (ex ? n.innerText.trim() === t : n.innerText.includes(t))) ||
        visible.find((n) => n.getAttribute('aria-label') === t) ||
        null
      );
    },
    { timeout: 15000 },
    text,
    exact
  );
  const element = handle.asElement();
  await element.evaluate((n) => n.scrollIntoView({ block: 'center' }));
  await new Promise((r) => setTimeout(r, 350)); // let modal slide-in animations settle
  try {
    await element.click();
  } catch {
    await element.evaluate((n) => n.click());
  }
}

async function typeInto(placeholder, value) {
  const selector = `[placeholder="${placeholder}"]`;
  await page.waitForSelector(selector, { visible: true, timeout: 15000 });
  // Forms slide up; a click during the slide can miss, so try again once it settles.
  try {
    await page.click(selector, { clickCount: 3 });
  } catch {
    await new Promise((r) => setTimeout(r, 600));
    await page.click(selector, { clickCount: 3 });
  }
  await page.type(selector, value);
}

async function clickTestId(id) {
  const selector = `[data-testid="${id}"]`;
  await page.waitForSelector(selector, { visible: true, timeout: 15000 });
  await new Promise((r) => setTimeout(r, 200));
  try {
    await page.click(selector);
  } catch (error) {
    throw new Error(`could not click ${id}: ${error.message}`);
  }
}

const mockLog = async () => (await fetch(`${MOCK}/__log`)).json();

/** The photos saved on a recipe, by title. */
async function recipePhotos(title) {
  const recipe = (await mockLog()).tables.recipes.find((r) => r.title === title);
  return recipe?.media_urls ?? [];
}
/** Fails unless the recipe gained one photo, stored in the signed-in person's own folder. */
async function expectNewPhoto(title, before) {
  let after = before;
  for (let i = 0; i < 40 && after.length === before.length; i++) {
    await new Promise((r) => setTimeout(r, 250));
    after = await recipePhotos(title);
  }
  if (after.length !== before.length + 1) throw new Error(`"${title}" should have ${before.length + 1} photos, has ${after.length}`);
  const added = decodeURIComponent(after.find((url) => !before.includes(url)));
  const { objects } = await mockLog();
  const stored = objects.find((key) => added.includes(key));
  if (!stored) throw new Error(`the new photo is not in storage: ${added}`);
  if (!/^recipe-media\/[0-9a-f-]{36}\//.test(stored)) throw new Error(`photo saved outside the user's folder: ${stored}`);
}

try {
  await step('signed-out visitors are sent to sign-in', async () => {
    await page.goto(APP, { waitUntil: 'networkidle0' });
    await waitForText('Sign in to open your cookbooks.');
    await shot('01-sign-in');
  });

  await step('sign-in starts in English, fits the screen, and has a small language drop-down', async () => {
    // Nothing on the sign-in screens needs scrolling.
    const overflow = () =>
      page.evaluate(() => {
        let most = 0;
        for (const el of document.querySelectorAll('div')) {
          if (getComputedStyle(el).overflowY !== 'visible') most = Math.max(most, el.scrollHeight - el.clientHeight);
        }
        return most;
      });
    if ((await overflow()) > 1) throw new Error(`sign-in scrolls by ${await overflow()}px`);
    // No text on the photo.
    const coverText = await page.$eval('[data-testid="auth-cover"]', (el) => el.innerText.trim());
    if (coverText) throw new Error(`the photo should have no text, found "${coverText}"`);
    // The drop-down switches to Hebrew and back.
    await clickTestId('language-dropdown');
    await clickTestId('language-option-he');
    await waitForText('ברוכים השבים');
    await clickTestId('language-dropdown');
    await clickTestId('language-option-en');
    await waitForText('Welcome back');
    await page.goto(`${APP}/sign-up`, { waitUntil: 'networkidle0' });
    await waitForText('Join the kitchen');
    if ((await overflow()) > 1) throw new Error(`sign-up scrolls by ${await overflow()}px`);
    await page.goto(APP, { waitUntil: 'networkidle0' });
    await waitForText('Sign in to open your cookbooks.');
  });

  await step('wrong password shows a readable error', async () => {
    await typeInto('you@example.com', 'tester@pinchandpage.test');
    await typeInto('••••••••', 'wrong');
    await clickText('Sign in');
    // Supabase's English error is shown in the app's own words (and language).
    await waitForText('Incorrect email or password.');
  });

  await step('email sign-in opens the library with empty shelves', async () => {
    await typeInto('••••••••', 'correct-horse');
    await clickText('Sign in');
    await waitForText('No cookbooks yet');
    await shot('02-empty-library');
  });

  await step('creating a cookbook validates the title, then adds it to the grid', async () => {
    await clickText('+ New cookbook');
    await clickText('Create cookbook');
    await waitForText('Give this cookbook a title.');
    await typeInto('e.g., Sunday Suppers, Grandma\'s Desserts', "Grandma's Kitchen");
    await typeInto('Family recipes passed down the generations.', 'Recipes from Haifa');

    const [chooser] = await Promise.all([
      page.waitForFileChooser({ timeout: 15000 }),
      clickText('Photo library'),
    ]);
    await chooser.accept([path.resolve('e2e/fixture-cover.png')]);
    await waitForText('Remove photo', 20000);

    await clickText('Create cookbook');
    await page.waitForSelector('[data-testid="books-grid"]', { timeout: 15000 });
    // A whole-photo cover shows only the photo: the name is never added under it.
    await page.waitForSelector('[aria-label="Open cookbook Grandma\'s Kitchen"]', { timeout: 15000 });
    if ((await bodyText()).includes("Grandma's Kitchen")) throw new Error('the cookbook name is shown under its photo cover');
    await shot('03-library-grid');
  });

  await step('cover upload used a clean file name under the user folder (web blob bug)', async () => {
    const { log } = await mockLog();
    const upload = log.find((entry) => entry.op === 'upload');
    if (!upload) throw new Error('no upload reached storage');
    if (!/^[0-9a-f-]{36}\/\d+-[a-z0-9]+\.(png|jpg)$/.test(upload.path)) {
      throw new Error(`unexpected storage path: ${upload.path}`);
    }
    if (!upload.type.startsWith('image/')) throw new Error(`bad content type ${upload.type}`);
  });

  await step('the cover renders through a signed URL', async () => {
    await page.waitForFunction(
      () => [...document.querySelectorAll('img')].some((img) => img.src.includes('/object/sign/covers/') && img.complete && img.naturalWidth > 0),
      { timeout: 20000 }
    );
  });

  await step('the cover designer saves a framed photo, cloth color, title font and a line of text', async () => {
    await clickText("Open cookbook Grandma's Kitchen");
    await clickTestId('book-cover');
    await page.waitForSelector('[data-testid="cover-layout-framed"]', { visible: true, timeout: 10000 });
    await clickTestId('cover-layout-framed');
    await clickTestId('cover-color-5');
    await clickTestId('cover-font-handwritten');
    await page.type('[data-testid="cover-text-input"]', 'Since 1962');
    await shot('03b-cover-designer');
    await clickText('Save changes');
    await page.waitForFunction(() => !document.querySelector('[data-testid="cover-preview"]'), { timeout: 10000 });
    const { tables } = await mockLog();
    const style = tables.books[0]?.cover_style;
    if (!style || style.photo !== 'framed' || style.color !== '#8A3B22' || style.font !== 'handwritten' || style.text !== 'Since 1962') {
      throw new Error(`cover design not saved: ${JSON.stringify(style)}`);
    }
    await waitForText('Since 1962');
    await shot('03c-book-header-cover');
  });

  await step('the library: favorite cookbooks, search, list view and arranging the shelf', async () => {
    await page.goto(APP, { waitUntil: 'networkidle0' });
    await clickText('+ New cookbook');
    await new Promise((r) => setTimeout(r, 600)); // let the form finish sliding up
    await typeInto('e.g., Sunday Suppers, Grandma\'s Desserts', 'Weeknight Dinners');
    await clickTestId('cover-font-bold');
    await clickText('Create cookbook');
    // The live preview shows the title too, so wait for the form to close.
    await page.waitForFunction(() => !document.querySelector('[data-testid="cover-preview"]'), { timeout: 15000 });
    await waitForText('Weeknight Dinners');
    let { tables } = await mockLog();
    const grandma = tables.books.find((b) => b.title === "Grandma's Kitchen").id;
    const weeknight = tables.books.find((b) => b.title === 'Weeknight Dinners').id;

    // Favorite: the heart on the cover, then the Favorites filter.
    await clickTestId(`book-favorite-${grandma}`);
    await page.waitForSelector(`[data-testid="book-favorite-${grandma}"][aria-pressed="true"]`, { timeout: 5000 }).catch(() => undefined);
    ({ tables } = await mockLog());
    if (!tables.books.find((b) => b.id === grandma).is_favorite) throw new Error('favorite not saved');
    await clickTestId('shelf-favorites');
    await waitForNoText('Weeknight Dinners');
    await shot('03d-library-favorites');
    // Favorites is one choice among the orders: only one is ever selected.
    const selectedChips = () =>
      page.$$eval('[data-testid^="shelf-sort-"], [data-testid="shelf-favorites"]', (els) =>
        els.filter((el) => el.getAttribute('aria-checked') === 'true' || el.getAttribute('aria-selected') === 'true').map((el) => el.dataset.testid)
      );
    let selected = await selectedChips();
    if (selected.join() !== 'shelf-favorites') throw new Error(`only Favorites should be selected, got ${selected}`);
    await clickTestId('shelf-sort-title');
    await waitForText('Weeknight Dinners');
    selected = await selectedChips();
    if (selected.join() !== 'shelf-sort-title') throw new Error(`picking A–Z should clear Favorites, got ${selected}`);
    await clickTestId('shelf-sort-mine');

    // Search the shelf; it also offers searching the recipes.
    await page.type('[data-testid="library-search"]', 'weeknight');
    await waitForNoText('Since 1962');
    await waitForText('Search recipes for “weeknight”');
    await shot('03e-library-search');
    await clickTestId('library-search-clear');
    await waitForText('Since 1962');

    // List view, remembered as a preference.
    await clickTestId('shelf-view-toggle');
    await page.waitForSelector('[data-testid="books-list"]', { timeout: 5000 });
    await shot('03f-library-list');
    await clickTestId('shelf-view-toggle');
    await page.waitForSelector('[data-testid="books-grid"]', { timeout: 5000 });

    // Arrange: newest is first until arranged; move Grandma's Kitchen up.
    await clickTestId('shelf-arrange');
    await page.waitForSelector('[data-testid="shelf-arrange"]', { timeout: 5000 });
    await clickTestId(`arrange-up-${grandma}`);
    await new Promise((r) => setTimeout(r, 600));
    ({ tables } = await mockLog());
    const position = (id) => tables.books.find((b) => b.id === id).position;
    if (position(grandma) !== 0 || position(weeknight) !== 1) {
      throw new Error(`order not saved: ${position(grandma)}, ${position(weeknight)}`);
    }
    await shot('03g-library-arrange');
    await clickTestId('shelf-arrange-done');
    const order = await page.$$eval('[data-testid^="book-tile-"]', (nodes) => nodes.map((n) => n.getAttribute('data-testid')));
    if (order[0] !== `book-tile-${grandma}`) throw new Error(`shelf order: ${order.join(', ')}`);

    // Tidy up: remove the second cookbook again.
    await clickText('Open cookbook Weeknight Dinners');
    await clickText('Delete cookbook');
    await page.waitForSelector('[data-testid="books-grid"]', { timeout: 15000 });
    await waitForNoText('Weeknight Dinners');
  });

  await step('opening the cookbook shows its empty recipe index', async () => {
    await clickText("Open cookbook Grandma's Kitchen");
    await waitForText('Add the first recipe');
  });

  await step('recipe form rejects missing fields with readable messages', async () => {
    await clickText('+ Add recipe');
    await clickTestId('import-choice-manual');
    await waitForText('Write a recipe');
    await clickText('Save to cookbook');
    await waitForText('Give this recipe a title.');
    await waitForText('Add at least one ingredient.');
    // An ingredient longer than 80 characters shows a counter and must be shortened.
    await typeInto('2 lbs chuck beef, cubed', 'x'.repeat(85));
    await page.waitForFunction(() => document.querySelector('[data-testid="ingredient-length-0"]')?.textContent === '85/80', { timeout: 5000 });
    await clickText('Save to cookbook');
    await waitForText('Keep each ingredient under 80 characters.');
    await typeInto('2 lbs chuck beef, cubed', '');
    await page.click('[placeholder="2 lbs chuck beef, cubed"]', { clickCount: 3 });
    await page.keyboard.press('Backspace');
    await page.waitForFunction(() => !document.querySelector('[data-testid="ingredient-length-0"]'), { timeout: 5000 });
  });

  await step('a valid recipe is saved and listed', async () => {
    await typeInto("e.g., Mom's Beef Bourguignon", 'Shakshuka');
    // Total time: a numbers-only box beside a minutes/hours drop-down.
    await clickTestId('recipe-time-unit');
    await clickTestId('recipe-time-unit-hours');
    await page.waitForSelector('[data-testid="recipe-time-amount"][placeholder="1.5"]', { timeout: 5000 });
    await clickTestId('recipe-time-unit');
    await clickTestId('recipe-time-unit-minutes');
    await page.type('[data-testid="recipe-time-amount"]', 'ab25 min');
    const typed = await page.$eval('[data-testid="recipe-time-amount"]', (el) => el.value);
    if (typed !== '25') throw new Error(`time box kept "${typed}"; it should take numbers only`);
    await typeInto('2 lbs chuck beef, cubed', '4 eggs');
    await clickText('Add another ingredient line');
    const rows = await page.$$('[placeholder="2 lbs chuck beef, cubed"]');
    await rows[rows.length - 1].type('1 can crushed tomatoes');
    const instructions = await page.$('textarea');
    await instructions.type('Simmer the tomatoes with spices.\nCrack the eggs into the sauce.\nCover and cook 6 minutes.');
    await clickText('Easy');
    // Tags: the suggested time tag, a built-in tag and one of our own.
    await clickTestId('tag-suggestion');
    await clickTestId('tag-picker-toggle');
    await clickTestId('tag-option-gluten-free');
    await typeInto('Your own tag, e.g. Shabbat', 'Shabbat');
    await clickTestId('tag-custom-add');
    await shot('04a-tags');
    await clickText('Save to cookbook');
    // Saving opens the new recipe straight away.
    await waitForText('Start cooking');
    await shot('04-saved-recipe');
    const { tables } = await mockLog();
    const tags = tables.recipes.find((r) => r.title === 'Shakshuka')?.tags ?? [];
    for (const tag of ['ready-30', 'gluten-free', 'Shabbat']) {
      if (!tags.includes(tag)) throw new Error(`tag ${tag} not saved: ${JSON.stringify(tags)}`);
    }
  });

  await step('recipe reader shows ingredients, method and badges', async () => {
    await waitForText('Start cooking');
    const text = await bodyText();
    for (const expected of ['4 eggs', '1 can crushed tomatoes', 'Crack the eggs into the sauce.', '25 min', 'Gluten-free', 'Ready in 30 min', 'Shabbat']) {
      if (!text.includes(expected)) throw new Error(`missing "${expected}"`);
    }
    await shot('05-recipe-reader');
  });

  await step('printing a recipe sends a formatted page to the browser’s print dialog (which also saves PDF)', async () => {
    // Capture the page the app prints instead of opening a real dialog.
    await page.evaluate(() => {
      window.__printed = [];
      const append = document.body.appendChild.bind(document.body);
      document.body.appendChild = (node) => {
        if (node.tagName === 'IFRAME' && node.srcdoc) window.__printed.push(node.srcdoc);
        return append(node);
      };
    });
    await clickTestId('recipe-export-print');
    await page.waitForFunction(() => window.__printed.length > 0, { timeout: 10000 });
    const html = await page.evaluate(() => window.__printed[0]);
    for (const expected of ['dir="ltr"', 'Shakshuka', '4 eggs', 'Crack the eggs into the sauce.', "From Grandma's Kitchen", 'Ingredients', 'Method']) {
      if (!html.includes(expected)) throw new Error(`printed page is missing "${expected}"`);
    }
    const sheet = await browser.newPage();
    await sheet.setContent(html, { waitUntil: 'networkidle0' }).catch(() => undefined);
    await sheet.pdf({ path: path.join(SHOTS, 'recipe-print-en.pdf'), format: 'A4', printBackground: true });
    await sheet.setViewport({ width: 794, height: 1123 });
    await sheet.screenshot({ path: path.join(SHOTS, '05b-recipe-print-en.png') });
    await sheet.close();
  });

  await step('favoriting updates the star and the database', async () => {
    await page.click('[data-testid="recipe-favorite"]');
    await page.waitForSelector('[aria-label="Remove from favorites"]', { timeout: 10000 });
    const { tables } = await mockLog();
    if (!tables.recipes[0]?.is_favorite) throw new Error('is_favorite not saved');
  });

  await step('cooking mode opens on every ingredient, with ⓘ only where there is help', async () => {
    await clickText('Start cooking');
    await waitForText('Gather your ingredients');
    await page.waitForSelector('[data-testid="intro-ingredient-1"]', { timeout: 5000 });
    await waitForText('0 of 2 ready');
    await clickTestId('intro-ingredient-1');
    await waitForText('1 of 2 ready');
    // Eggs and canned tomatoes have no conversion and no dairy swap: no ⓘ button.
    const infoButtons = await page.$$('[data-testid^="intro-ingredient-info-"]');
    if (infoButtons.length) throw new Error(`unexpected ⓘ buttons: ${infoButtons.length}`);
    await shot('05c-cooking-ingredients');
    await clickTestId('cook-start');
  });

  await step('cooking mode walks the steps, shows each step’s ingredients, offers timers only for timed steps, and edits steps', async () => {
    await waitForText('Simmer the tomatoes with spices.');
    await waitForText('of 3');
    const stepIngredients = () =>
      page.$eval('[data-testid="cook-step-ingredients"]', (el) => el.textContent).catch(() => '');
    let shown = await stepIngredients();
    if (!shown.includes('1 can crushed tomatoes') || shown.includes('4 eggs')) throw new Error(`step 1 ingredients: ${shown}`);
    // No time in this step, so no timer is offered.
    if (await page.$('[data-testid^="cook-start-timer-"]')) throw new Error('step 1 should not offer a timer');
    await shot('06-cooking-step-1');
    await clickTestId('cook-next');
    await waitForText('Crack the eggs into the sauce.');
    shown = await stepIngredients();
    if (!shown.includes('4 eggs') || shown.includes('tomatoes')) throw new Error(`step 2 ingredients: ${shown}`);
    await clickTestId('cook-next');
    await waitForText('Cover and cook 6 minutes.');
    await waitForText('Finish');
    // The step mentions 6 minutes, so it offers a 6-minute timer.
    await clickTestId('cook-start-timer-360');
    await page.waitForSelector('[data-testid="timer-dock"]', { timeout: 5000 });
    await page.waitForFunction(
      () => /^(6:00|5:[0-5]\d)$/.test(document.querySelector('[data-testid="timer-clock"]')?.textContent ?? ''),
      { timeout: 5000 }
    );
    // Fix step 3 in the step editor; the new time becomes the timer.
    await clickTestId('cook-edit-steps');
    await page.waitForSelector('[data-testid="steps-editor-input-2"]', { visible: true });
    await shot('07a-steps-editor');
    await new Promise((r) => setTimeout(r, 600)); // let the editor finish sliding up
    await page.$eval('[data-testid="steps-editor-input-2"]', (el) => {
      el.focus();
      el.select();
    });
    await page.type('[data-testid="steps-editor-input-2"]', 'Cover and cook 3 seconds.');
    await clickTestId('steps-editor-save');
    await waitForText('Cover and cook 3 seconds.');
    const { log: editLog } = await mockLog();
    if (!editLog.some((e) => e.op === 'update' && e.table === 'recipes' && String(e.body?.instructions ?? '').includes('Cover and cook 3 seconds.'))) {
      throw new Error('edited steps were not saved');
    }
    await clickTestId('cook-start-timer-3');
    await shot('07-cooking-timers');
    await waitForText('Time’s up — Step 3');
    await shot('07b-timer-done');
    await clickTestId('timer-done');
    await clickTestId('timer-stop');
    await page.waitForFunction(() => !document.querySelector('[data-testid="timer-dock"]'), { timeout: 5000 });
    await clickTestId('cook-back');
    await waitForText('Crack the eggs into the sauce.');

    // Fix an ingredient and add one; the step's list follows the edit.
    await clickTestId('cook-edit-ingredients');
    await page.waitForSelector('[data-testid="ingredients-editor-input-0"]', { visible: true });
    await new Promise((r) => setTimeout(r, 600));
    await page.$eval('[data-testid="ingredients-editor-input-0"]', (el) => {
      el.focus();
      el.select();
    });
    await page.type('[data-testid="ingredients-editor-input-0"]', '5 eggs');
    await clickTestId('ingredients-editor-add');
    await page.type('[data-testid="ingredients-editor-input-2"]', 'Pinch of salt');
    await new Promise((r) => setTimeout(r, 400));
    await shot('07c-ingredients-editor');
    await clickTestId('steps-editor-save');
    await page.waitForFunction(() => !document.querySelector('[data-testid="steps-editor"]'), { timeout: 10000 });
    shown = await stepIngredients();
    if (!shown.includes('5 eggs')) throw new Error(`edited ingredient not shown: ${shown}`);
    const { log: ingredientLog } = await mockLog();
    const saved = ingredientLog.find((e) => e.op === 'update' && e.table === 'recipes' && Array.isArray(e.body?.ingredients));
    if (!saved || saved.body.ingredients.join('|') !== '5 eggs|1 can crushed tomatoes|Pinch of salt') {
      throw new Error(`ingredients not saved: ${JSON.stringify(saved?.body)}`);
    }
    if ('instructions' in saved.body) throw new Error('only the changed list should be saved');

    // Each ingredient has a step number in the editor; put the salt in this step (2).
    await clickTestId('cook-edit-ingredients');
    await page.waitForSelector('[data-testid="ingredients-editor-step-2"]', { visible: true, timeout: 10000 });
    const saltChip = await page.$eval('[data-testid="ingredients-editor-step-2"]', (el) => el.textContent);
    if (saltChip !== 'No step') throw new Error(`salt should start without a step, shows "${saltChip}"`);
    await clickTestId('ingredients-editor-step-2');
    await clickTestId('ingredients-editor-step-2-step-2');
    await shot('07c2-ingredient-step-chip');
    await clickTestId('steps-editor-save');
    await page.waitForFunction(() => !document.querySelector('[data-testid="steps-editor"]'), { timeout: 10000 });
    shown = await stepIngredients();
    if (!shown.includes('Pinch of salt')) throw new Error(`salt not in its chosen step: ${shown}`);
    const savedSteps = (await mockLog()).tables.recipes.find((r) => r.title === 'Shakshuka')?.ingredient_steps;
    if (JSON.stringify(savedSteps) !== '[null,null,2]') throw new Error(`ingredient steps not saved: ${JSON.stringify(savedSteps)}`);

    // Finishing thanks you and offers a photo; the reminder is set for later.
    await clickTestId('cook-next');
    await waitForText('Finish');
    await clickTestId('cook-next');
    await waitForText('Enjoy your meal!');
    await waitForText('Take a photo now');
    await shot('07d-cooking-finished');
    const reminder = await page.evaluate(() => localStorage.getItem('pinchandpage.photoReminder'));
    if (!reminder || !reminder.includes('Shakshuka')) throw new Error(`photo reminder not set: ${reminder}`);

    // "Take a photo now" uploads the dish photo into the recipe (on the web it opens the file picker).
    const photosBefore = await recipePhotos('Shakshuka');
    const [dishChooser] = await Promise.all([page.waitForFileChooser({ timeout: 15000 }), clickTestId('cook-photo-now')]);
    await dishChooser.accept([path.resolve('e2e/fixture-cover.png')]);
    await page.waitForSelector('[data-testid="cook-photo-saved"]', { visible: true, timeout: 20000 });
    await expectNewPhoto('Shakshuka', photosBefore);
    await shot('07e-cooking-photo-saved');
    await clickTestId('cook-finished-back');
    await waitForText('Cover and cook 3 seconds.');
    await clickTestId('cook-back');
    await waitForText('Crack the eggs into the sauce.');
  });

  await step('offline: banner appears and the recipe stays readable', async () => {
    await page.setOfflineMode(true);
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await page.waitForSelector('[data-testid="offline-banner"]', { timeout: 15000 });
    await waitForText('Crack the eggs into the sauce.');
    await shot('07-offline-cooking');
    await page.setOfflineMode(false);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await page.waitForFunction(() => !document.querySelector('[data-testid="offline-banner"]'), { timeout: 15000 });
  });

  await step('the favorites tab lists the starred recipe', async () => {
    await clickText('Exit cooking mode');
    await waitForText('Start cooking');
    await page.goto(`${APP}/favorites`, { waitUntil: 'networkidle0' });
    await waitForText('Shakshuka');
    await shot('08-favorites');
  });

  await step('switching tabs shows one tab at a time (hidden tabs must not show through)', async () => {
    await page.goto(APP, { waitUntil: 'networkidle0' });
    await page.waitForSelector('[data-testid="library-add-recipe"]', { visible: true, timeout: 10000 });
    // Only the focused tab may be painted: everything else is display:none, not just pushed behind.
    const paintedScreens = () =>
      page.evaluate(() =>
        ['library-add-recipe', 'search-input', 'favorites-screen']
          .map((id) => [id, document.querySelector(`[data-testid="${id}"]`)])
          .filter(([, node]) => node && node.getClientRects().length > 0)
          .map(([id]) => id)
      );
    for (const [tab, expected] of [['Search', 'search-input'], ['Favorites', 'favorites-screen'], ['Library', 'library-add-recipe'], ['Favorites', 'favorites-screen'], ['Search', 'search-input']]) {
      await page.click(`a[href="${{ Library: '/', Search: '/search', Favorites: '/favorites' }[tab]}"]`);
      await new Promise((r) => setTimeout(r, 500));
      const painted = await paintedScreens();
      if (painted.length !== 1 || painted[0] !== expected) throw new Error(`after opening ${tab}, painted screens: ${painted.join(', ') || 'none'}`);
    }
    await shot('08b-tabs-switch');
  });

  await step('session survives a full reload (restored from storage)', async () => {
    await page.goto(APP, { waitUntil: 'networkidle0' });
    await page.waitForSelector('[aria-label="Open cookbook Grandma\'s Kitchen"]', { timeout: 15000 });
  });

  await step('the photo reminder after cooking adds the dish photo when you pick one', async () => {
    const { tables } = await mockLog();
    const recipe = tables.recipes.find((r) => r.title === 'Shakshuka');
    // Pretend the cooking finished 11 minutes ago, so the reminder is due now.
    await page.evaluate((r) => {
      localStorage.setItem('pinchandpage.photoReminder', JSON.stringify({ recipeId: r.id, recipeTitle: r.title, bookId: r.book_id, finishedAt: Date.now() - 11 * 60 * 1000 }));
    }, recipe);
    await page.goto(APP, { waitUntil: 'networkidle0' });
    await page.waitForSelector('[data-testid="photo-reminder"]', { visible: true, timeout: 15000 });
    await shot('07f-photo-reminder');
    const before = await recipePhotos('Shakshuka');
    const [chooser] = await Promise.all([page.waitForFileChooser({ timeout: 15000 }), clickTestId('photo-reminder-library')]);
    await chooser.accept([path.resolve('e2e/fixture-cover.png')]);
    await page.waitForFunction(() => !document.querySelector('[data-testid="photo-reminder"]'), { timeout: 20000 });
    await expectNewPhoto('Shakshuka', before);
    const left = await page.evaluate(() => localStorage.getItem('pinchandpage.photoReminder'));
    if (left && left !== 'null') throw new Error(`the reminder should be cleared after adding the photo: ${left}`);
  });

  await step('adding a photo in the recipe form saves it with the recipe', async () => {
    await page.goto(APP, { waitUntil: 'networkidle0' });
    await clickText("Open cookbook Grandma's Kitchen");
    await clickText('Shakshuka', { exact: false });
    await clickText('Edit recipe');
    const before = await recipePhotos('Shakshuka');
    const [chooser] = await Promise.all([page.waitForFileChooser({ timeout: 15000 }), clickTestId('media-pick-photo')]);
    await chooser.accept([path.resolve('e2e/fixture-cover.png')]);
    await new Promise((r) => setTimeout(r, 1500));
    await shot('09a-recipe-form-photo');
    await clickText('Save changes');
    await expectNewPhoto('Shakshuka', before);
    await page.goto(APP, { waitUntil: 'networkidle0' });
  });

  await step('editing a recipe saves the change', async () => {
    await clickText("Open cookbook Grandma's Kitchen");
    await clickText('Shakshuka', { exact: false });
    await clickText('Edit recipe');
    await typeInto("e.g., Mom's Beef Bourguignon", 'Green Shakshuka');

    // Each ingredient shows its step; "4 eggs" is found in step 2 by the text. Move it to step 3.
    await page.waitForSelector('[data-testid="ingredient-step-0"]', { visible: true, timeout: 10000 });
    const chip = await page.$eval('[data-testid="ingredient-step-0"]', (el) => el.textContent);
    if (chip !== 'Step 2') throw new Error(`"4 eggs" should show step 2, shows "${chip}"`);
    await clickTestId('ingredient-step-0');
    await clickTestId('ingredient-step-0-step-3');
    await page.waitForFunction(() => document.querySelector('[data-testid="ingredient-step-0"]')?.textContent === 'Step 3', { timeout: 5000 });
    await shot('09b-ingredient-steps');

    await clickText('Save changes');
    await waitForText('Green Shakshuka');
    const { tables } = await mockLog();
    const saved = tables.recipes.find((r) => r.title === 'Green Shakshuka');
    if (!Array.isArray(saved.ingredient_steps) || saved.ingredient_steps[0] !== 3) {
      throw new Error(`ingredient step not saved: ${JSON.stringify(saved.ingredient_steps)}`);
    }
  });

  await step('deleting a recipe asks first, then removes it', async () => {
    await clickText('Delete recipe');
    await waitForText('Add the first recipe');
    const { tables } = await mockLog();
    if (tables.recipes.length !== 0) throw new Error('recipe still in database');
  });

  await step('importing from a link opens a review screen, then saves', async () => {
    await page.goto(APP, { waitUntil: 'networkidle0' });
    await clickTestId('library-add-recipe');
    await clickTestId('import-choice-link');
    await typeInto('https://', 'https://example.com/menemen');
    await clickText('Import recipe');
    await waitForText('Review and save');
    await waitForText('Source: example.com');
    await shot('10-import-review-link');
    await clickText('Save to cookbook');
    await waitForText('Start cooking');
    await waitForText('Imported Menemen');
    const { tables, log } = await mockLog();
    const saved = tables.recipes.find((r) => r.title === 'Imported Menemen');
    if (!saved || saved.source_type !== 'link' || saved.source_url !== 'https://example.com/menemen') {
      throw new Error(`source not stored: ${JSON.stringify(saved)}`);
    }
    if (!log.some((e) => e.op === 'function' && e.name === 'import-link')) throw new Error('import-link not called');
  });

  await step('a page without a recipe offers typing it in, and discarding asks first', async () => {
    await page.goto(`${APP}/import/link`, { waitUntil: 'networkidle0' });
    await typeInto('https://', 'https://example.com/no-recipe');
    await clickText('Import recipe');
    await waitForText('find a recipe on that page');
    await clickText('Type it in instead');
    await waitForText('Write a recipe');
    await clickText('Cancel');
    await waitForNoText('Write a recipe');
  });

  await step('importing from photos: upload to import-temp, review flagged fields, save', async () => {
    await page.goto(`${APP}/import/photo`, { waitUntil: 'networkidle0' });
    const [chooser] = await Promise.all([page.waitForFileChooser({ timeout: 15000 }), clickText('Choose photos')]);
    await chooser.accept([path.resolve('e2e/fixture-cover.png')]);
    await waitForText('Page 1');
    await clickText('Read recipe');
    await waitForText('Review and save', 30000);
    await waitForText('hard to read');
    await shot('11-import-review-photo');
    await clickText('Save to cookbook');
    await waitForText('Start cooking');
    const { log, objects, tables } = await mockLog();
    if (!log.some((e) => e.op === 'upload' && e.bucket === 'import-temp')) throw new Error('photo not uploaded to import-temp');
    if (objects.some((key) => key.startsWith('import-temp/'))) throw new Error('import photos were not cleaned up');
    if (tables.recipes.find((r) => r.title.includes('Rugelach'))?.source_type !== 'photo') throw new Error('photo source not stored');
  });

  await step('many photos at once: read in the background, progress button, then check each recipe', async () => {
    await page.goto(APP, { waitUntil: 'networkidle0' });
    await clickTestId('library-add-recipe');
    await clickTestId('import-choice-many');
    await waitForText('Many recipes at once');
    const photo = path.resolve('e2e/fixture-cover.png');
    const [chooser] = await Promise.all([page.waitForFileChooser({ timeout: 15000 }), clickTestId('bulk-choose')]);
    await chooser.accept([photo, photo, photo]);
    await waitForText('3 of 100 photos chosen');
    await page.click('[data-testid^="book-picker-"]');
    await shot('12a-bulk-choose');
    await clickTestId('bulk-start');
    // Back on the Library, the button fills as the server reads the photos.
    await page.waitForSelector('[data-testid="bulk-import-running"]', { visible: true, timeout: 20000 });
    await shot('12b-bulk-running');
    await page.waitForSelector('[data-testid="bulk-import-done"]', { visible: true, timeout: 40000 });
    await waitForText('2 recipes added');
    await waitForText('1 photo had no recipe');
    await shot('12c-bulk-done');
    await clickTestId('bulk-import-open');
    await waitForText('Photo recipe 1', 15000);
    if ((await page.$$('[data-testid^="recipe-needs-review-"]')).length !== 2) throw new Error('both new recipes should say "Check me"');
    await new Promise((resolve) => setTimeout(resolve, 800)); // let the list settle after refreshing
    await clickText('Photo recipe 1', { exact: false });
    await page.waitForSelector('[data-testid="review-banner"]', { visible: true, timeout: 10000 });
    await shot('12d-review-banner');
    await clickTestId('review-confirm');
    await page.waitForFunction(() => !document.querySelector('[data-testid="review-banner"]'), { timeout: 10000 });
    const { tables, objects } = await mockLog();
    const checked = tables.recipes.find((r) => r.title === 'Photo recipe 1');
    if (checked?.needs_review !== false) throw new Error('"Looks right" did not clear needs_review');
    if (objects.some((key) => key.includes('/bulk/'))) throw new Error('bulk photos were not cleaned up');
    if (tables.import_batches.some((b) => !b.seen_at)) throw new Error('opening a finished batch should hide its button');
    await page.goto(APP, { waitUntil: 'networkidle0' });
    if (await page.$('[data-testid^="bulk-import-"]')) throw new Error('the finished button is still on the Library');
  });

  await step('pasting a whole recipe splits it into a draft for review', async () => {
    await page.goto(APP, { waitUntil: 'networkidle0' });
    await clickTestId('library-add-recipe');
    await clickTestId('import-choice-text');
    await page.waitForSelector('[data-testid="import-text-input"]', { visible: true });
    await page.type('[data-testid="import-text-input"]', 'Banana Bread\nIngredients\n3 bananas\n2 cups flour\nMethod\nMash and bake 55 minutes.');
    await clickTestId('import-text-submit');
    await waitForText('Split from the text you pasted. Check that each line landed in the right place.');
    await page.waitForFunction(() => [...document.querySelectorAll('input, textarea')].some((el) => el.value === 'Banana Bread'), { timeout: 10000 });
    await shot('12b-pasted-text-review');
    const { log } = await mockLog();
    if (!log.some((e) => e.op === 'function' && e.name === 'import-text' && String(e.body.text).includes('3 bananas'))) {
      throw new Error('import-text was not called with the pasted text');
    }
  });

  await step('a saved video is uploaded, read and cleaned up', async () => {
    await page.goto(APP, { waitUntil: 'networkidle0' });
    await clickTestId('library-add-recipe');
    await shot('12c-import-chooser');
    await clickTestId('import-choice-video');
    const [chooser] = await Promise.all([
      page.waitForFileChooser({ timeout: 15000 }),
      clickTestId('import-video-library'),
    ]);
    await chooser.accept([path.resolve('e2e/fixture-video.mp4')]);
    await page.waitForSelector('[data-testid="import-video-picked"]', { timeout: 15000 });
    await shot('12d-import-video');
    await clickTestId('import-video-submit');
    await waitForText('Read from the video — what was said and shown. Check the amounts before saving.');
    await page.waitForFunction(() => [...document.querySelectorAll('input, textarea')].some((el) => el.value === 'Spoken Pasta'), { timeout: 15000 });
    const { log, objects } = await mockLog();
    const upload = log.find((e) => e.op === 'upload' && e.bucket === 'import-temp' && /^video\//.test(e.type));
    if (!upload) throw new Error('video was not uploaded to import-temp');
    if (objects.some((key) => key === `import-temp/${upload.path}`)) throw new Error('uploaded video was not removed');
  });

  await step('search finds recipes by title and by ingredient', async () => {
    await page.goto(`${APP}/search`, { waitUntil: 'networkidle0' });
    await typeInto('e.g. lemon, lasagna, cardamom', 'cream cheese');
    await waitForText('Uses: 200g cream cheese');
    await shot('12-search');
    await page.click('[placeholder="e.g. lemon, lasagna, cardamom"]', { clickCount: 3 });
    await page.type('[placeholder="e.g. lemon, lasagna, cardamom"]', 'menemen');
    await waitForText('Imported Menemen');
    await waitForText('1 recipe');
    const { log } = await mockLog();
    if (!log.some((e) => e.op === 'rpc' && e.fn === 'search_recipes')) throw new Error('search RPC not used');
  });

  await step('tag filters find recipes by tag alone', async () => {
    await page.goto(`${APP}/search`, { waitUntil: 'networkidle0' });
    await clickTestId('search-more-filters');
    await clickTestId('search-filter-vegetarian');
    await waitForText('Imported Menemen');
    await shot('13-tag-filter');
    const { log } = await mockLog();
    if (!log.some((e) => e.op === 'rpc' && (e.tags || []).includes('vegetarian'))) throw new Error('tag filter not sent');
  });

  await step('a cookbook shows its recipes as a contents page, colored squares, and a book you page through', async () => {
    await page.goto(APP, { waitUntil: 'networkidle0' });
    await clickText("Open cookbook Grandma's Kitchen");
    await page.waitForSelector('[data-testid="recipe-view-contents"]', { timeout: 15000 });

    // Contents: titles with page numbers, in the order they were added.
    await clickTestId('recipe-view-contents');
    await page.waitForSelector('[data-testid="book-contents"] [data-testid="contents-entry-0"]', { timeout: 5000 });
    await waitForText('Contents');
    await shot('13b-book-contents');

    // Squares: press and hold one to color it.
    await clickTestId('recipe-view-squares');
    await page.waitForSelector('[data-testid="recipe-squares"]', { timeout: 5000 });
    const square = await page.$('[data-testid^="recipe-square-"]');
    const box = await square.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await new Promise((r) => setTimeout(r, 800));
    await page.mouse.up();
    await page.waitForSelector('[data-testid="tile-color-sheet"]', { visible: true, timeout: 5000 });
    await shot('13c-square-color');
    await clickTestId('tile-color-2');
    await page.waitForFunction(() => !document.querySelector('[data-testid="tile-color-sheet"]'), { timeout: 5000 });
    let { tables } = await mockLog();
    if (!tables.recipes.some((r) => r.tile_color === '#234A3A')) throw new Error('square color not saved');
    await shot('13d-book-squares');

    // The book: cover, contents, then one recipe per page.
    await clickTestId('book-read');
    await page.waitForSelector('[data-testid="reader-cover"]', { timeout: 15000 });
    await shot('13e-reader-cover');
    await clickTestId('reader-next');
    await new Promise((r) => setTimeout(r, 700));
    await clickTestId('reader-next');
    await page.waitForFunction(
      () => /^1 of \d+$/.test(document.querySelector('[data-testid="reader-page-number"]')?.textContent ?? ''),
      { timeout: 5000 }
    );
    await new Promise((r) => setTimeout(r, 500));
    await shot('13f-reader-recipe');
    // The page number sits at the bottom center of the page; open/cook are small circles at the top.
    const layout = await page.evaluate(() => {
      const box = (id) => document.querySelector(`[data-testid="${id}"]`)?.getBoundingClientRect();
      const sheet = box('reader-page');
      const folios = [...document.querySelectorAll('[data-testid="reader-folio"]')].map((el) => el.getBoundingClientRect());
      const folio = folios.find((r) => r.width > 0 && Math.abs(r.left + r.width / 2 - (sheet.left + sheet.width / 2)) < 40) ?? folios[0];
      const eye = [...document.querySelectorAll('[data-testid="reader-open-recipe"]')].map((el) => el.getBoundingClientRect()).find((r) => r.width > 0);
      return {
        centerOff: Math.abs(folio.left + folio.width / 2 - (sheet.left + sheet.width / 2)),
        bottomGap: sheet.bottom - folio.bottom,
        eyeTop: eye.top - sheet.top,
        eyeSize: eye.width,
      };
    });
    if (layout.centerOff > 4 || layout.bottomGap > 30 || layout.eyeTop > 20 || layout.eyeSize > 40) {
      throw new Error(`reader page layout: ${JSON.stringify(layout)}`);
    }

    // Swipe towards the spine to turn forward.
    const stage = await (await page.$('[data-testid="reader-page"]')).boundingBox();
    await page.mouse.move(stage.x + stage.width * 0.85, stage.y + stage.height * 0.5);
    await page.mouse.down();
    for (let i = 1; i <= 12; i += 1) {
      await page.mouse.move(stage.x + stage.width * (0.85 - i * 0.06), stage.y + stage.height * 0.5);
      await new Promise((r) => setTimeout(r, 16));
    }
    await page.mouse.up();
    await page.waitForFunction(
      () => /^2 of \d+$/.test(document.querySelector('[data-testid="reader-page-number"]')?.textContent ?? ''),
      { timeout: 5000 }
    );
    await clickTestId('reader-previous');
    await page.waitForFunction(
      () => /^1 of \d+$/.test(document.querySelector('[data-testid="reader-page-number"]')?.textContent ?? ''),
      { timeout: 5000 }
    );
    // Back to the contents, then to the cover: the cover must be the same element
    // it was while folded away, not rebuilt (rebuilding it flashed its color).
    await clickTestId('reader-previous');
    await page.waitForSelector('[data-testid="reader-cover"]', { timeout: 5000 }); // folded away behind the contents
    await new Promise((r) => setTimeout(r, 300));
    await page.evaluate(() => {
      document.querySelector('[data-testid="reader-cover"]').__keptCover = true;
    });
    await clickTestId('reader-previous');
    await new Promise((r) => setTimeout(r, 900));
    const kept = await page.evaluate(() => document.querySelector('[data-testid="reader-cover"]')?.__keptCover === true);
    if (!kept) throw new Error('the cover was rebuilt when turning back to it');

    // Bookmarks: leave a ribbon on recipe page 2 in a chosen color; the book reopens there.
    await clickTestId('reader-next');
    await new Promise((r) => setTimeout(r, 600));
    await clickTestId('reader-next');
    await new Promise((r) => setTimeout(r, 600));
    await clickTestId('reader-next');
    await page.waitForFunction(
      () => /^2 of \d+$/.test(document.querySelector('[data-testid="reader-page-number"]')?.textContent ?? ''),
      { timeout: 5000 }
    );
    await clickTestId('reader-bookmark-button');
    await page.waitForSelector('[data-testid="bookmark-panel"]', { visible: true, timeout: 5000 });
    await clickTestId('bookmark-color-#3D7A5B');
    await page.waitForFunction(() => !document.querySelector('[data-testid="bookmark-panel"]'), { timeout: 5000 });
    ({ tables } = await mockLog());
    const marked = tables.books.find((b) => b.bookmark);
    if (!marked || marked.bookmark.color !== '#3D7A5B') throw new Error(`bookmark not saved: ${JSON.stringify(marked?.bookmark)}`);
    await page.waitForSelector('[data-testid="reader-page"] [data-testid="bookmark-ribbon"]', { visible: true, timeout: 5000 });
    await shot('13g-reader-bookmark');
    await clickTestId('reader-close');
    await page.waitForSelector('[data-testid="recipe-view-list"]', { timeout: 10000 });
    await clickTestId('book-read');
    await page.waitForFunction(
      () => /^2 of \d+$/.test(document.querySelector('[data-testid="reader-page-number"]')?.textContent ?? ''),
      { timeout: 10000 }
    );
    await clickTestId('reader-bookmark-button');
    await clickTestId('bookmark-remove');
    await page.waitForFunction(() => !document.querySelector('[data-testid="reader-page"] [data-testid="bookmark-ribbon"]'), { timeout: 5000 });
    await clickTestId('reader-close');
    await page.waitForSelector('[data-testid="recipe-view-list"]', { timeout: 10000 });
    await clickTestId('recipe-view-list');
  });

  await step('sharing a cookbook makes a link, and opening it adds a copy with its recipes', async () => {
    await page.goto(APP, { waitUntil: 'networkidle0' });
    await clickText("Open cookbook Grandma's Kitchen");
    await page.waitForSelector('[data-testid="share-book"]', { timeout: 15000 });
    await page.evaluate(() => { delete navigator.share; });
    await clickTestId('share-book');
    let link;
    for (let i = 0; i < 30 && !link; i++) {
      ({ tables: { share_links: [link] } } = await mockLog());
      if (!link) await new Promise((r) => setTimeout(r, 200));
    }
    if (!link || !/^[0-9a-f]{40}$/.test(link.token)) throw new Error(`no share link: ${JSON.stringify(link)}`);
    const before = (await mockLog()).tables.books.length;
    await page.goto(`${APP}/share/${link.token}`, { waitUntil: 'networkidle0' });
    await page.waitForSelector('[data-testid="shared-preview"]', { visible: true, timeout: 15000 });
    await waitForText("Grandma's Kitchen");
    await shot('13h-shared-book');
    await clickTestId('shared-add');
    await page.waitForFunction((n) => !location.pathname.includes('/share/'), { timeout: 15000 }, before);
    const { tables } = await mockLog();
    if (tables.books.length !== before + 1) throw new Error('the shared cookbook was not copied');
    const copy = tables.books[tables.books.length - 1];
    if (!tables.recipes.some((r) => r.book_id === copy.id && r.source_type === 'shared')) throw new Error('recipes not copied');
    // Pasting the link into "From a link" opens the same preview.
    await page.goto(APP, { waitUntil: 'networkidle0' });
    await clickTestId('library-add-recipe');
    await clickTestId('import-choice-link');
    await typeInto('https://', `https://pinch-and-page.netlify.app/share/${link.token}`);
    await clickText('Import recipe');
    await page.waitForSelector('[data-testid="shared-preview"]', { visible: true, timeout: 15000 });
    await page.goto(`${APP}/share/${'0'.repeat(40)}`, { waitUntil: 'networkidle0' });
    await page.waitForSelector('[data-testid="shared-error"]', { visible: true, timeout: 15000 });
  });

  await step('the menu button opens the side menu with the profile, and renames the account', async () => {
    await page.goto(APP, { waitUntil: 'networkidle0' });
    await clickTestId('menu-open');
    await page.waitForSelector('[data-testid="profile-bookplate"]', { visible: true, timeout: 5000 });
    await waitForText('View');
    await new Promise((r) => setTimeout(r, 400)); // let the slide finish
    await shot('14-side-menu');

    // View: language, dark mode, colors, font and text size live together.
    await clickTestId('menu-settings');
    await page.waitForSelector('[data-testid="color-wheel"]', { visible: true, timeout: 5000 });
    for (const id of ['language-dropdown', 'appearance-dark', 'theme-olive', 'font-classic', 'text-size-large']) {
      await page.waitForSelector(`[data-testid="${id}"]`, { timeout: 5000 });
    }
    // Any color on the wheel themes the whole app; the redrawn menu stays on View.
    await page.$eval('[data-testid="color-wheel"]', (el) => el.scrollIntoView());
    const dot = await page.$eval('[data-testid^="wheel-"]', (el) => el.dataset.testid);
    await clickTestId(dot);
    await page.waitForFunction(() => getComputedStyle(document.body).backgroundColor !== 'rgb(245, 245, 242)', { timeout: 5000 });
    await page.waitForSelector(`[data-testid="side-menu"] [data-testid="${dot}"][aria-checked="true"], [data-testid="side-menu"] [data-testid="${dot}"][aria-selected="true"]`, { timeout: 5000 });
    await new Promise((r) => setTimeout(r, 500));
    await shot('14b-color-wheel');
    // Text size grows the app's text, and goes back.
    const titleSize = () => page.$eval('[data-testid="settings-panel"] [role="heading"]', (el) => parseFloat(getComputedStyle(el).fontSize));
    const before = await titleSize();
    await clickTestId('text-size-larger');
    await page.waitForFunction((size) => parseFloat(getComputedStyle(document.querySelector('[data-testid="settings-panel"] [role="heading"]')).fontSize) > size, { timeout: 5000 }, before);
    await clickTestId('text-size-normal');
    // Back to the default sapphire theme.
    await clickTestId('theme-sapphire');
    await page.waitForFunction(() => getComputedStyle(document.body).backgroundColor === 'rgb(245, 245, 242)', { timeout: 5000 });
    await page.waitForSelector('[data-testid="side-menu"] [data-testid="settings-back"]', { visible: true, timeout: 5000 });
    await clickTestId('settings-back');
    await page.waitForSelector('[data-testid="side-menu"] [data-testid="profile-edit-name"]', { visible: true, timeout: 5000 });
    await new Promise((r) => setTimeout(r, 500));
    await clickTestId('profile-edit-name');
    await page.$eval('[data-testid="profile-name-input"]', (el) => el.select());
    await page.type('[data-testid="profile-name-input"]', 'Nofar');
    await clickTestId('profile-name-save');
    await page.waitForFunction(
      () => document.querySelector('[data-testid="profile-name"]')?.textContent === 'Nofar',
      { timeout: 10000 }
    );
    await clickTestId('menu-close');
    await page.waitForFunction(() => !document.querySelector('[data-testid="side-menu"]'), { timeout: 5000 });
  });

  await step('View opens the settings, and the language drop-down switches to Hebrew right-to-left and back', async () => {
    await page.goto(APP, { waitUntil: 'networkidle0' });
    await clickTestId('menu-open');
    await clickTestId('menu-settings');
    await clickTestId('language-dropdown');
    await shot('15-language-dropdown');
    await clickTestId('language-option-he');
    await waitForText('בעברית האפליקציה מוצגת מימין לשמאל.');
    const layout = await page.evaluate(() => {
      const panel = document.querySelector('[data-testid="side-menu"]').getBoundingClientRect();
      return { dir: document.documentElement.dir, panelRight: Math.round(panel.right), width: window.innerWidth };
    });
    if (layout.dir !== 'rtl') throw new Error(`expected rtl, got ${layout.dir}`);
    await new Promise((r) => setTimeout(r, 400)); // let the panel settle on its new side
    const panelLeft = await page.evaluate(() => Math.round(document.querySelector('[data-testid="side-menu"]').getBoundingClientRect().left));
    if (panelLeft <= 0) throw new Error(`menu should sit on the right in Hebrew (left=${panelLeft})`);
    await shot('16-settings-hebrew');
    // Dark mode: the whole app redraws in the night palette, then back to following the phone.
    await clickTestId('appearance-dark');
    await page.waitForFunction(() => getComputedStyle(document.body).backgroundColor === 'rgb(17, 19, 26)', { timeout: 5000 });
    // The redrawn app opens the menu on Settings again.
    await page.waitForSelector('[data-testid="side-menu"] [data-testid="appearance-dark"]', { visible: true, timeout: 5000 });
    await new Promise((r) => setTimeout(r, 500));
    await shot('16c-settings-dark');
    await page.goto(APP, { waitUntil: 'networkidle0' });
    await page.waitForSelector('[data-testid="books-grid"]', { timeout: 15000 });
    await shot('16b-library-dark');
    await clickTestId('menu-open');
    await clickTestId('menu-settings');
    await clickTestId('appearance-system');
    await page.waitForFunction(() => getComputedStyle(document.body).backgroundColor === 'rgb(245, 245, 242)', { timeout: 5000 });
    await clickTestId('settings-back');
    await waitForText('תצוגה');
    await waitForText('שפה, צבעים, טקסט');
    await shot('17-side-menu-hebrew');
    await page.goto(APP, { waitUntil: 'networkidle0' });
    await waitForText('ספרי המתכונים שלך'); // the choice is remembered across pages
    await shot('18-library-hebrew');

    // The book reader in Hebrew: the spine is on the right, so swiping right turns forward.
    const grandma = (await mockLog()).tables.books.find((b) => b.title === "Grandma's Kitchen").id;
    await page.goto(`${APP}/read/${grandma}?page=1`, { waitUntil: 'networkidle0' });
    await page.waitForFunction(
      () => /^1 מתוך \d+$/.test(document.querySelector('[data-testid="reader-page-number"]')?.textContent ?? ''),
      { timeout: 15000 }
    );
    const stage = await (await page.$('[data-testid="reader-page"]')).boundingBox();
    await page.mouse.move(stage.x + stage.width * 0.15, stage.y + stage.height * 0.5);
    await page.mouse.down();
    for (let i = 1; i <= 12; i += 1) {
      await page.mouse.move(stage.x + stage.width * (0.15 + i * 0.06), stage.y + stage.height * 0.5);
      await new Promise((r) => setTimeout(r, 16));
    }
    await page.mouse.up();
    await page.waitForFunction(
      () => /^2 מתוך \d+$/.test(document.querySelector('[data-testid="reader-page-number"]')?.textContent ?? ''),
      { timeout: 5000 }
    );
    await new Promise((r) => setTimeout(r, 400));
    await shot('18b-reader-hebrew');
    await page.goto(APP, { waitUntil: 'networkidle0' });
    await clickTestId('menu-open');
    await clickTestId('menu-settings');
    await clickTestId('language-dropdown');
    await clickTestId('language-option-en');
    await waitForText('Hebrew shows the app right-to-left.');
    await clickTestId('menu-backdrop');
  });

  await step('deleting a cookbook asks first, then empties the shelves', async () => {
    // The sharing step added a copy of this cookbook, so there are two to delete.
    for (let copy = 0; copy < 2; copy++) {
      await page.goto(APP, { waitUntil: 'networkidle0' });
      await clickText("Open cookbook Grandma's Kitchen");
      await clickText('Delete cookbook');
      await page.waitForFunction(() => !location.pathname.startsWith('/books/'), { timeout: 15000 });
    }
    await waitForText('No cookbooks yet');
    await shot('09-after-delete');
  });

  await step('a second account cannot see the first account\'s data', async () => {
    const owner = await page.evaluate(async (mock) => {
      const login = await fetch(`${mock}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        body: JSON.stringify({ email: 'tester@pinchandpage.test', password: 'correct-horse' }),
      }).then((r) => r.json());
      const other = await fetch(`${mock}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        body: JSON.stringify({ email: 'other@pinchandpage.test', password: 'battery-staple' }),
      }).then((r) => r.json());
      const auth = (t) => ({ Authorization: `Bearer ${t}`, 'Content-Type': 'application/json', Prefer: 'return=representation' });
      const [book] = await fetch(`${mock}/rest/v1/books`, {
        method: 'POST',
        headers: auth(login.access_token),
        body: JSON.stringify({ title: 'Private', owner_id: login.user.id }),
      }).then((r) => r.json());
      const seen = await fetch(`${mock}/rest/v1/books?select=*`, { headers: auth(other.access_token) }).then((r) => r.json());
      const hijack = await fetch(`${mock}/rest/v1/books`, {
        method: 'POST',
        headers: auth(other.access_token),
        body: JSON.stringify({ title: 'Hijack', owner_id: login.user.id }),
      });
      const upload = await fetch(`${mock}/storage/v1/object/covers/${login.user.id}/x.png`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${other.access_token}`, 'Content-Type': 'image/png' },
        body: 'x',
      });
      return { bookId: book.id, seen: seen.length, hijack: hijack.status, upload: upload.status };
    }, MOCK);
    if (owner.seen !== 0 || owner.hijack !== 403 || owner.upload === 200) {
      throw new Error(`isolation broken: ${JSON.stringify(owner)}`);
    }
  });

  await step('signing out returns to the sign-in screen', async () => {
    await page.goto(APP, { waitUntil: 'networkidle0' });
    await clickTestId('menu-open');
    await clickTestId('profile-sign-out');
    await waitForText('Sign in to open your cookbooks.');
  });

  await step('deleting an account asks for a second confirmation, then removes everything', async () => {
    await typeInto('you@example.com', 'other@pinchandpage.test');
    await typeInto('••••••••', 'battery-staple');
    await clickText('Sign in');
    await waitForText('No cookbooks yet');
    await clickTestId('menu-open');
    await clickTestId('profile-delete-account');
    await waitForText("It can't be undone.");
    await shot('19-delete-confirm');
    await clickTestId('profile-delete-final');
    await waitForText('Sign in to open your cookbooks.');
    const { log, tables } = await mockLog();
    if (!log.some((e) => e.op === 'function' && e.name === 'delete-account' && e.body.confirm === true)) {
      throw new Error('delete-account was not called with confirm');
    }
    if (tables.profiles.some((p) => p.username === 'other')) throw new Error('profile still exists');
    // The deleted account can no longer sign in.
    await typeInto('you@example.com', 'other@pinchandpage.test');
    await typeInto('••••••••', 'battery-staple');
    await clickText('Sign in');
    await waitForText('Incorrect email or password.');
  });

  const unexpected = consoleErrors.filter(
    (e) => !/Failed to load resource|ERR_INTERNET_DISCONNECTED|net::ERR|Invalid login credentials|Incorrect email/.test(e)
  );
  await step('registering a new account opens an empty library, and the same email cannot register twice', async () => {
    await page.goto(`${APP}/sign-up`, { waitUntil: 'networkidle0' });
    await typeInto('Julia Child', 'New Cook');
    await typeInto('you@example.com', 'newcook@pinchandpage.test');
    const passwords = await page.$$('[placeholder="••••••••"]');
    if (passwords.length !== 2) throw new Error(`expected a password and a confirm box, found ${passwords.length}`);
    await passwords[0].type('a-long-new-password');
    await passwords[1].type('a-long-new-password');
    await shot('01b-sign-up-filled');
    await clickText('Create account');
    await page.waitForFunction(() => location.pathname === '/', { timeout: 20000 });
    await waitForText('No cookbooks yet');
    const { tables } = await mockLog();
    if (!tables.profiles.some((p) => p.username === 'New Cook')) throw new Error('the new account has no profile with its name');
    await shot('01c-signed-up');
    // Sign out, then try the same email again.
    await clickTestId('menu-open');
    await clickTestId('profile-sign-out');
    await waitForText('Sign in to open your cookbooks.');
    await page.goto(`${APP}/sign-up`, { waitUntil: 'networkidle0' });
    await typeInto('Julia Child', 'Someone Else');
    await typeInto('you@example.com', 'newcook@pinchandpage.test');
    const again = await page.$$('[placeholder="••••••••"]');
    await again[0].type('another-password-1');
    await again[1].type('another-password-1');
    await clickText('Create account');
    await waitForText('An account with this email already exists. Try signing in.');
  });

  await step('registering with email confirmation goes to sign-in with a check-your-email note and a resend button', async () => {
    const email = 'cook+confirm@pinchandpage.test';
    await page.goto(`${APP}/sign-up`, { waitUntil: 'networkidle0' });
    await typeInto('Julia Child', 'Confirm Cook');
    await typeInto('you@example.com', email);
    const boxes = await page.$$('[placeholder="••••••••"]');
    await boxes[0].type('a-long-new-password');
    await boxes[1].type('a-long-new-password');
    await clickText('Create account');
    // Back on sign-in at once, with the address filled in and the note showing.
    await page.waitForFunction(() => location.pathname === '/sign-in', { timeout: 15000 });
    await page.waitForSelector('[data-testid="confirm-email-notice"]', { visible: true, timeout: 10000 });
    await waitForText(`We sent a confirmation link to ${email}`);
    const filled = await page.$eval('[placeholder="you@example.com"]', (el) => el.value);
    if (filled !== email) throw new Error(`the email should be filled in, found "${filled}"`);
    const { log } = await mockLog();
    const sent = log.find((entry) => entry.op === 'confirmation-email' && entry.email === email);
    if (!sent) throw new Error('no confirmation email was requested');
    if (!/\/sign-in$/.test(sent.redirect ?? '')) throw new Error(`the email link should come back to sign-in, goes to ${sent.redirect}`);
    // The resend button waits a minute first (Supabase refuses sooner).
    await waitForText('Send again in');
    await shot('01d-check-your-email');
    // Signing in before confirming keeps the note instead of a dead end.
    await typeInto('••••••••', 'a-long-new-password');
    await clickText('Sign in');
    await page.waitForSelector('[data-testid="confirm-email-notice"]', { visible: true, timeout: 10000 });
    if (await page.evaluate(() => location.pathname !== '/sign-in')) throw new Error('an unconfirmed account must not get in');
    // After the link in the email is opened, the same sign-in works.
    await fetch(`${MOCK}/__confirm?email=${encodeURIComponent(email)}`);
    await clickText('Sign in');
    await page.waitForFunction(() => location.pathname === '/', { timeout: 20000 });
    await waitForText('No cookbooks yet');
    await clickTestId('menu-open');
    await clickTestId('profile-sign-out');
    await waitForText('Sign in to open your cookbooks.');
  });

  await step('no unexpected console errors', async () => {
    if (unexpected.length) throw new Error(unexpected.slice(0, 5).join('\n'));
  });
} catch {
  await shot('failure').catch(() => {});
} finally {
  await browser.close();
  fs.writeFileSync(path.join(SHOTS, 'results.json'), JSON.stringify({ results, consoleErrors }, null, 2));
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} steps passed`);
  process.exitCode = failed ? 1 : 0;
}
