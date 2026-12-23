import { readFile, writeFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { readCounter, reconcile } from '../../js/reads-core.js';

const host = 'shanggyx.github.io';
const file = process.argv[2];
if (!file) throw new Error('Expected the path to reads.json');
const snapshot = JSON.parse(await readFile(file, 'utf8'));
if (snapshot.version !== 1 || !snapshot.posts || Array.isArray(snapshot.posts) ||
    typeof snapshot.posts !== 'object') throw new Error('Invalid backup format');

async function retry(operation) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (attempt === 3) throw error;
      await wait(attempt * 6000);
    }
  }
}

const posts = await retry(async () => {
  const response = await fetch('https://' + host + '/search.json', {signal: AbortSignal.timeout(20000)});
  if (!response.ok) throw new Error('Article index unavailable: ' + response.status);
  const items = await response.json();
  if (!Array.isArray(items) || !items.length || items.some(item => !item.url?.startsWith('/'))) {
    throw new Error('Invalid or empty article index');
  }
  return items;
});

// Preserve archived URLs. Only replace the file after every published page has been checked.
for (const path of new Set(posts.map(post => post.url))) {
  const saved = snapshot.posts[path];
  let raw = await retry(() => readCounter(host, path));
  if (saved && raw < saved.raw) {
    // Confirm a reset before carrying the previous total into a new period.
    await wait(1500);
    raw = await retry(() => readCounter(host, path));
  }
  snapshot.posts[path] = reconcile(saved, raw);
  if (!process.argv.includes('--stdout')) console.log(path, snapshot.posts[path].total);
  await wait(400);
}
snapshot.updatedAt = new Date().toISOString();
const json = JSON.stringify(snapshot, null, 2) + '\n';
if (process.argv.includes('--stdout')) process.stdout.write(json);
else await writeFile(file, json);
