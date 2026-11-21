// End-to-end walk through Phase 1 on the web build, against e2e/mock-supabase.mjs.
//
//   1. EXPO_PUBLIC_SUPABASE_URL=http://localhost:54329 EXPO_PUBLIC_SUPABASE_ANON_KEY=test \
//        npx expo export --platform web --output-dir dist-e2e
//   2. node e2e/mock-supabase.mjs & npx expo serve dist-e2e --port 8090 &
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

const shot = (name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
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
  await page.click(selector, { clickCount: 3 });
  await page.type(selector, value);
}

async function clickTestId(id) {
  const selector = `[data-testid="${id}"]`;
  await page.waitForSelector(selector, { visible: true, timeout: 15000 });
  await new Promise((r) => setTimeout(r, 200));
  await page.click(selector);
}

const mockLog = async () => (await fetch(`${MOCK}/__log`)).json();

try {
  await step('signed-out visitors are sent to sign-in', async () => {
    await page.goto(APP, { waitUntil: 'networkidle0' });
    await waitForText('Welcome back to your recipe collection.');
    await shot('01-sign-in');
  });

  await step('wrong password shows a readable error', async () => {
    await typeInto('librarian@archive.org', 'tester@pinchandpage.test');
    await typeInto('••••••••', 'wrong');
    await clickText('Sign In');
    await waitForText('Invalid login credentials');
  });

  await step('email sign-in opens the library with empty shelves', async () => {
    await typeInto('••••••••', 'correct-horse');
    await clickText('Sign In');
    await waitForText('Your Shelves Are Empty');
    await waitForText('CHIEF CURATOR');
    await shot('02-empty-library');
  });

  await step('creating a cookbook validates the title, then adds it to the grid', async () => {
    await clickText('+ New Book');
    await clickText('Create Book');
    await waitForText('Give this cookbook a title.');
    await typeInto('e.g., Sunday Suppers, Grandma\'s Desserts', "Grandma's Kitchen");
    await typeInto('Cherished family recipes passed down through generations.', 'Recipes from Haifa');

    const [chooser] = await Promise.all([
      page.waitForFileChooser({ timeout: 15000 }),
      clickText('Photo library'),
    ]);
    await chooser.accept([path.resolve('e2e/fixture-cover.png')]);
    await waitForText('Remove cover', 20000);

    await clickText('Create Book');
    await page.waitForSelector('[data-testid="books-grid"]', { timeout: 15000 });
    await waitForText("Grandma's Kitchen");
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

  await step('opening the cookbook shows its empty recipe index', async () => {
    await clickText("Open cookbook Grandma's Kitchen");
    await waitForText('Inscribe First Recipe');
  });

  await step('recipe form rejects missing fields with readable messages', async () => {
    await clickText('+ Add Recipe');
    await clickTestId('import-choice-manual');
    await waitForText('Write a Recipe');
    await clickText('Save to Cookbook');
    await waitForText('Give this recipe a title.');
    await waitForText('Add at least one ingredient.');
  });

  await step('a valid recipe is saved and listed', async () => {
    await typeInto("e.g., Mom's Beef Bourguignon", 'Shakshuka');
    await typeInto('e.g., 45 minutes', '25 minutes');
    await typeInto('2 lbs chuck beef, cubed', '4 eggs');
    await clickText('Add another ingredient line');
    const rows = await page.$$('[placeholder="2 lbs chuck beef, cubed"]');
    await rows[rows.length - 1].type('1 can crushed tomatoes');
    const instructions = await page.$('textarea');
    await instructions.type('Simmer the tomatoes with spices.\nCrack the eggs into the sauce.\nCover and cook 6 minutes.');
    await clickText('Easy');
    await clickText('Save to Cookbook');
    // Saving opens the new recipe straight away.
    await waitForText('Start Cooking');
    await shot('04-saved-recipe');
  });

  await step('recipe reader shows ingredients, method and badges', async () => {
    await waitForText('Start Cooking');
    const text = await bodyText();
    for (const expected of ['4 eggs', '1 can crushed tomatoes', 'Crack the eggs into the sauce.', '25 minutes']) {
      if (!text.includes(expected)) throw new Error(`missing "${expected}"`);
    }
    await shot('05-recipe-reader');
  });

  await step('favoriting updates the star and the database', async () => {
    await page.click('[data-testid="recipe-favorite"]');
    await page.waitForSelector('[aria-label="Remove from favorites"]', { timeout: 10000 });
    const { tables } = await mockLog();
    if (!tables.recipes[0]?.is_favorite) throw new Error('is_favorite not saved');
  });

  await step('cooking mode walks the steps one at a time', async () => {
    await clickText('Start Cooking');
    await waitForText('STEP 1 OF 3');
    await waitForText('Simmer the tomatoes with spices.');
    await shot('06-cooking-step-1');
    await clickText('Next');
    await waitForText('STEP 2 OF 3');
    await clickText('Next');
    await waitForText('STEP 3 OF 3');
    await waitForText('Finish');
    await clickText('Back');
    await waitForText('STEP 2 OF 3');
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
    await waitForText('Start Cooking');
    await page.goto(`${APP}/favorites`, { waitUntil: 'networkidle0' });
    await waitForText('Shakshuka');
    await shot('08-favorites');
  });

  await step('session survives a full reload (restored from storage)', async () => {
    await page.goto(APP, { waitUntil: 'networkidle0' });
    await waitForText("Grandma's Kitchen");
  });

  await step('editing a recipe saves the change', async () => {
    await clickText("Open cookbook Grandma's Kitchen");
    await clickText('Shakshuka', { exact: false });
    await clickText('Edit recipe');
    await typeInto("e.g., Mom's Beef Bourguignon", 'Green Shakshuka');
    await clickText('Save Changes');
    await waitForText('Green Shakshuka');
  });

  await step('deleting a recipe asks first, then removes it', async () => {
    await clickText('Delete recipe');
    await waitForText('Inscribe First Recipe');
    const { tables } = await mockLog();
    if (tables.recipes.length !== 0) throw new Error('recipe still in database');
  });

  await step('importing from a link opens a review screen, then saves', async () => {
    await page.goto(APP, { waitUntil: 'networkidle0' });
    await clickTestId('library-add-recipe');
    await clickTestId('import-choice-link');
    await typeInto('https://', 'https://example.com/menemen');
    await clickText('Import recipe');
    await waitForText('Review & Save');
    await waitForText('Source: example.com');
    await shot('10-import-review-link');
    await clickText('Save to Cookbook');
    await waitForText('Start Cooking');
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
    await waitForText('Write a Recipe');
    await clickText('Cancel');
    await waitForNoText('Write a Recipe');
  });

  await step('importing from photos: upload to import-temp, review flagged fields, save', async () => {
    await page.goto(`${APP}/import/photo`, { waitUntil: 'networkidle0' });
    const [chooser] = await Promise.all([page.waitForFileChooser({ timeout: 15000 }), clickText('Choose photos')]);
    await chooser.accept([path.resolve('e2e/fixture-cover.png')]);
    await waitForText('Page 1');
    await clickText('Read recipe');
    await waitForText('Review & Save', 30000);
    await waitForText('hard to read');
    await shot('11-import-review-photo');
    await clickText('Save to Cookbook');
    await waitForText('Start Cooking');
    const { log, objects, tables } = await mockLog();
    if (!log.some((e) => e.op === 'upload' && e.bucket === 'import-temp')) throw new Error('photo not uploaded to import-temp');
    if (objects.some((key) => key.startsWith('import-temp/'))) throw new Error('import photos were not cleaned up');
    if (tables.recipes.find((r) => r.title.includes('Rugelach'))?.source_type !== 'photo') throw new Error('photo source not stored');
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

  await step('deleting a cookbook asks first, then empties the shelves', async () => {
    await page.goto(APP, { waitUntil: 'networkidle0' });
    await clickText("Open cookbook Grandma's Kitchen");
    await clickText('Delete cookbook');
    await waitForText('Your Shelves Are Empty');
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
    await clickText('Sign Out');
    await waitForText('Welcome back to your recipe collection.');
  });

  const unexpected = consoleErrors.filter(
    (e) => !/Failed to load resource|ERR_INTERNET_DISCONNECTED|net::ERR|Invalid login credentials/.test(e)
  );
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
