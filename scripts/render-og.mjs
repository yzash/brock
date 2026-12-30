// Draws the sharing images in apps/site/public/og. Run after a change of name, tagline or logo:
// node scripts/render-og.mjs
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { company } from '../packages/brand/src/company.ts';
import { root } from './env.mjs';

const brand = `${root}packages/brand/`;
const font = (path) => readFileSync(`${brand}node_modules/${path}`).toString('base64');
const mark = readFileSync(`${brand}src/mark.svg`, 'utf8');
const theme = readFileSync(`${brand}src/theme.css`, 'utf8');
const token = (name) => theme.match(new RegExp(`--color-${name}: (#\\w+)`))[1];

const cards = {
  default: ['ember-tint', 'leaf-tint', 'basalt', 'Solid Strength.', 'Reliable Supply.'],
  minerals: ['ember-tint', 'turmeric-tint', 'ember-deep', 'Minerals', 'and Energy'],
  agriculture: ['leaf-tint', 'turmeric-tint', 'leaf-deep', 'Spices, grains', 'and fresh produce'],
};
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const [name, [from, to, ink, first, second]] of Object.entries(cards)) {
  await page.setContent(`<style>
    @font-face{font-family:D;src:url(data:font/woff2;base64,${font('@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2')})}
    @font-face{font-family:D;font-style:italic;src:url(data:font/woff2;base64,${font('@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2')})}
    body{margin:0;box-sizing:border-box;height:630px;padding:70px 80px;font-family:D;color:${token(ink)};display:flex;flex-direction:column;justify-content:space-between;background:linear-gradient(120deg,${token(from)},${token(to)})}
    header{display:flex;align-items:center;gap:20px;font-size:48px}svg{width:76px}p{margin:0;font-size:138px;line-height:1}i{display:block}
  </style><header>${mark}${company.name}</header><p>${first}<i>${second}</i></p>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${root}apps/site/public/og/${name}.png` });
}
await browser.close();
