import test from 'node:test';
import assert from 'node:assert/strict';
import { width, height, maps, neighbors, reachable, Learner } from '../../js/valley.js';

test('the three valleys have valid terrain and learnable routes', t => {
  // Keep tie breaking and random exploration repeatable.
  let seed = 42;
  t.mock.method(Math, 'random', () => {
    seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
    return seed / 2**32;
  });
  for (const map of maps) {
    assert.equal(map.length, height);
    assert.ok(map.every(row => row.length === width));
    const board = [...map.join('')];
    for (const token of ['S', 'F']) assert.equal(board.filter(c => c === token).length, 1);
    assert.ok(reachable(board));
    const agent = new Learner(board);
    const edges = neighbors(board);
    assert.deepEqual(agent.policy(), [agent.start]);
    for (let i=0; i<200; i++) {
      const route = agent.train(0.2);
      assert.ok(route.length <= 161);
      assert.ok(route.every((cell, k) => !k || edges[route[k-1]].includes(cell)));
    }
    assert.equal(agent.rounds, 200);
    assert.equal(agent.results.length, 20);
    assert.equal(agent.policy().at(-1), agent.goal);
    assert.equal(agent.best.at(-1), agent.goal);
    const blocked = board.slice();
    for (const cell of edges[agent.start]) blocked[cell] = 'T';
    assert.equal(reachable(blocked), false);
  }
});

test('moving east cannot wrap onto the next row', () => {
  const board = Array(width * height).fill('.');
  assert.ok(!neighbors(board)[width-1].includes(width));
});
