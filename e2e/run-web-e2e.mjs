// npm run test:e2e — builds the web app against the mock backend, serves it,
// and runs e2e/web-smoke.mjs in Chrome. Screenshots land in e2e/screenshots/.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';

const MOCK_PORT = 54329;
const APP_PORT = 8090;
const chromeCandidates = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);
const chrome = chromeCandidates.find((candidate) => fs.existsSync(candidate));
if (!chrome) {
  console.error('Chrome not found. Set CHROME_PATH to your Chrome or Chromium binary.');
  process.exit(1);
}

const env = {
  ...process.env,
  EXPO_PUBLIC_SUPABASE_URL: `http://localhost:${MOCK_PORT}`,
  EXPO_PUBLIC_SUPABASE_ANON_KEY: 'e2e-anon-key',
  NO_PROXY: '*',
};

console.log('Building web bundle against the mock backend…');
fs.rmSync('dist-e2e', { recursive: true, force: true });
const build = spawnSync('npx', ['expo', 'export', '--platform', 'web', '--output-dir', 'dist-e2e'], {
  env,
  stdio: 'inherit',
});
if (build.status !== 0) process.exit(build.status ?? 1);

const children = [
  spawn('node', ['e2e/mock-supabase.mjs', String(MOCK_PORT)], { env, stdio: 'inherit' }),
  spawn('node', ['e2e/static-server.mjs', 'dist-e2e', String(APP_PORT)], {
    env: { ...env, SUPABASE_HOST: `localhost:${MOCK_PORT}` },
    stdio: 'ignore',
  }),
];
const stop = () => children.forEach((child) => child.kill());
process.on('exit', stop);

async function waitFor(url) {
  for (let i = 0; i < 60; i += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`timed out waiting for ${url}`);
}

await waitFor(`http://localhost:${APP_PORT}/`);
const run = spawnSync('node', ['e2e/web-smoke.mjs'], {
  env: {
    ...env,
    CHROME_PATH: chrome,
    APP_URL: `http://localhost:${APP_PORT}`,
    MOCK_URL: `http://localhost:${MOCK_PORT}`,
  },
  stdio: 'inherit',
});
stop();
process.exit(run.status ?? 1);
