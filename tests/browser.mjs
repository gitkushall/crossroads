// Opens the game in a headless Chrome with repeatable randomness.
import { chromium } from 'playwright-core';
export const URL_ = process.env.GAME || 'http://localhost:5173/';
export async function open({ seed = 12345, width = 900, height = 600, url = URL_, scale = 1, phone = false } = {}) { // phone: a touch screen, like a phone
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, isMobile: phone, hasTouch: phone });
  const errors = []; page.on('pageerror', e => { errors.push(e.message); console.log('PAGE ERROR', e.message); });
  await page.addInitScript(s0 => { let s = s0; Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }, seed);
  await page.goto(url); await page.waitForFunction(() => window.__sim, null, { timeout: 60000 });
  return { browser, page, errors };
}
