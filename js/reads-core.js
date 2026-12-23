// Shared by the browser and the backup workflow. Keep existing Abacus keys stable.
export async function keyFor(path) {
  const bytes = new TextEncoder().encode(path);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return 'post-' + Array.from(new Uint8Array(digest, 0, 12), b => b.toString(16).padStart(2, '0')).join('');
}

export function validCount(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

export function reconcile(saved, raw) {
  if (!validCount(raw)) throw new Error('Invalid counter value');
  if (!saved) return { total: raw, raw };
  if (!validCount(saved.raw) || !validCount(saved.total) || saved.raw > saved.total) {
    throw new Error('Invalid read snapshot');
  }
  // After expiry the new counter starts at zero. Only add new reads, never the same interval twice.
  const delta = raw >= saved.raw ? raw - saved.raw : raw;
  const total = saved.total + delta;
  if (!validCount(total)) throw new Error('Invalid total');
  return { total, raw };
}

export async function readCounter(host, path, increment = false) {
  const key = await keyFor(path);
  const action = increment ? 'hit' : 'get';
  const response = await fetch('https://abacus.jasoncameron.dev/' + action + '/' + host + '/' + key, {
    cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(8000), keepalive: increment
  });
  const body = await response.json();
  if (!increment && response.status === 404 && body.error === 'Key not found') return 0;
  if (!response.ok || !validCount(body.value)) throw new Error('Counter unavailable: ' + response.status);
  return body.value;
}
