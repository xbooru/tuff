import { useCallback, useMemo } from 'react';
import type { NoteRecord } from '../services/noteStore';
import { renderMarkdown } from '../core/markdown';
import { parseFrontmatter } from '../core/frontmatter';

export interface PreviewProps {
  note: NoteRecord | null;
  notes: readonly NoteRecord[];
  resolveLink: (target: string) => NoteRecord | null;
  openNote: (path: string) => void;
}

/**
 * Rendered Markdown view.
 *
 * The HTML comes from our own renderer and is inserted with `dangerouslySetInnerHTML`.
 * All note text is escaped inside that renderer before any markup is added, and
 * `javascript:` URLs are stripped, so a note cannot inject script into the app.
 */
export function Preview({ note, notes, resolveLink, openNote }: PreviewProps) {
  const html = useMemo(() => {
    if (!note) return '';
    return renderMarkdown(note.body, {
      resolveWikiLink: (target) => resolveLink(target) !== null,
      renderEmbed: (target) => {
        const embedded = resolveLink(target);
        if (!embedded) return null;
        const inner = parseFrontmatter(embedded.content);
        // Demote headings so an embed nests under the host note's outline.
        const innerHtml = renderMarkdown(inner.body, { resolveWikiLink: (t) => resolveLink(t) !== null })
          .replace(/<h1([^>]*)>/g, '<h2$1>')
          .replace(/<\/h1>/g, '</h2>');
        return (
          `<section class="md-embed-body" data-embed="${escapeAttribute(embedded.path)}">` +
          `<strong>${escapeAttribute(embedded.title)}</strong>${innerHtml}</section>`
        );
      },
    });
  }, [note, resolveLink, notes]);

  /** Delegated click handling for wikilinks, internal links and task checkboxes. */
  const handleClick = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      const target = event.target as HTMLElement;

      const checkbox = target.closest('.md-checkbox') as HTMLInputElement | null;
      if (checkbox) {
        if (note && !checkbox.readOnly) {
          const line = Number(checkbox.dataset.taskLine ?? '-1');
          toggleTask(note, line, checkbox.checked);
        }
        event.preventDefault();
        return;
      }

      const link = target.closest('[data-wikilink]') as HTMLElement | null;
      if (link) {
        const wikiTarget = link.dataset.wikilink ?? '';
        const resolved = resolveLink(wikiTarget);
        if (resolved) openNote(resolved.path);
        event.preventDefault();
        return;
      }

      // In-page links either carry a heading fragment or the heading id itself.
      const anchor = target.closest('a') as HTMLAnchorElement | null;
      const href = anchor?.getAttribute('href') ?? '';
      if (anchor && href.startsWith('#')) {
        const id = anchor.dataset.heading ? slugify(anchor.dataset.heading) : href.slice(1);
        const element = id ? document.getElementById(id) : null;
        event.preventDefault();
        if (element) element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [note, resolveLink, openNote],
  );

  if (!note) {
    return (
      <div className="editor-pane">
        <p className="empty">Nothing to preview.</p>
      </div>
    );
  }

  return (
    <div className="editor-pane">
      <div className="pane-label">Preview</div>
      <div className="preview" onClick={handleClick} dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}

/** Match the heading ids produced by the Markdown renderer. */
function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .slice(0, 80);
}

function escapeAttribute(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Flip `[ ]` / `[x]` on a task line and write the note back through `onChange`. */
function toggleTask(note: NoteRecord, line: number, checked: boolean): void {
  const lines = note.content.split('\n');
  if (line < 0 || line >= lines.length) return;
  lines[line] = lines[line].replace(/^(\s*[-*+]\s+)\[[ xX]\]/, `$1[${checked ? 'x' : ' '}]`);
  window.dispatchEvent(
    new CustomEvent('open-obsidian:replace-note', { detail: { path: note.path, content: lines.join('\n') } }),
  );
}