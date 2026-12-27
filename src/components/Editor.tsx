import { useEffect, useMemo, useRef, useState } from 'react';
import type { NoteRecord } from '../services/noteStore';
import { suggestLinks, type LinkableNote } from '../core/wikilinks';

interface AutocompleteState {
  /** Query typed after `[[`. */
  query: string;
  /** Caret position where the `[[` was typed. */
  start: number;
  /** Caret position where the link ends. */
  end: number;
  /** Screen position of the `[[` for anchoring the popup. */
  top: number;
  left: number;
}

/**
 * Find the `[[` that opens the link the caret currently sits in.
 * Returns null when the caret is not inside a wiki link.
 */
function findOpenLink(text: string, caret: number): AutocompleteState | null {
  const before = text.slice(0, caret);
  const open = before.lastIndexOf('[[');
  if (open === -1) return null;

  const between = before.slice(open + 2);
  // A newline, a closing bracket, or another `[[` means this link is closed.
  if (between.includes('\n') || between.includes(']]') || between.includes('[[')) return null;

  return { query: between, start: open, end: caret, top: 0, left: 0 };
}

export interface EditorProps {
  note: NoteRecord | null;
  notes: readonly NoteRecord[];
  readOnly: boolean;
  onChange: (path: string, content: string) => void;
}

export function Editor({ note, notes, readOnly, onChange }: EditorProps) {
  const [draft, setDraft] = useState('');
  const [path, setPath] = useState<string | null>(null);
  const [popup, setPopup] = useState<AutocompleteState | null>(null);
  const [selected, setSelected] = useState(0);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const savedPathRef = useRef<string | null>(null);

  // Reset the buffer when a different note is opened.
  useEffect(() => {
    if (!note) return;
    if (note.path === path && savedPathRef.current === note.content) return;
    setDraft(note.content);
    setPath(note.path);
    savedPathRef.current = note.content;
    setPopup(null);
  }, [note, path]);

  const linkables = useMemo<LinkableNote[]>(
    () => notes.map((n) => ({ path: n.path, title: n.title })),
    [notes],
  );

  const suggestions = useMemo(
    () => (popup ? suggestLinks(popup.query, linkables, 8) : []),
    [popup, linkables],
  );

  const reportChange = (next: string): void => {
    setDraft(next);
    savedPathRef.current = next;
    if (path) onChange(path, next);
  };

  const handleChange = (event: React.ChangeEvent<HTMLTextAreaElement>): void => {
    const next = event.target.value;
    const caret = event.target.selectionStart;
    reportChange(next);
    setPopup(findOpenLink(next, caret));
    setSelected(0);
  };

  /** Replace the in-progress `[[query` with a completed link. */
  const accept = (title: string): void => {
    if (!popup) return;
    const next = `${draft.slice(0, popup.start)}[[${title}]]${draft.slice(popup.end)}`;
    const caret = popup.start + title.length + 4;
    reportChange(next);
    setPopup(null);

    requestAnimationFrame(() => {
      const node = textareaRef.current;
      if (!node) return;
      node.focus();
      node.setSelectionRange(caret, caret);
    });
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>): void => {
    if (popup && suggestions.length > 0) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setSelected((s) => (s + 1) % suggestions.length);
        return;
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        setSelected((s) => (s - 1 + suggestions.length) % suggestions.length);
        return;
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault();
        accept(suggestions[selected].title);
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        setPopup(null);
        return;
      }
    }

    if (event.key !== 'Tab' || event.shiftKey || readOnly) return;
    event.preventDefault();
    const node = event.currentTarget;
    const start = node.selectionStart;
    const next = `${draft.slice(0, start)}  ${draft.slice(node.selectionEnd)}`;
    reportChange(next);
    requestAnimationFrame(() => node.setSelectionRange(start + 2, start + 2));
  };

  const handleClick = (event: React.MouseEvent<HTMLTextAreaElement>): void => {
    setPopup(findOpenLink(draft, event.currentTarget.selectionStart));
  };

  if (!note) {
    return (
      <div className="editor-pane">
        <p className="empty">No note is open. Pick one from the sidebar.</p>
      </div>
    );
  }

  return (
    <div className="editor-pane">
      <div className="pane-label">{readOnly ? `${note.path} (read-only)` : note.path}</div>
      <textarea
        ref={textareaRef}
        className="editor-textarea"
        value={draft}
        spellCheck={false}
        readOnly={readOnly}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onClick={handleClick}
        aria-label={`Markdown source of ${note.title}`}
      />
      {popup && suggestions.length > 0 && (
        <div className="autocomplete" role="listbox" aria-label="Wikilink suggestions">
          {suggestions.map((item, index) => (
            <div
              key={item.path}
              role="option"
              aria-selected={index === selected}
              className={`autocomplete-item${index === selected ? ' is-selected' : ''}`}
              onMouseEnter={() => setSelected(index)}
              onMouseDown={(event) => {
                event.preventDefault();
                accept(item.title);
              }}
            >
              <span>{item.title}</span>
              <span className="hint">{item.path}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}