import test from 'node:test';
import assert from 'node:assert/strict';
import { keyFor, reconcile, readCounter } from '../../js/reads-core.js';

test('permalinks retain their existing identifiers', async () => {
  assert.equal(await keyFor('/lanqiao_CA_15th/'), 'post-2bd1b6bb2f5eaa1086c1da60');
});

test('only deltas are added, including after expiry', () => {
  let state;
  for (const [raw, total] of [[38,38],[38,38],[41,41],[0,41],[2,43],[2,43],[1,44],[3,46]]) {
    state = reconcile(state, raw);
    assert.deepEqual(state, {total, raw});
  }
  assert.throws(() => reconcile(state, null));
  assert.throws(() => reconcile({raw:8, total:2}, 7));
});

test('backup is read-only and outages are not zeroes', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({value: 12}));
  assert.equal(await readCounter('example.org', '/test/'), 12);
  assert.match(fetch.mock.calls[0].arguments[0], /\/get\/example.org\/post-/);
  fetch.mock.mockImplementation(async () => Response.json({error:'Key not found'}, {status:404}));
  assert.equal(await readCounter('example.org', '/test/'), 0);
  fetch.mock.mockImplementation(async () => Response.json({value:0}, {status:503}));
  await assert.rejects(readCounter('example.org', '/test/'));
});
