import { useState } from 'react';
import { Code2, Download, Eye, X } from 'lucide-react';
import type { GeneratedSite } from '../services/bagleyBrain';

interface SitePreviewModalProps {
  site: GeneratedSite | null;
  onClose: () => void;
}

export function SitePreviewModal({ site, onClose }: SitePreviewModalProps) {
  const [tab, setTab] = useState<'preview' | 'code'>('preview');
  if (!site) return null;

  const handleDownload = () => {
    const blob = new Blob([site.html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${site.title.toLowerCase().replace(/[^a-zа-я0-9]+/gi, '_') || 'bagley_site'}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="panel"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 960,
          height: '84vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div className="viewport-header">
          <strong style={{ color: 'var(--accent)' }}>SITE STUDIO // {site.title}</strong>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              className={`btn ${tab === 'preview' ? 'active' : ''}`}
              onClick={() => setTab('preview')}
            >
              <Eye size={13} />
              <span>Превью</span>
            </button>
            <button
              type="button"
              className={`btn ${tab === 'code' ? 'active' : ''}`}
              onClick={() => setTab('code')}
            >
              <Code2 size={13} />
              <span>HTML</span>
            </button>
            <button type="button" className="btn" onClick={handleDownload}>
              <Download size={13} />
              <span>Скачать</span>
            </button>
            <button type="button" className="btn" onClick={onClose}>
              <X size={14} />
            </button>
          </div>
        </div>

        <div style={{ flex: 1, minHeight: 0, background: '#050608' }}>
          {tab === 'preview' ? (
            <iframe
              title={site.title}
              srcDoc={site.html}
              sandbox="allow-scripts"
              style={{ width: '100%', height: '100%', border: 0, background: '#fff' }}
            />
          ) : (
            <pre
              style={{
                margin: 0,
                padding: 16,
                height: '100%',
                overflow: 'auto',
                fontFamily: 'JetBrains Mono, monospace',
                fontSize: 12,
                lineHeight: 1.5,
                color: '#e5e7eb',
              }}
            >
              {site.html}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
