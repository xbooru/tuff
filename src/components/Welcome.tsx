export interface WelcomeProps {
  vaultName: string;
  supportsFolders: boolean;
  busy: boolean;
  error: string | null;
  onOpenFolder: () => void;
  onOpenDemo: () => void;
  onImport: (file: File) => void;
}

/** First-run screen: choose a folder, open the demo vault, or import an archive. */
export function Welcome({ vaultName, supportsFolders, busy, error, onOpenFolder, onOpenDemo, onImport }: WelcomeProps) {
  return (
    <div className="welcome">
      <div className="welcome-card">
        <h1>open-obsidian</h1>
        <p>
          A <strong>local-first Markdown knowledge base</strong> that runs entirely in your browser. Your notes stay as
          plain <code>.md</code> files in a folder you own — no account, no server, no telemetry.
        </p>

        <h2>Choose a vault</h2>
        <p>
          A <em>vault</em> is just a folder of Markdown files. Point open-obsidian at one and it will index the notes,
          links, tags and properties it finds.
        </p>

        <div className="welcome-actions">
          <button type="button" className="btn is-primary" onClick={onOpenFolder} disabled={busy}>
            Open folder…
          </button>
          <button type="button" className="btn" onClick={onOpenDemo} disabled={busy}>
            Try the demo vault
          </button>
          <label className="btn" style={{ display: 'inline-block' }}>
            Import .zip
            <input
              type="file"
              accept=".zip,application/zip"
              style={{ display: 'none' }}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) onImport(file);
                event.target.value = '';
              }}
            />
          </label>
        </div>

        {!supportsFolders && (
          <p style={{ color: 'var(--warn)', marginTop: 12 }}>
            This browser does not support the File System Access API, so “Open folder…” is unavailable. Use Chrome,
            Edge or Opera for direct folder access, or work in the in-memory demo vault and import/export from there.
          </p>
        )}

        {error && <p style={{ color: 'var(--danger)' }}>{error}</p>}

        {vaultName && <p style={{ marginTop: 12 }}>Current vault: <strong>{vaultName}</strong></p>}

        <p className="welcome-note">
          Not affiliated with Obsidian or Obsidian.md Inc. This is an independent clean-room reimplementation; see{' '}
          <code>NOTICE.md</code>. Your files never leave this machine — open-obsidian makes no network requests.
        </p>
      </div>
    </div>
  );
}