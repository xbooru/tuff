import type { NoteRecord } from '../services/noteStore';
import { normalizePropertyValue } from '../core/frontmatter';

export interface NoteDetailsProps {
  note: NoteRecord | null;
  backlinks: string[];
  outgoing: string[];
  onOpen: (path: string) => void;
}

/** Properties (frontmatter) plus outgoing links and backlinks. */
export function NoteDetails({ note, backlinks, outgoing, onOpen }: NoteDetailsProps) {
  if (!note) return null;

  const entries = Object.entries(note.frontmatter).filter(([, value]) => value !== undefined);

  return (
    <section className="panel">
      <div className="panel-header">
        Note details
        <span style={{ marginLeft: 'auto', textTransform: 'none' }}>
          {note.words} words · {note.characters} chars
        </span>
      </div>

      {note.frontmatterErrors.length > 0 && (
        <div className="banner is-warn" style={{ borderBottom: 'none' }}>
          Frontmatter: {note.frontmatterErrors.join('; ')}
        </div>
      )}

      {entries.length === 0 ? (
        <p className="empty">
          No properties. Add a <code>---</code> fenced block at the top of the note.
        </p>
      ) : (
        <dl className="properties">
          {entries.map(([key, value]) => {
            const normalized = normalizePropertyValue(value);
            return (
              <div key={key} style={{ display: 'contents' }}>
                <dt title={key}>{key}</dt>
                <dd>
                  {normalized.kind === 'list' ? (
                    normalized.items.length === 0 ? (
                      <span style={{ color: 'var(--text-faint)' }}>—</span>
                    ) : (
                      normalized.items.map((item, index) => (
                        <span key={`${item}-${index}`} className="chip" style={{ marginRight: 5 }}>
                          {item}
                        </span>
                      ))
                    )
                  ) : (
                    normalized.items.join(', ')
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
      )}

      {note.tags.length > 0 && (
        <>
          <div className="panel-header">Tags</div>
          <div className="chip-row">
            {note.tags.map((tag) => (
              <span key={tag} className="chip" style={{ cursor: 'default' }}>
                #{tag}
              </span>
            ))}
          </div>
        </>
      )}

      <div className="panel-header">
        Backlinks <span style={{ marginLeft: 6 }}>({backlinks.length})</span>
      </div>
      {backlinks.length === 0 ? (
        <p className="empty">No note links here yet.</p>
      ) : (
        <ul className="search-results" style={{ padding: '0 8px 8px' }}>
          {backlinks.map((path) => (
            <li
              key={path}
              className="search-hit"
              onClick={() => onOpen(path)}
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === 'Enter') onOpen(path);
              }}
            >
              <div className="hit-title">{basename(path)}</div>
              <div className="hit-path">links here</div>
            </li>
          ))}
        </ul>
      )}

      <div className="panel-header">
        Links out <span style={{ marginLeft: 6 }}>({outgoing.length})</span>
      </div>
      {outgoing.length === 0 ? (
        <p className="empty">This note links nowhere yet.</p>
      ) : (
        <ul className="search-results" style={{ padding: '0 8px 8px' }}>
          {outgoing.map((path) => (
            <li key={path} className="search-hit" onClick={() => onOpen(path)} role="button" tabIndex={0}>
              <div className="hit-title">{basename(path)}</div>
              <div className="hit-path">{path}</div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function basename(path: string): string {
  return path.split('/').pop()?.replace(/\.md$/, '') ?? path;
}