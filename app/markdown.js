const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ESC[char]);
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/;

function safeUrl(raw) {
  const href = raw.trim();
  if (!href || CONTROL.test(href)) return null;
  if (!/^(https?:|mailto:)/i.test(href)) return null;
  try {
    return new URL(href).href;
  } catch {
    return null;
  }
}

function inline(value) {
  const code = [];
  let html = escapeHtml(value.replace(/`([^`\n]+)`/g, (_, content) => {
    code.push(content);
    return `\u0000${code.length - 1}\u0000`;
  }));
  html = html.replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (original, label, raw) => {
    const href = safeUrl(raw.replace(/&amp;/g, '&'));
    return href ? `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${label}</a>` : original;
  });
  html = html
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  return html.replace(/\u0000(\d+)\u0000/g, (original, index) => (
    code[Number(index)] === undefined ? original : `<code>${escapeHtml(code[Number(index)])}</code>`
  ));
}

export function renderMarkdown(source) {
  const lines = String(source ?? '').replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let paragraph = [];
  let list = null;
  let fenced = null;
  const flushParagraph = () => {
    if (paragraph.length) out.push(`<p>${inline(paragraph.join(' '))}</p>`);
    paragraph = [];
  };
  const flushList = () => {
    if (list) out.push(`<${list.tag}>${list.items.map((item) => `<li>${inline(item)}</li>`).join('')}</${list.tag}>`);
    list = null;
  };
  for (const line of lines) {
    if (fenced) {
      if (/^```\s*$/.test(line)) {
        out.push(`<pre><code>${escapeHtml(fenced.join('\n'))}</code></pre>`);
        fenced = null;
      } else fenced.push(line);
      continue;
    }
    if (/^```/.test(line)) { flushParagraph(); flushList(); fenced = []; continue; }
    if (!line.trim()) { flushParagraph(); flushList(); continue; }
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading) { flushParagraph(); flushList(); const level = heading[1].length; out.push(`<h${level}>${inline(heading[2])}</h${level}>`); continue; }
    const item = /^\s*[-*]\s+(.*)$/.exec(line);
    if (item) { flushParagraph(); if (!list) list = { tag: 'ul', items: [] }; list.items.push(item[1]); continue; }
    const ordered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (ordered) { flushParagraph(); if (!list) list = { tag: 'ol', items: [] }; list.items.push(ordered[1]); continue; }
    if (list) { list.items[list.items.length - 1] += ` ${line}`; continue; }
    paragraph.push(line);
  }
  if (fenced) out.push(`<pre><code>${escapeHtml(fenced.join('\n'))}</code></pre>`);
  flushParagraph();
  flushList();
  return out.join('\n');
}
