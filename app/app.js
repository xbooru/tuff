import { createVault, unlockVault, encryptNote, decryptNote } from './crypto.js';
import { renderMarkdown } from './markdown.js';

const $ = (id) => document.getElementById(id);
const ui = {
  tabNotes: $('tab-notes'), tabSecrets: $('tab-secrets'), lock: $('lock'),
  search: $('search'), list: $('list'), newNote: $('new'),
  editor: $('editor'), title: $('title'), body: $('body'), rendered: $('rendered'),
  preview: $('preview'), remove: $('delete'), status: $('status'), empty: $('empty'),
  gate: $('gate'), gateTitle: $('gate-title'), gateText: $('gate-text'),
  gateForm: $('gate-form'), pass: $('pass'), confirm: $('confirm'),
  gateSubmit: $('gate-submit'), gateError: $('gate-error'),
};
const state = {
  view: 'notes', notes: [], secrets: [], activeId: null,
  key: null, meta: null, vault: 'loading', generation: 0,
  preview: false, query: '',
};

function request(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

let database;
function db() {
  if (!database) {
    database = new Promise((resolve, reject) => {
      const open = indexedDB.open('tuff', 1);
      open.onupgradeneeded = () => {
        const d = open.result;
        if (!d.objectStoreNames.contains('notes')) d.createObjectStore('notes', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('secrets')) d.createObjectStore('secrets', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'id' });
      };
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
  }
  return database;
}

async function all(store) {
  const d = await db();
  return request(d.transaction(store, 'readonly').objectStore(store).getAll());
}

async function get(store, key) {
  const d = await db();
  return request(d.transaction(store, 'readonly').objectStore(store).get(key));
}

async function put(store, value) {
  const d = await db();
  const tx = d.transaction(store, 'readwrite');
  tx.objectStore(store).put(value);
  await new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

async function remove(store, id) {
  const d = await db();
  const tx = d.transaction(store, 'readwrite');
  tx.objectStore(store).delete(id);
  await new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

const sortNotes = (items) => items.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
const activeList = () => state.view === 'notes' ? state.notes : state.secrets;
const activeNote = () => activeList().find((note) => note.id === state.activeId) || null;
const titleOf = (note) => note.title.trim() || (state.view === 'secrets' ? 'Секретная заметка' : 'Без названия');

function activateFirst() {
  state.activeId = activeList()[0]?.id || null;
}

function setStatus(message) {
  ui.status.textContent = message;
}

let saveTimer = null;
function scheduleSave() {
  setStatus('Сохраняем…');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { void saveCurrent(); }, 300);
}

async function saveCurrent() {
  clearTimeout(saveTimer);
  const note = activeNote();
  if (!note) return;
  note.updatedAt = Date.now();
  try {
    if (state.view === 'notes') {
      await put('notes', { ...note });
    } else {
      if (!state.key) return;
      const key = state.key;
      const generation = state.generation;
      const envelope = await encryptNote(key, note.id, { title: note.title, body: note.body, updatedAt: note.updatedAt });
      if (state.generation !== generation || state.key !== key) return;
      await put('secrets', { id: note.id, envelope, updatedAt: note.updatedAt });
    }
    setStatus('Сохранено');
    renderList();
  } catch {
    setStatus('Не удалось сохранить');
  }
}

async function flushSave() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
    await saveCurrent();
  }
}

function renderList() {
  const query = state.query.trim().toLowerCase();
  const items = activeList().filter((note) => (
    !query || note.title.toLowerCase().includes(query) || note.body.toLowerCase().includes(query)
  ));
  ui.list.replaceChildren();
  for (const note of items) {
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = titleOf(note);
    button.classList.toggle('is-active', note.id === state.activeId);
    button.addEventListener('click', async () => {
      if (note.id === state.activeId) return;
      await flushSave();
      state.activeId = note.id;
      state.preview = false;
      render();
    });
    li.appendChild(button);
    ui.list.appendChild(li);
  }
}

function renderEditor() {
  const note = activeNote();
  ui.editor.hidden = !note;
  ui.empty.hidden = Boolean(note);
  if (!note) return;
  ui.title.value = note.title;
  ui.body.value = note.body;
  ui.body.hidden = state.preview;
  ui.title.hidden = state.preview;
  ui.rendered.hidden = !state.preview;
  ui.preview.textContent = state.preview ? 'Редактировать' : 'Предпросмотр';
  if (state.preview) ui.rendered.innerHTML = renderMarkdown(note.body);
  setStatus('Сохранено');
}

function renderGate() {
  const setup = state.vault === 'none';
  ui.gateTitle.textContent = setup ? 'Секретный сейф' : 'Секреты под замком';
  ui.gateText.textContent = setup
    ? 'Пароль шифрует заголовки и текст секретных заметок. Он не сохраняется и не восстанавливается.'
    : 'Введи пароль сейфа. После блокировки или перезагрузки содержимое снова недоступно.';
  ui.confirm.hidden = !setup;
  ui.gateSubmit.textContent = setup ? 'Создать сейф' : 'Открыть сейф';
  ui.gateError.textContent = '';
}

function render() {
  const notesView = state.view === 'notes';
  ui.tabNotes.classList.toggle('is-active', notesView);
  ui.tabSecrets.classList.toggle('is-active', !notesView);
  ui.lock.hidden = !(!notesView && state.vault === 'ready');
  const secretLocked = !notesView && state.vault !== 'ready';
  ui.newNote.hidden = secretLocked;
  ui.search.hidden = secretLocked;
  ui.gate.hidden = !secretLocked;
  ui.editor.hidden = true;
  ui.empty.hidden = true;
  if (secretLocked) {
    renderGate();
  } else {
    renderEditor();
    if (!activeNote()) {
      ui.empty.hidden = false;
      ui.empty.textContent = notesView
        ? 'Пока нет заметок. Нажми «+ Новая» — всё сохранится на этом устройстве.'
        : 'Пока нет секретных заметок. Нажми «+ Новая» — заголовок и текст будут зашифрованы.';
    }
  }
  renderList();
}

async function createNote() {
  if (state.view === 'secrets' && state.vault !== 'ready') return;
  await flushSave();
  const note = { id: crypto.randomUUID(), title: '', body: '', updatedAt: Date.now() };
  activeList().unshift(note);
  state.activeId = note.id;
  state.preview = false;
  render();
  ui.title.focus();
}

async function deleteNote() {
  const note = activeNote();
  if (!note) return;
  if (!window.confirm('Удалить заметку? Это действие нельзя отменить.')) return;
  clearTimeout(saveTimer);
  saveTimer = null;
  await remove(state.view === 'notes' ? 'notes' : 'secrets', note.id);
  const list = activeList();
  const index = list.findIndex((item) => item.id === note.id);
  if (index >= 0) list.splice(index, 1);
  state.activeId = list[Math.max(0, index - 1)]?.id || null;
  state.preview = false;
  render();
}

function lockVault() {
  state.generation += 1;
  state.key = null;
  state.secrets = [];
  state.activeId = null;
  state.preview = false;
  clearTimeout(idleTimer);
  if (state.meta) state.vault = 'locked';
  if (state.view === 'secrets') render();
}

let idleTimer = null;
function touchLock() {
  if (state.view !== 'secrets' || !state.key) return;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => lockVault(), 120_000);
}

async function loadSecrets(key, generation) {
  const records = await all('secrets');
  const result = [];
  for (const record of records) {
    try {
      const payload = await decryptNote(key, record.id, record.envelope);
      if (state.generation !== generation || state.key !== key) return [];
      result.push({ id: record.id, title: payload.title || '', body: payload.body || '', updatedAt: payload.updatedAt || record.updatedAt || 0 });
    } catch {
      // повреждённая или чужая запись не должна ронять остальные
    }
  }
  return sortNotes(result);
}

function titleFromLava(path, raw) {
  const name = path.split('/').pop().replace(/\.md$/i, '');
  const front = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(raw);
  if (!front) return { title: name, body: raw };
  const declared = /^title:\s*(.+)$/m.exec(front[1]);
  return {
    title: declared ? declared[1].trim().replace(/^['"]|['"]$/g, '') : name,
    body: raw.slice(front[0].length),
  };
}

async function importLavaNotes() {
  if (await get('meta', 'lava-import')) return;
  let old;
  try {
    old = await new Promise((resolve, reject) => {
      const open = indexedDB.open('lava');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
  } catch {
    return;
  }
  if (!old.objectStoreNames.contains('note-cache')) {
    old.close();
    return;
  }
  try {
    const tx = old.transaction('note-cache', 'readonly');
    const store = tx.objectStore('note-cache');
    const [keys, values] = await Promise.all([request(store.getAllKeys()), request(store.getAll())]);
    const cache = new Map(keys.map((key, index) => [String(key), values[index]]));
    const deleted = new Set([...cache.keys()]
      .filter((key) => key.startsWith('vault:deleted:') && cache.get(key))
      .map((key) => key.slice('vault:deleted:'.length)));
    let imported = 0;
    for (const key of cache.keys()) {
      if (!key.startsWith('vault:note:')) continue;
      const path = key.slice('vault:note:'.length);
      if (deleted.has(path) || typeof cache.get(key) !== 'string') continue;
      const { title, body } = titleFromLava(path, cache.get(key));
      await put('notes', { id: crypto.randomUUID(), title, body, updatedAt: Date.now() - imported, fromLava: path });
      imported += 1;
    }
    await put('meta', { id: 'lava-import', imported, at: Date.now() });
  } finally {
    old.close();
  }
}

async function openSecret() {
  const setup = state.vault === 'none';
  const passphrase = ui.pass.value;
  ui.gateError.textContent = '';
  if (setup) {
    if (passphrase.length < 8) { ui.gateError.textContent = 'Пароль сейфа — минимум 8 символов'; return; }
    if (passphrase !== ui.confirm.value) { ui.gateError.textContent = 'Пароли не совпадают'; return; }
  }
  const generation = state.generation;
  ui.gateSubmit.disabled = true;
  try {
    if (setup) {
      const { meta, key } = await createVault(passphrase);
      if (state.generation !== generation) return;
      const stored = { id: 'vault', ...meta };
      await put('meta', stored);
      if (state.generation !== generation) return;
      state.meta = stored;
      state.key = key;
      state.vault = 'ready';
      state.secrets = [];
    } else {
      const key = await unlockVault(passphrase, state.meta);
      if (state.generation !== generation) return;
      state.key = key;
      const secrets = await loadSecrets(key, generation);
      if (state.generation !== generation) return;
      state.vault = 'ready';
      state.secrets = secrets;
    }
    ui.pass.value = '';
    ui.confirm.value = '';
    activateFirst();
    touchLock();
    render();
  } catch (error) {
    if (state.generation !== generation) return;
    ui.gateError.textContent = error instanceof Error ? error.message : 'Не удалось открыть сейф';
    ui.pass.value = '';
    ui.pass.focus();
  } finally {
    ui.gateSubmit.disabled = false;
  }
}

async function boot() {
  try {
    await importLavaNotes();
    state.notes = sortNotes(await all('notes'));
    state.meta = await get('meta', 'vault') || null;
    state.vault = state.meta ? 'locked' : 'none';
    activateFirst();
  } catch {
    state.vault = 'none';
    setStatus('Хранилище недоступно');
  }
  render();
}

ui.tabNotes.addEventListener('click', async () => {
  if (state.view === 'notes') return;
  await flushSave();
  lockVault();
  state.view = 'notes';
  state.query = '';
  ui.search.value = '';
  activateFirst();
  render();
});
ui.tabSecrets.addEventListener('click', async () => {
  if (state.view === 'secrets') return;
  await flushSave();
  state.view = 'secrets';
  state.query = '';
  ui.search.value = '';
  activateFirst();
  render();
});
ui.newNote.addEventListener('click', () => { void createNote(); });
ui.remove.addEventListener('click', () => { void deleteNote(); });
ui.lock.addEventListener('click', () => lockVault());
ui.search.addEventListener('input', () => { state.query = ui.search.value; renderList(); });
ui.title.addEventListener('input', () => {
  const note = activeNote();
  if (!note) return;
  note.title = ui.title.value;
  scheduleSave();
  touchLock();
});
ui.body.addEventListener('input', () => {
  const note = activeNote();
  if (!note) return;
  note.body = ui.body.value;
  scheduleSave();
  touchLock();
});
ui.preview.addEventListener('click', async () => {
  await flushSave();
  state.preview = !state.preview;
  renderEditor();
});
ui.gateForm.addEventListener('submit', (event) => {
  event.preventDefault();
  void openSecret();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) lockVault(); });
window.addEventListener('pagehide', () => { lockVault(); });
document.addEventListener('pointerdown', touchLock, { passive: true });
document.addEventListener('keydown', touchLock);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('../sw.js').catch(() => {});
}
void boot();
