import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KAIO_SPRINGS } from '../src/components/kaio/springs.ts';

const ROOT_DIR = fileURLToPath(new URL('..', import.meta.url));

function collectFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      results.push(...collectFiles(fullPath));
    } else {
      results.push(fullPath);
    }
  }
  return results;
}

test('MainActivity.java unlocks high refresh rate in both onCreate and onResume', () => {
  const mainActivityPath = join(
    ROOT_DIR,
    'android',
    'app',
    'src',
    'main',
    'java',
    'com',
    'chamviec',
    'app',
    'MainActivity.java',
  );
  const src = readFileSync(mainActivityPath, 'utf8');

  assert.match(src, /onCreate\s*\(/);
  assert.match(src, /onResume\s*\(/);
  assert.match(src, /onCreate[\s\S]*?enableHighRefreshRate\s*\(\)/);
  assert.match(src, /onResume[\s\S]*?enableHighRefreshRate\s*\(\)/);
  assert.ok(src.includes('preferredDisplayModeId'));
  assert.ok(src.includes('preferredRefreshRate'));
  assert.ok(src.includes('getSupportedModes()'));
});

test('native-app.css scopes Liquid Glass & dock rules to html.capacitor-native and obeys 120Hz blur budget', () => {
  const cssPath = join(ROOT_DIR, 'src', 'styles', 'native-app.css');
  const rawCss = readFileSync(cssPath, 'utf8');
  const css = rawCss.replace(/\/\*[\s\S]*?\*\//g, '');

  // Accessibility & performance fallbacks
  assert.ok(css.includes('html.capacitor-native[data-kaio-glass="off"]'));
  assert.ok(css.includes('@media (prefers-contrast: more)'));
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'));

  // Extract selector headers preceding `{` (excluding @media / @keyframes headers)
  const selectorHeaders: string[] = [];
  for (const match of css.matchAll(/(?:^|[{}])\s*([^{}@]+)\{/g)) {
    const header = match[1].trim();
    if (header) selectorHeaders.push(header);
  }

  // Dock & Liquid Glass rules are strictly scoped to html.capacitor-native
  for (const selector of [
    '.cv-dock',
    '.cv-dock__pill',
    '.cv-dock__active-pill',
    '.cv-glass-card',
    '.cv-glass-tabs',
    '.cv-glass-chip',
    '.cv-surface-card',
  ]) {
    const matchingHeaders = selectorHeaders.filter((h) => h.includes(selector));
    assert.ok(matchingHeaders.length > 0, `Expected rule for ${selector}`);
    for (const header of matchingHeaders) {
      const individualSelectors = header.split(',').map((s) => s.trim()).filter(Boolean);
      for (const sel of individualSelectors) {
        if (sel.includes(selector)) {
          assert.ok(
            sel.startsWith('html.capacitor-native'),
            `Expected ${selector} selector "${sel}" to be scoped under html.capacitor-native`,
          );
        }
      }
    }
  }

  // Zero per-card blur on .cv-glass-card and .cv-surface-card
  const cardRuleMatch = css.match(
    /html\.capacitor-native\s+\.cv-surface-card[\s\S]*?\.cv-glass-card\s*\{([\s\S]*?)\}/,
  );
  assert.ok(cardRuleMatch, 'Expected .cv-surface-card / .cv-glass-card rule block');
  assert.match(cardRuleMatch[1], /backdrop-filter:\s*none/);
  assert.equal(/backdrop-filter:\s*blur\(/i.test(cardRuleMatch[1]), false);

  // Zero nested blur on scrolled top bar
  const scrolledNavMatch = css.match(
    /html\.capacitor-native\s+\.site-nav\[data-scrolled="true"\]\s*\{([\s\S]*?)\}/,
  );
  assert.ok(scrolledNavMatch, 'Expected .site-nav[data-scrolled="true"] rule block');
  assert.match(scrolledNavMatch[1], /backdrop-filter:\s*none/);
});

test('KAIO_SPRINGS exposes all 6 spring tiers plus liquidPill', () => {
  const expectedTiers = [
    'tactile',
    'snappy',
    'fluid',
    'bouncy',
    'gentle',
    'heavy',
    'liquidPill',
  ] as const;

  for (const tier of expectedTiers) {
    const spring = KAIO_SPRINGS[tier];
    assert.ok(spring, `Missing spring tier: ${tier}`);
    assert.equal(spring.type, 'spring');
    assert.ok(typeof spring.visualDuration === 'number' && spring.visualDuration > 0);
    assert.ok(typeof spring.bounce === 'number' && spring.bounce >= 0);
  }
});

test('src/ contains zero references to assets/mascot', () => {
  const srcFiles = collectFiles(join(ROOT_DIR, 'src'));
  assert.ok(srcFiles.length > 0);
  for (const file of srcFiles) {
    const content = readFileSync(file, 'utf8');
    assert.equal(
      content.includes('assets/mascot'),
      false,
      `Unexpected assets/mascot reference in ${file}`,
    );
  }
});

test('native shell integration preserves LUMI copy and gates Kaio components on isNativeApp', () => {
  const appSrc = readFileSync(join(ROOT_DIR, 'src', 'App.tsx'), 'utf8');
  assert.ok(appSrc.includes('MotionConfig'));
  assert.ok(appSrc.includes('KaioToastProvider'));
  assert.ok(appSrc.includes('KaioAmbientBackdrop'));
  assert.ok(appSrc.includes('Đom đóm LUMI'));
  assert.equal(appSrc.includes('CHẠM AI'), false);

  const navbarSrc = readFileSync(join(ROOT_DIR, 'src', 'components', 'Navbar.tsx'), 'utf8');
  assert.ok(navbarSrc.includes('kaio-dock-active-pill'));
  assert.ok(navbarSrc.includes('KaioBottomSheet'));
  assert.ok(navbarSrc.includes('KaioVoiceOrb'));
  assert.ok(navbarSrc.includes('setKaioGlassEnabled'));
});
