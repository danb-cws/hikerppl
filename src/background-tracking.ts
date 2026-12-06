import { registerPlugin } from '@capacitor/core';
import type { BackgroundGeolocationPlugin } from '@capacitor-community/background-geolocation';
import { push, update, ref } from 'firebase/database';
import { db } from './firebase';
import { todayKey } from './day';
import { LEADER_MODE } from './mode';

const BackgroundGeolocation = registerPlugin<BackgroundGeolocationPlugin>('BackgroundGeolocation');

const sanitizeHikeName = (raw: string): string => {
  const cleaned = raw.trim().replace(/\s+/g, ' ').replace(/[.#$[\]]/g, '').slice(0, 40);
  return cleaned || 'Hike';
};

let watcherId: string | null = null;

/** Starts the native background location watcher; each fix is written to Firebase. */
export async function startBackgroundTracking(hikeName: string, leaderName: string): Promise<void> {
  if (!LEADER_MODE || !db) return;
  const dbInstance = db;
  const safeHike = sanitizeHikeName(hikeName);

  try {
    watcherId = await BackgroundGeolocation.addWatcher(
      {
        backgroundMessage: 'Broadcasting your hike',
        backgroundTitle: 'HikerPPL',
        requestPermissions: true,
        distanceFilter: 10,
      },
      (position, error) => {
        if (error || !position || position.time == null) return;
        const root = `days/${todayKey()}/${safeHike}`;
        push(ref(dbInstance, `${root}/track`), { lat: position.latitude, lng: position.longitude }).catch(
          () => {},
        );
        update(ref(dbInstance, `${root}/broadcast`), {
          active: true,
          name: leaderName,
          lastBeat: position.time,
        }).catch(() => {});
      },
    );
  } catch {
    // background tracking unavailable on this platform; the foreground path still works
  }
}

export async function stopBackgroundTracking(): Promise<void> {
  if (!LEADER_MODE || !watcherId) return;
  try {
    await BackgroundGeolocation.removeWatcher({ id: watcherId });
  } catch {
    // ignore
  }
  watcherId = null;
}
