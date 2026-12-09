import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const app = readFileSync(new URL('../src/App.vue', import.meta.url), 'utf8');
const message = readFileSync(new URL('../src/components/ChatMessage.vue', import.meta.url), 'utf8');

test('a wide entry cannot widen the list or push the entry buttons out of view', () => {
  assert.match(app, /\.entries-list \{[^}]*grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(message, /\.entry-card \{[^}]*min-width: 0/);
  assert.match(message, /\.entry-content \{[^}]*min-width: 0[^}]*overflow-x: auto/);
  assert.match(message, /\.entry-content\.is-clamped \{[^}]*overflow-x: auto; overflow-y: hidden/);
});

test('"Show less" floats while a long expanded entry is scrolled, and collapsing returns to the entry', () => {
  assert.match(message, /class="expand-toggle" :class="\{ 'is-floating': expanded \}"/);
  assert.match(message, /\.expand-toggle\.is-floating \{ position: sticky; bottom: 10px;/);
  assert.match(message, /toggleExpanded\(\)/);
  assert.match(message, /scrollIntoView\(\{ block: 'start'/);
});

test('the entry buttons float at the top while a long expanded entry is scrolled', () => {
  assert.match(message, /class="entry-actions-rail" :class="\{ 'is-floating': expanded && overflowing \}"/);
  assert.match(message, /\.entry-actions-rail\.is-floating \{ position: sticky; top: 10px; \}/);
  // The rail takes no space in the entry: -7px + 36px - 34px, the last collapsing with the header's -5px top margin.
  assert.match(message, /\.entry-actions-rail \{[^}]*height: 36px; margin: -7px -168px -34px 0; pointer-events: none;/);
  assert.match(message, /\.entry-actions \{[^}]*pointer-events: auto;/);
});

test('an entry opens in full view from its expand button; the page address holds the open entry', () => {
  const viewer = readFileSync(new URL('../src/components/EntryViewer.vue', import.meta.url), 'utf8');
  assert.match(message, /class="icon-button view-button"[^>]*aria-label="Open entry in full view"[^>]*@click="\$emit\('view', id\)"/);
  // Same sanitising, link icons and copy code as the list.
  assert.match(viewer, /extends: ChatMessage/);
  assert.match(viewer, /v-html="displayHtml"/);
  assert.match(viewer, /showModal\(\)/);
  for (const label of ['Previous entry', 'Next entry', 'Copy link to this entry', 'Download as text file', 'Copy entry', 'Close full view']) {
    assert.match(viewer, new RegExp(`aria-label="${label}"`));
  }
  assert.match(app, /window\.history\.pushState\(\{ clippyViewer: true \}, '', `#\$\{id\}`\)/);
  assert.match(app, /window\.history\.replaceState\(window\.history\.state, '', `#\$\{id\}`\)/);
  assert.match(app, /addEventListener\('popstate', this\.syncViewerWithAddress\)/);
  // Four buttons (4 x 36px + 3 x 7px gaps, 10px from the edge) fit in the right gutter.
  assert.match(message, /\.entry-card \{[^}]*padding: 17px 178px 14px 17px;/);
});

test('the legacy copy works inside the full view and reports success only for a real copy', () => {
  const viewer = readFileSync(new URL('../src/components/EntryViewer.vue', import.meta.url), 'utf8');
  // The modal dialog makes the page behind it inert: the off-screen copy is rendered inside the dialog.
  assert.match(message, /this\.copyHost\(\)\.appendChild\(holder\)/);
  assert.match(viewer, /copyHost\(\) \{\s*return this\.\$refs\.viewer \|\| document\.body;/);
  assert.match(message, /const copied = selected && document\.execCommand\('copy'\);/);
  assert.match(message, /if \(!done\) throw new Error\('the browser did not copy the selection'\);/);
  assert.match(viewer, /if \(!done\) throw new Error\('the browser did not copy the link'\);/);
});
