import test from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdown } from '../app/markdown.js';
import { createVault, unlockVault, encryptNote, decryptNote } from '../app/crypto.js';

test('markdown escapes raw HTML and unsafe links', () => {
  assert.match(renderMarkdown('<img src=x onerror=alert(1)>'), /&lt;img/);
  assert.doesNotMatch(renderMarkdown('[x](javascript:alert(1))'), /<a /);
  assert.doesNotMatch(renderMarkdown('[x](java\u0001script:alert(1))'), /<a /);
  assert.match(renderMarkdown('**bold** and `code`'), /<strong>bold<\/strong>/);
  assert.match(renderMarkdown('[site](https://example.org)'), /href="https:\/\/example\.org\/"/);
});

test('vault: wrong password rejected, notes round-trip, ciphertext hides plaintext', async () => {
  const { meta, key } = await createVault('correct horse battery staple');
  const envelope = await encryptNote(key, 'note-1', { title: 'PIN', body: 'secret value' });
  assert.ok(!JSON.stringify(envelope).includes('secret value'));
  const restored = await unlockVault('correct horse battery staple', meta);
  assert.deepEqual(await decryptNote(restored, 'note-1', envelope), { title: 'PIN', body: 'secret value' });
  await assert.rejects(unlockVault('wrong password', meta));
  await assert.rejects(decryptNote(restored, 'note-2', envelope));
});
