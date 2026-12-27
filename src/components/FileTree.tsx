import { useMemo, useState } from 'react';
import type { NoteRecord } from '../services/noteStore';

export interface FileTreeProps {
  notes: readonly NoteRecord[];
  activePath: string | null;
  onOpen: (path: string) => void;
  onCreate: (name?: string) => void;
  readOnly: boolean;
}

/** Folder tree built from vault-relative paths. */
export function FileTree({ notes, activePath, onOpen, onCreate, readOnly }: FileTreeProps) {
  const [filter, setFilter] = useState('');

  const grouped = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    const matching = needle
      ? notes.filter((n) => n.title.toLowerCase().includes(needle) || n.path.toLowerCase().includes(needle))
      : [...notes];

    const byFolder = new Map<string, NoteRecord[]>();
    for (const note of matching.sort((a, b) => a.path.localeCompare(b.path))) {
      const segments = note.path.split('/');
      const folder = segments.length > 1 ? segments.slice(0, -1).join('/') : '';
      const bucket = byFolder.get(folder) ?? [];
      bucket.push(note);
      byFolder.set(folder, bucket);
    }
    return [...byFolder.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [notes, filter]);

  return (
    <div>
      <div style={{ padding: '0 0 8px' }}>
        <input
          className="field"
          placeholder="Filter notes…"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          aria-label="Filter notes by name"
        />
      </div>

      {grouped.length === 0 && <p className="empty">No notes match.</p>}

      {grouped.map(([folder, items]) => (
        <div className="tree-group" key={folder || 'root'}>
          {folder && (
            <div className="tree-folder" title={folder}>
              {folder}
            </div>
          )}
          {items.map((note) => (
            <button
              key={note.path}
              type="button"
              className={`file-row${note.path === activePath ? ' is-active' : ''}`}
              onClick={() => onOpen(note.path)}
              title={note.path}
            >
              <span className="name">{note.title}</span>
              {note.tags.length > 0 && <span className="mini-tag">#{note.tags[0]}</span>}
            </button>
          ))}
        </div>
      ))}

      {!readOnly && (
        <button
          type="button"
          className="btn"
          style={{ width: '100%', marginTop: 6 }}
          onClick={() => onCreate()}
        >
          + New note
        </button>
      )}
    </div>
  );
}