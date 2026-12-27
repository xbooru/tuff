import { useMemo, useState } from 'react';
import type { SearchResult } from '../core/searchIndex';
import { segmentSnippet } from '../core/searchIndex';

export interface SearchPanelProps {
  search: (query: string, options?: { limit?: number; tagFilter?: string }) => SearchResult[];
  allTags: { tag: string; count: number }[];
  onOpen: (path: string) => void;
  stats: { documents: number; terms: number; postings: number };
}

export function SearchPanel({ search, allTags, onOpen, stats }: SearchPanelProps) {
  const [query, setQuery] = useState('');
  const [tagFilter, setTagFilter] = useState('');

  const results = useMemo(() => search(query, { limit: 50, tagFilter }), [query, tagFilter, search]);

  return (
    <div>
      <div style={{ padding: '0 0 8px' }}>
        <input
          className="field"
          placeholder="Search — try tag:graph or path:docs/"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Search notes"
        />
      </div>

      {allTags.length > 0 && (
        <div className="chip-row" style={{ padding: '0 0 8px' }}>
          <button
            type="button"
            className={`chip${tagFilter === '' ? ' is-active' : ''}`}
            onClick={() => setTagFilter('')}
          >
            all
          </button>
          {allTags.slice(0, 14).map(({ tag, count }) => (
            <button
              key={tag}
              type="button"
              className={`chip${tagFilter === tag ? ' is-active' : ''}`}
              onClick={() => setTagFilter(tagFilter === tag ? '' : tag)}
            >
              #{tag}
              <span className="count">{count}</span>
            </button>
          ))}
        </div>
      )}

      <p className="empty" style={{ textAlign: 'left', paddingTop: 0 }}>
        {results.length} result{results.length === 1 ? '' : 's'} · index holds {stats.documents} notes /{' '}
        {stats.terms} terms
      </p>

      <ul className="search-results">
        {results.map((result) => (
          <li
            key={result.id}
            className="search-hit"
            onClick={() => onOpen(result.path)}
            role="button"
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key === 'Enter') onOpen(result.path);
            }}
          >
            <div className="hit-title">{result.title}</div>
            <div className="hit-path">{result.path}</div>
            {result.snippet && (
              <div className="hit-snippet">
                {segmentSnippet(result.snippet, result.highlights).map((segment, index) =>
                  segment.hit ? (
                    <mark key={index}>{segment.text}</mark>
                  ) : (
                    <span key={index}>{segment.text}</span>
                  ),
                )}
              </div>
            )}
          </li>
        ))}
      </ul>

      {results.length === 0 && <p className="empty">No matches.</p>}
    </div>
  );
}