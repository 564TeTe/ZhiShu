import assert from 'node:assert/strict';
import test from 'node:test';

import { taskObjectiveProblem } from './taskCenter2ComposerState.js';

test('a short but complete Chinese objective can generate a proposal', () => {
  assert.equal(taskObjectiveProblem('写一首诗'), null);
});

test('empty and single-character objectives explain why generation is unavailable', () => {
  assert.equal(taskObjectiveProblem('  '), '请输入你希望 Agent 完成的目标。');
  assert.equal(taskObjectiveProblem('诗'), '目标至少需要 2 个字符。');
});
