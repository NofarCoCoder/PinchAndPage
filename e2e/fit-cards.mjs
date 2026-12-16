// Checks that every card and pop-up fits its screen, on phones and computers.
// For each card it reports:
//   - anything poking out past the card's sides, or past a box that clips it,
//   - anything cut off at the top or bottom that cannot be scrolled to,
//   - a card wider than a comfortable reading width on a computer,
//   - a text field whose focus outline would be clipped.
// Run after /tmp/build.sh (fresh mock server + web build on :8090):
//   CHROME_PATH=/usr/bin/google-chrome node e2e/fit-cards.mjs
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const APP = process.env.APP_URL || 'http://localhost:8090';
const MOCK = process.env.MOCK_URL || 'http://localhost:54329';
const SHOTS = path.resolve(process.env.SHOTS_DIR || 'e2e/screenshots/fit');
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const ONLY = process.env.ONLY; // e.g. ONLY=book-form to run one card
fs.mkdirSync(SHOTS, { recursive: true });

const SIZES = [
  { name: 'phone-small', width: 375, height: 667 },
  { name: 'phone', width: 390, height: 844 },
  { name: 'tablet', width: 820, height: 1180 },
  { name: 'laptop', width: 1280, height: 720 },
  { name: 'desktop', width: 1680, height: 1050 },
];
/** Widest a dialog card may be on a big screen before it reads as "too wide". */
const MAX_CARD_WIDTH = 640;

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--proxy-server=direct://', '--proxy-bypass-list=*'],
});
const page = await browser.newPage();
page.on('dialog', (dialog) => dialog.dismiss());
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function clickTestId(id) {
  const selector = `[data-testid="${id}"]`;
  await page.waitForSelector(selector, { visible: true, timeout: 10000 });
  await page.click(selector);
}
async function clickText(text) {
  const handle = await page.waitForFunction(
    (t) =>
      [...document.querySelectorAll('[role="button"],button,[tabindex="0"],a')]
        .filter((n) => n.getClientRects().length > 0)
        .find((n) => n.innerText.trim() === t || n.getAttribute('aria-label') === t) || null,
    { timeout: 10000 },
    text
  );
  await handle.asElement().click();
}

/** Everything wrong with how `selector` fits the screen right now. */
function measure(selector, maxCardWidth, isPage) {
  const card = document.querySelector(selector);
  if (!card || !card.getClientRects().length) return { missing: true };
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const problems = [];
  const box = card.getBoundingClientRect();
  if (box.left < -1 || box.right > vw + 1) problems.push(`card is wider than the screen (${Math.round(box.left)}..${Math.round(box.right)} of ${vw})`);
  if (box.top < -1 || box.bottom > vh + 1) problems.push(`card runs off the screen (${Math.round(box.top)}..${Math.round(box.bottom)} of ${vh})`);
  if (!isPage && vw >= 900 && box.width > maxCardWidth) problems.push(`card is too wide on a computer (${Math.round(box.width)}px)`);

  const label = (el) => el.getAttribute('data-testid') || el.getAttribute('aria-label') || el.getAttribute('placeholder') || (el.innerText || '').trim().slice(0, 30) || el.tagName.toLowerCase();
  const scrollsY = (el, cs) => /(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1;
  const scrollsX = (el, cs) => /(auto|scroll)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1;
  const seen = new Set();
  for (const el of [card, ...card.querySelectorAll('*')]) {
    if (!el.getClientRects().length) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.opacity === '0' || cs.pointerEvents === 'none' && !el.innerText) continue;
    // Only things people read or press: text, fields, buttons and pictures.
    const meaningful = el.matches('input,textarea,button,[role="button"],img,[role="img"]') || (el.childElementCount === 0 && (el.innerText || '').trim());
    if (!meaningful) continue;
    // The nearest box above it (up to the card itself) that cuts off what spills out.
    for (let a = el.parentElement; a && card.contains(a.parentElement ?? a); a = a.parentElement) {
      const acs = getComputedStyle(a);
      if (acs.overflowX === 'visible' && acs.overflowY === 'visible' && a !== card) continue;
      const ar = a.getBoundingClientRect();
      const sideCut = (r.left < ar.left - 1 || r.right > ar.right + 1) && !scrollsX(a, acs);
      const endCut = (r.top < ar.top - 1 || r.bottom > ar.bottom + 1) && !scrollsY(a, acs);
      if (sideCut || endCut) {
        const what = `${sideCut ? 'cut off at the side' : 'cut off at the top/bottom'}: "${label(el)}"`;
        if (!seen.has(what)) problems.push(what);
        seen.add(what);
      }
      break;
    }
    // A label wider than the button or tile it sits on.
    const button = el.parentElement?.closest('[role="button"],button');
    if (button && card.contains(button) && el.childElementCount === 0 && (el.innerText || '').trim()) {
      const br = button.getBoundingClientRect();
      if (r.left < br.left - 1 || r.right > br.right + 1) {
        const what = `label wider than its button: "${label(el)}"`;
        if (!seen.has(what)) problems.push(what);
        seen.add(what);
      }
    }
    // Spilling past the card itself even where nothing clips it.
    if ((r.left < box.left - 1 || r.right > box.right + 1) && !seen.has(`outside the card: "${label(el)}"`)) {
      const inScroller = [...card.querySelectorAll('*')].some((s) => s.contains(el) && scrollsX(s, getComputedStyle(s)));
      if (!inScroller) {
        seen.add(`outside the card: "${label(el)}"`);
        problems.push(`sticks out of the card: "${label(el)}"`);
      }
    }
  }
  return { problems, width: Math.round(box.width), height: Math.round(box.height) };
}

/** Clicks into each field of the card and checks the focus outline stays inside. */
async function measureFocus(selector) {
  const fields = await page.$$(`${selector} input:not([type="file"]), ${selector} textarea`);
  const problems = [];
  for (const field of fields.slice(0, 6)) {
    const visible = await field.evaluate((el) => el.getClientRects().length > 0 && el.getBoundingClientRect().width > 0);
    if (!visible) continue;
    await field.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await field.focus();
    await pause(150);
    const outline = await field.evaluate((el) => {
      const cs = getComputedStyle(el);
      // How far the ring reaches outside the field (a negative offset draws it inside).
      const width = cs.outlineStyle === 'none' ? 0 : Math.max(0, parseFloat(cs.outlineWidth) + (parseFloat(cs.outlineOffset) || 0));
      const r = el.getBoundingClientRect();
      let clip = null;
      for (let a = el.parentElement; a; a = a.parentElement) {
        const acs = getComputedStyle(a);
        if (acs.overflowX !== 'visible' || acs.overflowY !== 'visible') { clip = a.getBoundingClientRect(); break; }
      }
      const name = el.getAttribute('placeholder') || el.getAttribute('aria-label') || 'a field';
      if (!clip || width === 0) return null;
      const cut = r.left - width < clip.left - 0.5 || r.right + width > clip.right + 0.5;
      return cut ? `focus outline of "${name}" is cut off (${width}px outline)` : null;
    });
    if (outline) problems.push(outline);
    await field.evaluate((el) => el.blur());
  }
  return problems;
}

// ── Sign in and add a cookbook with recipes to look at ─────────────────────
await page.setViewport({ width: 390, height: 844 });
await page.goto(`${APP}/sign-in`, { waitUntil: 'networkidle0' });
await page.waitForSelector('[placeholder="you@example.com"]', { timeout: 20000 });
await page.type('[placeholder="you@example.com"]', 'tester@pinchandpage.test');
await page.type('[placeholder="••••••••"]', 'correct-horse');
await clickText('Sign in');
await page.waitForFunction(() => location.pathname === '/', { timeout: 20000 });
const seed = await page.evaluate(async (mock) => {
  const login = await fetch(`${mock}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    body: JSON.stringify({ email: 'tester@pinchandpage.test', password: 'correct-horse' }),
  }).then((r) => r.json());
  const headers = { Authorization: `Bearer ${login.access_token}`, 'Content-Type': 'application/json', Prefer: 'return=representation' };
  const post = (table, body) => fetch(`${mock}/rest/v1/${table}`, { method: 'POST', headers, body: JSON.stringify(body) }).then((r) => r.json());
  const [book] = await post('books', { title: 'Weeknight Suppers From A Very Long Cookbook Title', description: 'Quick dinners for busy evenings.', owner_id: login.user.id });
  const recipes = [];
  for (const title of ['Shakshuka with a really long recipe name that keeps going', 'Lemon cake', 'Lentil soup']) {
    const [recipe] = await post('recipes', {
      book_id: book.id,
      title,
      ingredients: ['4 eggs', '1 can crushed tomatoes', '1 tsp cumin', '2 cloves garlic, thinly sliced', 'A very long ingredient line with lots of words that should wrap and not run off the card', '1 cup whole milk'],
      instructions: 'Warm the oil and soften the garlic for 2 minutes.\nAdd the tomatoes and cumin and simmer for 10 minutes.\nCrack in the eggs, cover and cook for 6 minutes.',
      prep_time: '25 min',
      tags: ['vegetarian'],
      media_urls: [],
    });
    recipes.push(recipe);
  }
  return { bookId: book.id, recipeId: recipes[0].id };
}, MOCK);

// ── The cards, and how to open each one ────────────────────────────────────
const CARDS = [
  {
    name: 'book-form-create',
    selector: '[data-testid="book-form-card"]',
    open: async () => {
      await page.goto(APP, { waitUntil: 'networkidle0' });
      await clickText('+ New cookbook');
    },
    focus: true,
  },
  {
    name: 'book-form-edit',
    selector: '[data-testid="book-form-card"]',
    open: async () => {
      await page.goto(`${APP}/books/${seed.bookId}`, { waitUntil: 'networkidle0' });
      await clickTestId('book-cover');
    },
    focus: true,
  },
  {
    name: 'recipe-form',
    page: true, // a full page here, not a pop-up
    selector: '[data-testid="recipe-form-card"]',
    open: async () => {
      await page.goto(`${APP}/books/${seed.bookId}`, { waitUntil: 'networkidle0' });
      await clickText('+ Add recipe');
      await clickTestId('import-choice-manual');
    },
    focus: true,
  },
  {
    name: 'tile-color-sheet',
    selector: '[data-testid="tile-color-sheet"]',
    open: async () => {
      await page.goto(`${APP}/books/${seed.bookId}`, { waitUntil: 'networkidle0' });
      await clickTestId('recipe-view-squares');
      for (let attempt = 0; attempt < 2; attempt++) {
        const square = await page.waitForSelector('[data-testid^="recipe-square-"]', { visible: true, timeout: 10000 });
        await square.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await pause(400);
        const b = await square.boundingBox();
        await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
        await page.mouse.down();
        await pause(800);
        await page.mouse.up();
        if (await page.$('[data-testid="tile-color-sheet"]')) break;
      }
    },
  },
  {
    name: 'bookmark-panel',
    selector: '[data-testid="bookmark-panel"]',
    open: async () => {
      await page.goto(`${APP}/read/${seed.bookId}?page=1`, { waitUntil: 'networkidle0' });
      await clickTestId('reader-bookmark-button');
    },
  },
  {
    name: 'side-menu',
    selector: '[data-testid="side-menu"]',
    open: async () => {
      await page.goto(APP, { waitUntil: 'networkidle0' });
      await clickTestId('menu-open');
    },
  },
  {
    name: 'view-settings',
    selector: '[data-testid="side-menu"]',
    open: async () => {
      await page.goto(APP, { waitUntil: 'networkidle0' });
      await clickTestId('menu-open');
      await clickTestId('menu-settings');
    },
  },
  {
    name: 'steps-editor',
    page: true, // covers the whole screen; its column has its own width limit
    selector: '[data-testid="steps-editor"]',
    open: async () => {
      await page.goto(`${APP}/cook/${seed.recipeId}`, { waitUntil: 'networkidle0' });
      await clickTestId('cook-start');
      await clickTestId('cook-edit-steps');
    },
    focus: true,
  },
  {
    name: 'ingredients-editor',
    page: true,
    selector: '[data-testid="steps-editor"]',
    open: async () => {
      await page.goto(`${APP}/cook/${seed.recipeId}`, { waitUntil: 'networkidle0' });
      await clickTestId('cook-start');
      await clickTestId('cook-edit-ingredients');
    },
    focus: true,
  },
  {
    name: 'ingredient-sheet',
    selector: '[data-testid="ingredient-sheet"]',
    open: async () => {
      await page.goto(`${APP}/cook/${seed.recipeId}`, { waitUntil: 'networkidle0' });
      const info = await page.waitForSelector('[data-testid^="intro-ingredient-info-"]', { visible: true, timeout: 10000 });
      await info.click();
    },
  },
];

// ── Run every card at every size ───────────────────────────────────────────
let failures = 0;
for (const size of SIZES) {
  await page.setViewport({ width: size.width, height: size.height });
  for (const card of CARDS) {
    if (ONLY && !card.name.includes(ONLY)) continue;
    const where = `${card.name} @ ${size.name} ${size.width}x${size.height}`;
    try {
      await card.open();
      await page.waitForSelector(card.selector, { visible: true, timeout: 10000 });
      await pause(700); // let the slide-in finish
      const result = await page.evaluate(measure, card.selector, MAX_CARD_WIDTH, !!card.page);
      const problems = result.missing ? ['card did not open'] : [...result.problems];
      // Scroll the card to its end: the last button must be reachable.
      await page.evaluate((sel) => {
        for (const el of document.querySelector(sel)?.querySelectorAll('*') ?? []) {
          const cs = getComputedStyle(el);
          if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight) el.scrollTop = el.scrollHeight;
        }
      }, card.selector);
      await pause(250);
      const end = await page.evaluate(measure, card.selector, MAX_CARD_WIDTH, !!card.page);
      for (const p of end.problems ?? []) if (!problems.includes(p)) problems.push(`${p} (scrolled to the end)`);
      if (card.focus) problems.push(...(await measureFocus(card.selector)));
      await page.screenshot({ path: path.join(SHOTS, `${card.name}-${size.name}.png`) });
      if (problems.length) {
        failures++;
        console.log(`  ✗ ${where} (${result.width}x${result.height})\n      - ${problems.join('\n      - ')}`);
      } else {
        console.log(`  ✓ ${where} (${result.width}x${result.height})`);
      }
    } catch (error) {
      failures++;
      await page.screenshot({ path: path.join(SHOTS, `${card.name}-${size.name}-error.png`) }).catch(() => {});
      console.log(`  ✗ ${where}\n      - could not open: ${String(error.message).split('\n')[0]}`);
    }
  }
}
console.log(failures ? `\n${failures} card checks failed` : '\nevery card fits');
await browser.close();
process.exit(failures ? 1 : 0);
