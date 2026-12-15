import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const baseURL = process.env.BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve('docs/media');
await mkdir(output, { recursive: true });

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
const frames = [];

async function capture(name, { frame = true } = {}) {
  const file = path.join(output, name);
  await page.screenshot({ path: file, fullPage: true, animations: 'disabled' });
  if (frame) frames.push(file);
}

try {
  const response = await page.goto(baseURL, { waitUntil: 'networkidle', timeout: 60_000 });
  if (!response?.ok()) throw new Error(`Application returned HTTP ${response?.status()}`);
  await page.getByText('API connected').waitFor({ timeout: 30_000 });
  await page.waitForTimeout(700);
  await capture('overview-light.png');

  await page.locator('button[title="Switch to dark theme"]').click();
  await page.waitForTimeout(300);
  await capture('overview-dark.png');

  await page.locator('button[title="Switch to light theme"]').click();
  await page.locator('.nav-item').filter({ hasText: 'Text analyzer' }).click();
  const textarea = page.locator('textarea');
  await textarea.fill([
    'I love this video, the explanation was clear and genuinely helpful!',
    'The audio is difficult to hear and the editing feels rushed.',
    'Thanks for sharing this tutorial. I learned something new today.',
    'It is okay, but I expected a little more detail.',
    'Amazing work! Please make another video like this.',
    'I disagree with the conclusion, but the discussion is interesting.'
  ].join(String.fromCharCode(10)));
  await page.waitForTimeout(300);
  await capture('text-analysis.png');
  await page.getByRole('button', { name: 'Analyze with VADER' }).click();
  await page.getByText('Sentiment distribution').waitFor({ timeout: 30_000 });
  await page.waitForTimeout(700);
  await capture('analysis-results.png');

  await page.locator('.nav-item').filter({ hasText: 'CSV pipeline' }).click();
  await page.waitForTimeout(300);
  await capture('csv-pipeline.png');

  await page.locator('.nav-item').filter({ hasText: 'Benchmarks' }).click();
  await page.getByText('Dataset benchmarks').waitFor({ timeout: 20_000 });
  await page.waitForTimeout(500);
  await capture('benchmarks.png');

  await page.locator('.benchmark-row').filter({ hasText: 'Gaming' }).click();
  await page.getByText('Sentiment composition').waitFor({ timeout: 20_000 });
  await page.waitForTimeout(400);
  await capture('dataset-explorer.png');

  const newline = String.fromCharCode(10);
  const concat = frames.map((file) => `file '${file.replaceAll("'", "'\\''")}'${newline}duration 1.4`).join(newline) + `${newline}file '${frames.at(-1)}'${newline}`;
  const concatFile = path.join(output, 'frames.txt');
  await writeFile(concatFile, concat);
  const gif = spawnSync('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', concatFile, '-vf', 'fps=10,scale=960:-1:flags=lanczos', '-loop', '0', path.join(output, 'demo.gif')], { stdio: 'inherit' });
  if (gif.status !== 0) throw new Error('ffmpeg failed to assemble the demo GIF.');
  console.log(`Captured ${frames.length} authentic application screens and docs/media/demo.gif`);
} finally {
  await browser.close();
}
