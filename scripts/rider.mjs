// Keeps the tech rider's source out of the public repository: git holds only
// src/content/tech.ts.enc, encrypted with AES-256-GCM.
//   node scripts/rider.mjs open    decrypts it to src/content/tech.ts (runs before build and test)
//   node scripts/rider.mjs seal    encrypts src/content/tech.ts after an edit
//   node scripts/rider.mjs keygen  writes a new random key to resources/private/rider.key
// The key comes from RIDER_KEY (CI secret) or resources/private/rider.key, never from git.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const PLAIN = 'src/content/tech.ts';
const SEALED = 'src/content/tech.ts.enc';
const KEY_FILE = 'resources/private/rider.key';
// Fingerprint of the sealed file tech.ts was opened from: seal refuses to replace a newer one.
const OPENED = 'resources/private/rider.opened';

const fingerprint = () => createHash('sha256').update(readFileSync(SEALED)).digest('hex');

function fail(message) {
  console.error(`rider: ${message}`);
  process.exit(1);
}

function key() {
  const encoded = process.env.RIDER_KEY?.trim() || (existsSync(KEY_FILE) && readFileSync(KEY_FILE, 'utf8').trim());
  if (!encoded) fail(`no key: set RIDER_KEY or put it in ${KEY_FILE}`);
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.length !== 32) fail('the key must be 32 bytes, base64-encoded');
  return bytes;
}

function decrypt() {
  const sealed = Buffer.from(readFileSync(SEALED, 'utf8'), 'base64');
  const decipher = createDecipheriv('aes-256-gcm', key(), sealed.subarray(0, 12));
  decipher.setAuthTag(sealed.subarray(12, 28));
  try {
    return Buffer.concat([decipher.update(sealed.subarray(28)), decipher.final()]).toString('utf8');
  } catch {
    fail(`${SEALED} does not open with this key`);
  }
}

const command = process.argv[2];
if (command === 'open') {
  const plain = decrypt();
  if (existsSync(PLAIN) && readFileSync(PLAIN, 'utf8') !== plain) {
    fail(`${PLAIN} has edits that are not sealed: run \`npm run rider:seal\`, or delete it to discard them`);
  }
  writeFileSync(PLAIN, plain);
  mkdirSync(dirname(OPENED), { recursive: true });
  writeFileSync(OPENED, fingerprint());
} else if (command === 'seal') {
  if (existsSync(SEALED) && (!existsSync(OPENED) || readFileSync(OPENED, 'utf8') !== fingerprint())) {
    fail(`${SEALED} changed since ${PLAIN} was opened: move your copy aside, run \`node scripts/rider.mjs open\`, then redo your edits`);
  }
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const body = Buffer.concat([cipher.update(readFileSync(PLAIN)), cipher.final()]);
  writeFileSync(SEALED, Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64') + '\n');
  writeFileSync(OPENED, fingerprint());
  console.log(`Sealed ${PLAIN} into ${SEALED}`);
} else if (command === 'keygen') {
  if (existsSync(KEY_FILE)) fail(`${KEY_FILE} already exists`);
  mkdirSync(dirname(KEY_FILE), { recursive: true });
  writeFileSync(KEY_FILE, randomBytes(32).toString('base64') + '\n', { mode: 0o600 });
  console.log(`Wrote a new key to ${KEY_FILE}`);
} else {
  fail('usage: node scripts/rider.mjs open | seal | keygen');
}
