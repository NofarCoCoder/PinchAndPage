// Hebrew right-to-left tour: opens every screen in Hebrew and reports text that
// isn't laid out right-to-left. Run against the same mock + web export as the
// smoke test (see web-smoke.mjs). Screenshots go to e2e/screenshots/rtl-*.png.
//
// A "problem" is visible Hebrew text whose computed direction is ltr, or whose
// alignment is left (text-align: left, or start in an ltr box). Text people
// wrote in English (recipe content shown with autoDirection) is allowed to be ltr.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const APP = process.env.APP_URL || 'http://localhost:8090';
const MOCK = process.env.MOCK_URL || 'http://localhost:54329';
const SHOTS = process.env.SHOTS_DIR || path.resolve('e2e/screenshots');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
// APPEARANCE=dark runs the same tour in dark mode (screenshots named dark-*).
const APPEARANCE = process.env.APPEARANCE || 'system';
// WIDTH=1280 runs it at computer width (screenshots named wide-*).
const WIDTH = Number(process.env.WIDTH || 430);
// LOOK='{"palette":"olive","font":"classic"}' runs it in another color theme and font
// (screenshots named look-*, or PREFIX=...).
const LOOK = process.env.LOOK || '';
const PREFIX = process.env.PREFIX || (LOOK ? 'look' : WIDTH > 600 ? 'wide' : APPEARANCE === 'dark' ? 'dark' : 'rtl');
fs.mkdirSync(SHOTS, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// --- Test data, in Hebrew, created straight through the mock's REST API.
const signup = await (
  await fetch(`${MOCK}/auth/v1/signup`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', apikey: 'test' },
    body: JSON.stringify({ email: `rtl-${Date.now()}@pinchandpage.test`, password: 'correct-horse', data: { display_name: 'נופר' } }),
  })
).json();
const session = signup.session ?? signup;
const uid = session.user.id;
const rest = async (table, row) => {
  const res = await fetch(`${MOCK}/rest/v1/${table}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      apikey: 'test',
      authorization: `Bearer ${session.access_token}`,
      prefer: 'return=representation',
    },
    body: JSON.stringify(row),
  });
  const body = await res.json();
  return Array.isArray(body) ? body[0] : body;
};
const book = await rest('books', {
  owner_id: uid,
  title: 'המטבח של סבתא',
  description: 'מתכונים מחיפה',
  cover_style: { font: 'classic', text: 'מאז 1962' },
});
await rest('books', { owner_id: uid, title: 'ארוחות ערב מהירות', is_favorite: true });
const recipe = await rest('recipes', {
  book_id: book.id,
  owner_id: uid,
  title: 'שקשוקה',
  ingredients: ['4 ביצים', '1 קופסת עגבניות מרוסקות', '1 כפית כמון', '2 כוסות חלב'],
  instructions: 'מבשלים את העגבניות עם התבלינים 10 דקות.\nשוברים את הביצים לתוך הרוטב.\nמכסים ומבשלים עד שהביצים מתייצבות.',
  prep_time: '25 דקות',
  difficulty: 'Easy',
  tags: ['vegetarian', 'gluten-free'],
  is_favorite: true,
});
await rest('recipes', {
  book_id: book.id,
  owner_id: uid,
  title: 'Grandma’s Rugelach',
  ingredients: ['2 cups flour', '200g cream cheese'],
  instructions: 'Make the dough and chill it.\nRoll, fill and bake at 180°C.',
  prep_time: '1h30',
  tile_color: '#6B2233',
});

// --- Browser, already signed in and in Hebrew.
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--lang=he-IL'] });
const page = await browser.newPage();
await page.setViewport({ width: WIDTH, height: WIDTH > 600 ? 800 : 932, deviceScaleFactor: 1 });
const storageKey = `sb-${new URL(MOCK).hostname.split('.')[0]}-auth-token`;
await page.evaluateOnNewDocument(
  (key, value, appearance, look) => {
    localStorage.setItem('pinchandpage.language', 'he');
    localStorage.setItem('pinchandpage.appearance', appearance);
    if (look) localStorage.setItem('pinchandpage.look', look);
    if (!localStorage.getItem('rtl-tour-signed-out')) localStorage.setItem(key, value);
  },
  storageKey,
  JSON.stringify(session),
  APPEARANCE,
  LOOK
);

const problems = [];
const visited = [];

/** Checks every visible piece of Hebrew text on the screen. */
async function audit(screen) {
  await sleep(500);
  const found = await page.evaluate(() => {
    const hebrew = /[֐-׿]/;
    const latinFirst = (text) => {
      const m = /[A-Za-z֐-׿]/.exec(text);
      return m && !hebrew.test(m[0]);
    };
    const out = [];
    const all = document.querySelectorAll('body *');
    for (const el of all) {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden' || style.opacity === '0') continue;
      const own =
        el.tagName === 'INPUT' || el.tagName === 'TEXTAREA'
          ? el.value || el.placeholder || ''
          : [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
      if (!own || !hebrew.test(own)) continue;
      // Content that starts in English is the person's own text: ltr is right for it.
      if (latinFirst(own)) continue;
      const dir = style.direction;
      const align = style.textAlign;
      const leftAligned = align === 'left' || (align === 'start' && dir === 'ltr');
      if (dir !== 'rtl' || leftAligned) {
        out.push({ text: own.slice(0, 60), dir, align, tag: el.tagName });
      }
    }
    return out;
  });
  visited.push(screen);
  for (const item of found) problems.push({ screen, ...item });
  await page.screenshot({ path: path.join(SHOTS, `${PREFIX}-${String(visited.length).padStart(2, '0')}-${screen}.png`) });
}

async function click(testID) {
  await page.waitForSelector(`[data-testid="${testID}"]`, { visible: true, timeout: 15000 });
  await sleep(250);
  await page.click(`[data-testid="${testID}"]`);
}
async function clickText(text) {
  const handle = await page.waitForFunction(
    (wanted) =>
      [...document.querySelectorAll('[role="button"],button,[tabindex="0"],a')].find(
        (n) => (n.getAttribute('aria-label') || '').includes(wanted) || (n.innerText || '').trim() === wanted
      ),
    { timeout: 15000 },
    text
  );
  await sleep(250);
  await handle.asElement().click();
}
const go = (route) => page.goto(`${APP}${route}`, { waitUntil: 'networkidle0' });

try {
  await go('/');
  await page.waitForFunction(() => document.body.innerText.includes('המטבח של סבתא'), { timeout: 20000 });
  await audit('library');
  await click('shelf-view-toggle');
  await audit('library-list');
  await click('shelf-view-toggle');
  await page.type('[data-testid="library-search"]', 'זזזז');
  await audit('library-no-matches');
  await click('library-search-clear');

  await click('menu-open');
  await audit('side-menu');
  await click('menu-settings');
  await audit('settings');
  await go('/');

  await clickText('+ ספר חדש').catch(() => clickText('ספר חדש'));
  await audit('new-cookbook');
  await go('/');

  await go(`/books/${book.id}`);
  await audit('book-list');
  await click('recipe-view-contents');
  await audit('book-contents');
  await click('recipe-view-squares');
  await audit('book-squares');
  await click('recipe-view-list');

  await go(`/read/${book.id}`);
  await audit('reader-cover');
  await go(`/read/${book.id}?page=1`);
  await audit('reader-recipe');
  await go(`/read/${book.id}?page=0`);

  await go(`/recipes/${recipe.id}`);
  await audit('recipe');

  // The printed page of a Hebrew recipe is right-to-left with Hebrew labels.
  await page.evaluate(() => {
    window.__printed = [];
    const append = document.body.appendChild.bind(document.body);
    document.body.appendChild = (node) => {
      if (node.tagName === 'IFRAME' && node.srcdoc) window.__printed.push(node.srcdoc);
      return append(node);
    };
  });
  await click('recipe-export-print');
  await page.waitForFunction(() => window.__printed.length > 0, { timeout: 10000 });
  const printed = await page.evaluate(() => window.__printed[0]);
  for (const expected of ['dir="rtl"', 'מצרכים', 'אופן ההכנה', 'מתוך המטבח של סבתא', '4 ביצים']) {
    if (!printed.includes(expected)) problems.push({ screen: 'print', text: `printed page is missing "${expected}"` });
  }
  const sheet = await browser.newPage();
  await sheet.setContent(printed, { waitUntil: 'networkidle0' }).catch(() => undefined);
  await sheet.pdf({ path: path.join(SHOTS, 'recipe-print-he.pdf'), format: 'A4', printBackground: true });
  await sheet.setViewport({ width: 794, height: 1123 });
  await sheet.screenshot({ path: path.join(SHOTS, 'rtl-print-he.png') });
  await sheet.close();
  await click('recipe-ingredient-info-3');
  await audit('ingredient-sheet');
  await page.keyboard.press('Escape');
  await sleep(500);
  await click('recipe-edit');
  await sleep(1200); // let the editor finish sliding in
  // Nothing in the editor may be wider than the editor itself.
  const overflow = await page.evaluate(() => {
    const input = [...document.querySelectorAll('input')].find((el) => el.value === 'שקשוקה');
    let e = input;
    for (let i = 0; e && i < 6; i++, e = e.parentElement) if (e.scrollWidth > e.clientWidth + 1) return e.scrollWidth - e.clientWidth;
    return 0;
  });
  if (overflow) problems.push({ screen: 'recipe-editor-time', text: `the editor is ${overflow}px wider than its card` });
  await click('recipe-time-unit');
  await audit('recipe-editor-time');
  await go(`/cook/${recipe.id}`);
  await audit('cook-intro');
  await click('cook-start');
  await audit('cook-step');
  await click('cook-next');
  await click('cook-next');
  await click('cook-next');
  await audit('cook-finished');

  await go('/import');
  await audit('import');
  for (const route of ['/import/link', '/import/text', '/import/photo', '/import/many', '/import/video']) {
    await go(route);
    await audit(route.replace('/import/', 'import-'));
  }

  await go('/search');
  await page.type('input', 'שקשוקה');
  await sleep(800);
  await audit('search');
  await go('/favorites');
  await audit('favorites');

  // Signed out: sign-in and sign-up.
  await page.evaluate((key) => {
    localStorage.setItem('rtl-tour-signed-out', '1');
    localStorage.removeItem(key);
  }, storageKey);
  await go('/sign-in');
  await audit('sign-in');
  await go('/sign-up');
  await audit('sign-up');
} catch (error) {
  await page.screenshot({ path: path.join(SHOTS, 'rtl-failure.png') });
  console.error(`tour stopped after ${visited.at(-1) ?? 'start'}: ${error.message}`);
  problems.push({ screen: 'tour', text: error.message });
}

await browser.close();
fs.writeFileSync(path.join(SHOTS, 'rtl-report.json'), JSON.stringify({ visited, problems }, null, 2));
console.log(`visited ${visited.length} screens; ${problems.length} right-to-left problems`);
for (const p of problems) console.log(`  [${p.screen}] ${p.tag ?? ''} dir=${p.dir} align=${p.align}: ${p.text}`);
process.exit(problems.length ? 1 : 0);
