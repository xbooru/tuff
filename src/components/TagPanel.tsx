import { useMemo, useState } from 'react';
import type { TagCount } from '../services/noteStore';

export interface TagPanelProps {
  tags: TagCount[];
  onShowAll: (tag: string) => void;
  onOpen: (path: string) => void;
  queryTags: (tag: string) => string[];
}

/** Tag index grouped by top-level tag, with a note list per tag. */
export function TagPanel({ tags, onShowAll, onOpen, queryTags }: TagPanelProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const [filter, setFilter] = useState('');

  const needle = filter.trim().toLowerCase().replace(/^#/, '');
  const visible = useMemo(
    () => (needle ? tags.filter((t) => t.tag.toLowerCase().includes(needle)) : tags),
    [tags, needle],
  );

  const groups = useMemo(() => {
    const map = new Map<string, TagCount[]>();
    for (const entry of visible) {
      const root = entry.tag.split('/')[0];
      map.set(root, [...(map.get(root) ?? []), entry]);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [visible]);

  const selectedNotes = selected ? queryTags(selected) : [];

  return (
    <div>
      <div style={{ padding: '0 0 8px' }}>
        <input
          className="field"
          placeholder="Filter tags…"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          aria-label="Filter tags"
        />
      </div>

      {groups.length === 0 && <p className="empty">No tags yet. Add <code>#one</code> to a note.</p>}

      {groups.map(([root, entries]) => (
        <div className="tree-group" key={root}>
          <div className="tree-folder">#{root}</div>
          <div className="chip-row" style={{ padding: '0 0 4px' }}>
            {entries.map((entry) => (
              <button
                key={entry.tag}
                type="button"
                className={`chip${selected === entry.tag ? ' is-active' : ''}`}
                onClick={() => setSelected(selected === entry.tag ? null : entry.tag)}
                title={`${entry.count} note${entry.count === 1 ? '' : 's'}`}
              >
                {entry.tag === root ? '·' : entry.tag.split('/').slice(1).join('/')}
                <span className="count">{entry.count}</span>
              </button>
            ))}
          </div>
        </div>
      ))}

      {selected && (
        <>
          <div className="panel-header">
            Notes tagged #{selected}
            <button type="button" className="btn" style={{ marginLeft: 'auto' }} onClick={() => onShowAll(selected)}>
              Show in Files
            </button>
          </div>
          <ul className="search-results">
            {selectedNotes.map((path) => (
              <li key={path} className="search-hit" onClick={() => onOpen(path)} role="button" tabIndex={0}>
                <div className="hit-title">{path.split('/').pop()?.replace(/\.md$/, '')}</div>
                <div className="hit-path">{path}</div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}