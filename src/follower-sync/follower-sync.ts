import { onValue, ref, type DataSnapshot } from 'firebase/database';
import { db, firebaseConfigured } from '../firebase';
import { todayKey } from '../day';
import type { LatLng, Waypoint } from '../map/map';

const NOTICE_KEY = 'hikerppl.dismissedNotice';
const STALE_BROADCAST_MS = 20 * 60_000;

export interface HikeInfo {
  name: string;
  leader: string;
}

export interface FollowerCallbacks {
  showBroadcastPrompt(hikes: HikeInfo[]): void;
  hideBroadcastPrompt(): void;
  setLiveIndicator(visible: boolean): void;
  showNotice(from: string, text: string): void;
  renderShared(points: LatLng[], waypoints: Waypoint[], leader: string): void;
  renderOwnBroadcast(points: LatLng[], waypoints: Waypoint[]): void;
  centerOnLeader(point: LatLng): void;
}

export interface Follower {
  /** Follow the given hike (switching away from any current one). */
  show(hikeName: string): void;
  /** Dismiss every hike in the current prompt. */
  dismiss(): void;
  rejoin(): void;
  dismissNotice(): void;
  dispose(): void;
}

interface HikeData {
  points: LatLng[];
  waypoints: Waypoint[];
}

export function createFollower(
  cb: FollowerCallbacks,
  isLeader: () => boolean = () => false,
  leaderHikeName: () => string | null = () => null,
): Follower {
  const noop: Follower = {
    show() {},
    dismiss() {},
    rejoin() {},
    dismissNotice() {},
    dispose() {},
  };

  if (!firebaseConfigured || !db) return noop;
  const dbInstance = db;

  let followedHikeName: string | null = null;
  let dismissedHikes = new Set<string>();
  let currentlyPrompted = new Set<string>();
  let lastToday: DataSnapshot | null = null;
  let lastActiveHikes = new Map<string, HikeInfo>();
  let currentNoticeAt: number | null = null;
  let dismissedNoticeAt: number | null = readDismissedNotice();

  const readHike = (today: DataSnapshot, hikeName: string): HikeData => {
    const hike = today.child(hikeName);
    const points: LatLng[] = [];
    hike.child('track').forEach((child) => {
      const value = child.val() as { lat?: unknown; lng?: unknown } | null;
      if (value && typeof value.lat === 'number' && typeof value.lng === 'number') {
        points.push({ lat: value.lat, lng: value.lng });
      }
    });
    const waypoints: Waypoint[] = [];
    hike.child('waypoints').forEach((child) => {
      const value = child.val() as { lat?: unknown; lng?: unknown; label?: unknown } | null;
      if (value && typeof value.lat === 'number' && typeof value.lng === 'number') {
        waypoints.push({
          lat: value.lat,
          lng: value.lng,
          label: typeof value.label === 'string' ? value.label : 'Waypoint',
        });
      }
    });
    return { points, waypoints };
  };

  const renderFollowedHike = (today: DataSnapshot, hikeName: string) => {
    const info = lastActiveHikes.get(hikeName);
    const { points, waypoints } = readHike(today, hikeName);
    cb.renderShared(points, waypoints, info?.leader ?? 'Leader');
  };

  const unsubscribe = onValue(ref(dbInstance, 'days'), (snapshot) => {
    const today = snapshot.child(todayKey());
    lastToday = today;

    lastActiveHikes = new Map<string, HikeInfo>();
    today.forEach((hikeSnap) => {
      const hikeName = hikeSnap.key;
      if (!hikeName) return;
      const broadcast = hikeSnap.child('broadcast').val() as
        | { active?: unknown; name?: unknown; startedAt?: unknown; lastBeat?: unknown }
        | null;
      const lastBeat = typeof broadcast?.lastBeat === 'number' ? broadcast.lastBeat : 0;
      const fresh = Date.now() - lastBeat < STALE_BROADCAST_MS;
      if (broadcast?.active && typeof broadcast.startedAt === 'number' && fresh) {
        lastActiveHikes.set(hikeName, {
          name: hikeName,
          leader: (typeof broadcast.name === 'string' && broadcast.name) || 'Leader',
        });
      }
    });

    if (isLeader()) {
      // The leader sees only their own broadcasting hike — no prompts.
      cb.setLiveIndicator(false);
      cb.hideBroadcastPrompt();
      const myHike = leaderHikeName();
      if (myHike && lastActiveHikes.has(myHike)) {
        const { points, waypoints } = readHike(today, myHike);
        cb.renderOwnBroadcast(points, waypoints);
      } else {
        cb.renderOwnBroadcast([], []);
      }
      return;
    }

    // Render the followed hike (keep last-seen when it ends).
    if (followedHikeName && lastActiveHikes.has(followedHikeName)) {
      renderFollowedHike(today, followedHikeName);
      cb.setLiveIndicator(false);
    } else {
      if (followedHikeName) followedHikeName = null;
      cb.setLiveIndicator(false);
    }

    // Prompt for any active hike the follower hasn't chosen or dismissed.
    const promptable = [...lastActiveHikes.values()].filter(
      (h) => h.name !== followedHikeName && !dismissedHikes.has(h.name),
    );
    const newOnes = promptable.filter((h) => !currentlyPrompted.has(h.name));
    if (newOnes.length > 0) {
      currentlyPrompted = new Set(promptable.map((h) => h.name));
      cb.showBroadcastPrompt(promptable);
    } else if (promptable.length === 0) {
      currentlyPrompted = new Set();
      cb.hideBroadcastPrompt();
    }

    // Notice from the followed hike.
    const notice = (
      followedHikeName ? today.child(followedHikeName).child('notice').val() : null
    ) as { text?: unknown; name?: unknown; at?: unknown } | null;
    if (
      notice &&
      typeof notice.text === 'string' &&
      typeof notice.at === 'number' &&
      notice.at !== dismissedNoticeAt
    ) {
      currentNoticeAt = notice.at;
      cb.showNotice((notice.name as string) || 'Leader', notice.text);
    }
  });

  return {
    show(hikeName) {
      followedHikeName = hikeName;
      dismissedHikes.delete(hikeName);
      currentlyPrompted = new Set();
      cb.hideBroadcastPrompt();
      cb.setLiveIndicator(false);
      if (lastToday && lastActiveHikes.has(hikeName)) {
        renderFollowedHike(lastToday, hikeName);
        const { points } = readHike(lastToday, hikeName);
        const last = points[points.length - 1];
        if (last) cb.centerOnLeader(last);
      }
    },
    dismiss() {
      currentlyPrompted.forEach((name) => dismissedHikes.add(name));
      currentlyPrompted = new Set();
      cb.hideBroadcastPrompt();
      cb.setLiveIndicator(false);
    },
    rejoin() {
      // Dismiss is final for the day in the multi-hike model, so rejoin is a no-op.
    },
    dismissNotice() {
      if (currentNoticeAt != null) {
        dismissedNoticeAt = currentNoticeAt;
        writeDismissedNotice(dismissedNoticeAt);
      }
    },
    dispose() {
      unsubscribe();
    },
  };
}

function readDismissedNotice(): number | null {
  try {
    const raw = localStorage.getItem(NOTICE_KEY);
    return raw ? Number(raw) : null;
  } catch {
    return null;
  }
}

function writeDismissedNotice(at: number): void {
  try {
    localStorage.setItem(NOTICE_KEY, String(at));
  } catch {
    // storage unavailable; the notice may reappear on the next update
  }
}
