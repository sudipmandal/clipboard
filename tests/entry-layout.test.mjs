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
  assert.match(message, /\.entry-actions-rail \{[^}]*height: 36px; margin: -7px -125px -34px 0; pointer-events: none;/);
  assert.match(message, /\.entry-actions \{[^}]*pointer-events: auto;/);
});
