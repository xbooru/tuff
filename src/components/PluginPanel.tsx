import { useEffect, useRef, useState } from 'react';
import type { PluginView } from '../core/pluginHost';
import type { PluginStatus } from '../services/pluginManager';

export interface PluginPanelProps {
  statuses: PluginStatus[];
  commands: { id: string; name: string }[];
  views: PluginView[];
  scanning: boolean;
  sandboxNote: string;
  onToggle: (id: string, enabled: boolean) => void;
  onRunCommand: (id: string) => void;
  onRescan: () => void;
}

export function PluginPanel({
  statuses,
  commands,
  views,
  scanning,
  sandboxNote,
  onToggle,
  onRunCommand,
  onRescan,
}: PluginPanelProps) {
  return (
    <div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', paddingBottom: 8 }}>
        <span className="empty" style={{ padding: 0, flex: 1, textAlign: 'left' }}>
          {statuses.length} plugin{statuses.length === 1 ? '' : 's'} found
        </span>
        <button type="button" className="btn" onClick={onRescan} disabled={scanning}>
          {scanning ? 'Scanning…' : 'Rescan'}
        </button>
      </div>

      {statuses.length === 0 && (
        <p className="empty">
          No plugins. Install verified plugins from the catalog in Settings → Plugins.
        </p>
      )}

      {statuses.map((status) => (
        <div key={status.id} className={`plugin-card${status.state === 'error' || status.state === 'invalid' ? ' is-error' : ''}`}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h4 style={{ flex: 1 }}>{status.name}</h4>
            <button
              type="button"
              className={`btn${status.enabled ? ' is-active' : ''}`}
              onClick={() => onToggle(status.id, !status.enabled)}
            >
              {status.enabled ? 'Disable' : 'Enable'}
            </button>
          </div>
          <div className="meta">
            v{status.version} · {status.state}
            {status.state === 'loaded' && status.durationMs > 0 ? ` · ${status.durationMs}ms` : ''}
          </div>
          {status.description && <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>{status.description}</div>}
          {status.error && <div className="error">{status.error}</div>}
          {status.warnings.map((warning) => (
            <div key={warning} style={{ fontSize: 11.5, color: 'var(--warn)' }}>
              {warning}
            </div>
          ))}
        </div>
      ))}

      {commands.length > 0 && (
        <>
          <div className="panel-header">Commands ({commands.length})</div>
          <div className="chip-row">
            {commands.map((command) => (
              <button key={command.id} type="button" className="chip" onClick={() => onRunCommand(command.id)}>
                {command.name}
              </button>
            ))}
          </div>
        </>
      )}

      {views.length > 0 && (
        <>
          <div className="panel-header">Sidebar views ({views.length})</div>
          {views.map((view) => (
            <PluginViewHost key={`${view.id}`} view={view} />
          ))}
        </>
      )}

      <p className="empty" style={{ textAlign: 'left', marginTop: 12 }}>
        {sandboxNote}
      </p>
    </div>
  );
}

/**
 * Render a plugin-provided sidebar view.
 * The plugin builds DOM inside the container it is handed; we own the wrapper
 * and force a re-render by keying on the view id.
 */
export function PluginViewHost({ view }: { view: PluginView }) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    host.replaceChildren();
    setError(null);

    try {
      const result = view.render(host);
      if (result && typeof (result as Promise<void>).catch === 'function') {
        (result as Promise<void>).catch((err: Error) => setError(err.message));
      }
    } catch (err) {
      setError((err as Error).message);
    }
  }, [view]);

  return (
    <div>
      <div className="panel-header">{view.name}</div>
      <div ref={hostRef} className="plugin-view" />
      {error && (
        <div style={{ padding: '0 12px 8px', color: 'var(--danger)', fontSize: 11.5, fontFamily: 'var(--mono)' }}>
          {error}
        </div>
      )}
    </div>
  );
}
