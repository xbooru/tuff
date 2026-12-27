const enc = new TextEncoder();
const dec = new TextDecoder();
export const KDF_ITERATIONS = 600_000;
const META = { version: 1, algorithm: 'AES-256-GCM', kdf: 'PBKDF2-SHA-256' };
const WRAP_AAD = enc.encode('tuff:vault:v1');
const bytes = (value) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
function text(value) {
  let binary = '';
  const source = new Uint8Array(value);
  for (let offset = 0; offset < source.length; offset += 0x8000) {
    binary += String.fromCharCode(...source.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}
const random = (size) => crypto.getRandomValues(new Uint8Array(size));
const noteAad = (id) => enc.encode(`tuff:note:v1:${id}`);

function validMeta(meta) {
  if (!meta || typeof meta !== 'object' || meta.version !== META.version || meta.kdf !== META.kdf) return false;
  if (meta.iterations !== KDF_ITERATIONS) return false;
  try {
    return bytes(meta.salt).length === 16 && bytes(meta.iv).length === 12 && bytes(meta.wrapped).length === 48;
  } catch {
    return false;
  }
}

async function deriveKek(passphrase, salt) {
  const material = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: KDF_ITERATIONS, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

async function importDek(raw) {
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function createVault(passphrase) {
  if (passphrase.length < 8) throw new Error('Пароль сейфа — минимум 8 символов');
  const salt = random(16);
  const iv = random(12);
  const raw = random(32);
  try {
    const kek = await deriveKek(passphrase, salt);
    const wrapped = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: WRAP_AAD }, kek, raw);
    return {
      meta: { ...META, iterations: KDF_ITERATIONS, salt: text(salt), iv: text(iv), wrapped: text(wrapped) },
      key: await importDek(raw),
    };
  } finally {
    raw.fill(0);
  }
}

export async function unlockVault(passphrase, meta) {
  if (!validMeta(meta)) throw new Error('Сейф повреждён или имеет неподдерживаемый формат');
  let raw = null;
  try {
    const kek = await deriveKek(passphrase, bytes(meta.salt));
    raw = new Uint8Array(await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes(meta.iv), additionalData: WRAP_AAD }, kek, bytes(meta.wrapped),
    ));
    if (raw.length !== 32) throw new Error('Неверный пароль');
    return await importDek(raw);
  } catch {
    throw new Error('Неверный пароль или повреждённый сейф');
  } finally {
    raw?.fill(0);
  }
}

export async function encryptNote(key, id, payload) {
  const iv = random(12);
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: noteAad(id) }, key, enc.encode(JSON.stringify(payload)),
  );
  return { version: 1, iv: text(iv), ciphertext: text(ciphertext) };
}

export async function decryptNote(key, id, envelope) {
  if (!envelope || envelope.version !== 1 || typeof envelope.iv !== 'string' || typeof envelope.ciphertext !== 'string') {
    throw new Error('Секретная заметка повреждена');
  }
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes(envelope.iv), additionalData: noteAad(id) }, key, bytes(envelope.ciphertext),
  );
  return JSON.parse(dec.decode(plain));
}
