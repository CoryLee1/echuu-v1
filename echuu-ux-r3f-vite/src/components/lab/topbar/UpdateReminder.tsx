import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { Button } from '../ui/button';

const CURRENT_VERSION = '0.1.0';
const UPDATE_DISMISS_KEY = 'echuu-update-dismissed-version';

type VersionManifest = {
  latestVersion: string;
  minimumVersion?: string;
  downloadUrl?: string;
  releaseNotes?: string[];
};

function compareVersions(a: string, b: string) {
  const left = a.split('.').map((part) => Number(part) || 0);
  const right = b.split('.').map((part) => Number(part) || 0);
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i += 1) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function UpdateReminder() {
  const [manifest, setManifest] = useState<VersionManifest | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/echuu-version.json', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: VersionManifest | null) => {
        if (cancelled || !data?.latestVersion) return;
        const dismissedVersion = localStorage.getItem(UPDATE_DISMISS_KEY);
        if (dismissedVersion === data.latestVersion) return;
        if (compareVersions(data.latestVersion, CURRENT_VERSION) > 0) {
          setManifest(data);
        }
      })
      .catch(() => {
        // Update check is best-effort and should never block the editor.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!manifest) return null;

  const isRequired = manifest.minimumVersion
    ? compareVersions(manifest.minimumVersion, CURRENT_VERSION) > 0
    : false;

  return (
    <div className="fixed bottom-4 left-1/2 z-[70] w-[min(520px,calc(100vw-24px))] -translate-x-1/2 rounded-2xl border border-white/25 bg-black/70 p-3 text-white shadow-[0_18px_45px_rgba(0,0,0,0.28)] backdrop-blur-xl">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 rounded-full bg-white/12 p-2">
          <Download size={16} className="text-[var(--lab-cyan)]" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">
            Echuu Studio {manifest.latestVersion} 可下载
          </p>
          <p className="mt-1 text-xs leading-5 text-white/70">
            {isRequired ? '当前版本需要更新后继续使用。' : '发现新版本，建议下载以获得更稳定的 VRM 工作流。'}
          </p>
          {manifest.releaseNotes?.length ? (
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-white/62">
              {manifest.releaseNotes.slice(0, 3).map((note) => <li key={note}>{note}</li>)}
            </ul>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => manifest.downloadUrl ? window.open(manifest.downloadUrl, '_blank', 'noopener,noreferrer') : null}>
              下载更新
            </Button>
            {!isRequired ? (
              <Button
                size="sm"
                variant="ghost"
                className="text-white"
                onClick={() => {
                  localStorage.setItem(UPDATE_DISMISS_KEY, manifest.latestVersion);
                  setManifest(null);
                }}
              >
                稍后提醒
              </Button>
            ) : null}
          </div>
        </div>
        {!isRequired ? (
          <button
            type="button"
            aria-label="Dismiss update reminder"
            className="rounded-full p-1 text-white/60 transition hover:bg-white/10 hover:text-white"
            onClick={() => {
              localStorage.setItem(UPDATE_DISMISS_KEY, manifest.latestVersion);
              setManifest(null);
            }}
          >
            <X size={16} />
          </button>
        ) : null}
      </div>
    </div>
  );
}
