import assert from 'node:assert/strict';
import test from 'node:test';

import { activeTaskCenter2NavigationId } from './taskCenter2NavigationState';

test('quick navigation highlights the latest section that crossed the reading line', () => {
  const active = activeTaskCenter2NavigationId([
    { id: 'overview', top: -360 },
    { id: 'next-action', top: -20 },
    { id: 'results', top: 420 },
  ], 120);

  assert.equal(active, 'next-action');
});

test('quick navigation keeps the first upcoming section before content reaches the reading line', () => {
  const active = activeTaskCenter2NavigationId([
    { id: 'overview', top: 280 },
    { id: 'next-action', top: 640 },
  ], 120);

  assert.equal(active, 'overview');
});

test('quick navigation tolerates sections rendered out of declaration order', () => {
  const active = activeTaskCenter2NavigationId([
    { id: 'results', top: 500 },
    { id: 'overview', top: -100 },
    { id: 'execution', top: 40 },
  ], 140);

  assert.equal(active, 'execution');
});
