import { getVersion } from '@tauri-apps/api/app';
import { relaunch } from '@tauri-apps/plugin-process';
import { check, type Update } from '@tauri-apps/plugin-updater';

export interface UpdateStatusPayload {
  status:
    | 'idle'
    | 'checking'
    | 'available'
    | 'downloading'
    | 'downloaded'
    | 'installing'
    | 'not-available'
    | 'error'
    | 'unconfigured';
  version?: string;
  progressPct?: number;
  message?: string;
}

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function getDesktopVersion(): Promise<string> {
  if (!isTauriRuntime()) return __APP_VERSION__;
  try {
    return await getVersion();
  } catch {
    return __APP_VERSION__;
  }
}

let pendingUpdate: Update | null = null;
let inFlightCheck = false;
let isInstalling = false;

export async function checkDesktopUpdate(
  onProgress?: (payload: UpdateStatusPayload) => void
): Promise<UpdateStatusPayload> {
  if (!isTauriRuntime()) {
    return {
      status: 'unconfigured',
      message: 'Mode navigateur : utilisez l’application Windows (.exe) pour vérifier les mises à jour.',
    };
  }

  if (inFlightCheck || isInstalling) {
    return {
      status: isInstalling ? 'installing' : 'checking',
      message: isInstalling ? 'Installation en cours...' : 'Vérification déjà en cours...',
    };
  }

  inFlightCheck = true;
  let fetched: Update | null = null;

  try {
    onProgress?.({ status: 'checking' });
    const update = await check();
    if (!update) {
      const ver = await getDesktopVersion();
      return {
        status: 'not-available',
        message: `Vous utilisez déjà la dernière version (v${ver}).`,
      };
    }

    fetched = update;
    if (pendingUpdate && pendingUpdate !== update) {
      await pendingUpdate.close().catch(() => {});
    }
    pendingUpdate = update;

    let downloaded = 0;
    let contentLength = 0;

    onProgress?.({
      status: 'available',
      version: update.version,
      message: `Mise à jour v${update.version} détectée — téléchargement...`,
    });

    await update.download((event) => {
      if (event.event === 'Started') {
        contentLength = event.data.contentLength ?? 0;
      } else if (event.event === 'Progress') {
        downloaded += event.data.chunkLength;
        const pct = contentLength > 0 ? Math.min(100, (downloaded / contentLength) * 100) : 50;
        onProgress?.({
          status: 'downloading',
          version: update.version,
          progressPct: pct,
          message: `Téléchargement v${update.version} : ${Math.round(pct)}%`,
        });
      }
    });

    return {
      status: 'downloaded',
      version: update.version,
      message: `Version v${update.version} prête — cliquez sur « Redémarrer » pour installer et relancer.`,
    };
  } catch (err) {
    if (fetched) {
      await fetched.close().catch(() => {});
      if (pendingUpdate === fetched) pendingUpdate = null;
    }
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('endpoints') || msg.includes('pubkey') || msg.includes('configured')) {
      return {
        status: 'unconfigured',
        message: 'Mises à jour automatiques en ligne non activées sur cette build locale.',
      };
    }
    return {
      status: 'error',
      message: 'Impossible de contacter le serveur de mise à jour pour le moment.',
    };
  } finally {
    inFlightCheck = false;
  }
}

export async function restartToApplyUpdate(
  onProgress?: (payload: UpdateStatusPayload) => void
): Promise<UpdateStatusPayload | null> {
  if (!isTauriRuntime() || isInstalling) return null;
  const update = pendingUpdate;
  if (!update) return null;

  isInstalling = true;
  onProgress?.({
    status: 'installing',
    version: update.version,
    message: `Installation de la version v${update.version}...`,
  });

  try {
    await update.install();
    pendingUpdate = null;
    await relaunch();
    return null;
  } catch {
    return {
      status: 'downloaded',
      version: update.version,
      message: 'Échec de l’installation de la mise à jour (permissions ou fichier indisponible). Réessayez.',
    };
  } finally {
    isInstalling = false;
  }
}

export function hasPendingUpdate(): boolean {
  return pendingUpdate !== null;
}
