import { createMap } from './map/map';
import { startPositioning } from './positioning/positioning';
import { createLeader } from './leader-publish/leader-publish';
import { createFollower } from './follower-sync/follower-sync';
import { createRecorder } from './track-recorder/track-recorder';
import { createToolbar } from './toolbar/toolbar';
import { loadSettings, saveSettings, formatDistance } from './settings';
import { createWaypointStore } from './waypoints/waypoints';
import { registerServiceWorker } from './app-shell/register-sw';
import { startBackgroundTracking, stopBackgroundTracking } from './background-tracking';
import { LEADER_MODE } from './mode';
import './style.css';

const map = createMap(document.getElementById('map')!);

let settings = loadSettings();
const recorder = createRecorder();
const waypointStore = createWaypointStore();
const leader = createLeader();
const follower = createFollower(
  {
    showBroadcastPrompt(hikes) {
      toolbar.showBroadcastPrompt(hikes);
    },
    hideBroadcastPrompt() {
      toolbar.hideBroadcastPrompt();
    },
    setLiveIndicator(visible) {
      toolbar.setLiveIndicator(visible);
    },
    showNotice(from, text) {
      toolbar.showNotice(from, text);
    },
    renderShared(points, waypoints, leader) {
      map.addLeaderRoute(points);
      map.addWaypoints(waypoints);
      map.setLeaderMarker(points[points.length - 1] ?? null, leader);
    },
    renderOwnBroadcast(points, waypoints) {
      map.addLeaderRoute(points);
      map.addWaypoints(waypoints);
    },
    centerOnLeader(point) {
      map.centerOn(point);
    },
  },
  () => leader.isSignedIn(),
  () => leader.getActiveHikeName(),
);

const personalColor = () => (leader.isSignedIn() ? settings.leaderColor : settings.trackColor);

const renderPersonalTracks = () => {
  map.setPersonalTracks(
    recorder.listSavedTracks().map((t) => ({ id: t.id, points: t.points, color: personalColor() })),
  );
};

const renderPersonalWaypoints = () => {
  map.setPersonalWaypoints(
    waypointStore
      .list()
      .map((w) => ({ id: w.id, lat: w.lat, lng: w.lng, name: w.name, color: personalColor() })),
  );
};

const renderActiveTrack = () => {
  map.setActiveTrack(recorder.getActivePoints(), personalColor());
};

let wakeLock: WakeLockSentinel | null = null;

const syncWakeLock = async () => {
  const active = leader.isBroadcasting() || recorder.getState() !== 'idle';
  try {
    if (active) {
      if ('wakeLock' in navigator && !wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => {
          wakeLock = null;
        });
      }
    } else if (wakeLock) {
      await wakeLock.release().catch(() => {});
      wakeLock = null;
    }
  } catch {
    // unsupported or denied; tracking still works without keep-awake
  }
};

const pushLeaderState = () => {
  const signedIn = leader.isSignedIn();
  toolbar.setLeaderState({
    signedIn,
    name: leader.getName(),
    broadcasting: leader.isBroadcasting(),
  });
  map.setOwnLabelVisible(!signedIn);
  renderPersonalTracks();
  renderPersonalWaypoints();
  renderActiveTrack();
  void syncWakeLock();
};

const toggleFullscreen = () => {
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  } else {
    document.documentElement.requestFullscreen().catch(() => {});
  }
};

const toolbar = createToolbar(document.getElementById('app')!, {
  onLayerSelect(name) {
    map.setLayer(name);
  },
  onToggleFullscreen() {
    toggleFullscreen();
  },
  onRecord() {
    if (recorder.getState() === 'paused') recorder.resume();
    else recorder.start();
  },
  onPause() {
    recorder.pause();
  },
  onStopSave() {
    recorder.stopAndSave();
  },
  onSettingsChange(next) {
    settings = next;
    saveSettings(settings);
    toolbar.setSettings(settings);
    map.setLeaderColor(settings.leaderColor);
    renderPersonalTracks();
    renderPersonalWaypoints();
  },
  onLeaderSignIn(name, password) {
    leader.signIn(name, password).catch((error: Error) => {
      toolbar.showMessageDialog(error.message);
    });
  },
  onLeaderSignOut() {
    leader.signOut();
  },
  onToggleBroadcast() {
    if (leader.isBroadcasting()) {
      leader.setBroadcasting(false);
      void stopBackgroundTracking();
    } else {
      toolbar.showHikeNameDialog(leader.getName() ?? '', (hikeName) => {
        leader.setBroadcasting(true, hikeName);
        void startBackgroundTracking(hikeName, leader.getName() ?? 'Leader');
        showToast('Tracking started');
      });
    }
  },
  onSendNotice(text) {
    leader.sendNotice(text);
  },
  onBroadcastShow(hikeName) {
    follower.show(hikeName);
  },
  onBroadcastDismiss() {
    follower.dismiss();
  },
  onRejoin() {
    follower.rejoin();
  },
  onNoticeDismiss() {
    follower.dismissNotice();
  },
  onTrackDelete(id) {
    recorder.deleteTrack(id);
  },
});

recorder.onChanged(() => {
  toolbar.setRecorderState(recorder.getState());
  toolbar.setDistance(recorder.getDistanceMeters());
  renderPersonalTracks();
  renderActiveTrack();
  void syncWakeLock();
});

leader.onStateChanged(pushLeaderState);
leader.onConnectionLost(() => showToast('Connection lost'));
leader.onConnectionRestored(() => showToast('Reconnected'));

map.onPersonalTrackLongPress((id) => {
  const track = recorder.listSavedTracks().find((t) => t.id === id);
  if (!track) return;
  toolbar.showTrackDetails({
    id: track.id,
    length: formatDistance(track.distanceMeters, settings.units),
    date: new Date(track.savedAt).toLocaleDateString(),
  });
});

if (LEADER_MODE) {
  map.onPersonalWaypointLongPress((id) => waypointStore.delete(id));
  map.onMapLongPress((point) => {
    toolbar.showWaypointDialog((name) => placeWaypoint(point, name));
  });
  waypointStore.onChanged(renderPersonalWaypoints);
}

document.addEventListener('fullscreenchange', () => {
  toolbar.setFullscreen(Boolean(document.fullscreenElement));
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') void syncWakeLock();
});

// initial render
toolbar.setLayers(map.listLayers(), map.activeLayer());
toolbar.setSettings(settings);
map.setLeaderColor(settings.leaderColor);
toolbar.setRecorderState(recorder.getState());
toolbar.setDistance(0);
pushLeaderState();
renderPersonalTracks();
renderPersonalWaypoints();

let bestAccuracy = Infinity;
let locationHintShown = false;
const positioningStartedAt = Date.now();

startPositioning((fix) => {
  map.setOwnPosition(fix);
  recorder.onFix(fix);
  renderActiveTrack();
  if (!LEADER_MODE) leader.onFix(fix);
  toolbar.setDistance(recorder.getDistanceMeters());

  bestAccuracy = Math.min(bestAccuracy, fix.accuracy);
  if (!locationHintShown && Date.now() - positioningStartedAt > 30_000 && bestAccuracy > 1000) {
    locationHintShown = true;
    showLocationHint();
  }
});

if (import.meta.env.PROD) {
  registerServiceWorker();
}

/**
 * Shown once when the device keeps reporting ~1 km+ accuracy, which almost
 * always means the browser was granted "approximate" rather than "precise"
 * location. Guides the user to the OS setting that fixes it.
 */
function showLocationHint(): void {
  if (document.getElementById('hikerppl-location-hint')) return;
  const hint = document.createElement('div');
  hint.id = 'hikerppl-location-hint';
  hint.style.cssText = [
    'position: fixed',
    'left: 12px',
    'right: 12px',
    'bottom: 16px',
    'z-index: 2000',
    'display: flex',
    'align-items: center',
    'gap: 10px',
    'background: rgba(20,23,28,.96)',
    'color: #fff',
    'border: 1px solid rgba(255,255,255,.12)',
    'border-radius: 12px',
    'padding: 12px 14px',
    'font: 13px/1.4 system-ui, sans-serif',
    'box-shadow: 0 12px 34px rgba(0,0,0,.5)',
  ].join(';');

  const text = document.createElement('span');
  text.style.flex = '1';
  text.textContent =
    'Location is approximate. For precise GPS, enable \u201cPrecise location\u201d for this site in your browser\u2019s Location settings.';

  const ok = document.createElement('button');
  ok.type = 'button';
  ok.textContent = 'OK';
  ok.style.cssText = [
    'flex: 0 0 auto',
    'background: #1a7a4c',
    'color: #fff',
    'border: 0',
    'border-radius: 8px',
    'padding: 8px 14px',
    'font: 600 13px/1 system-ui, sans-serif',
    'cursor: pointer',
  ].join(';');
  ok.addEventListener('click', () => hint.remove());

  hint.append(text, ok);
  document.body.appendChild(hint);
}

/** Place a waypoint: shared when in leader mode (wiped at 3am), personal otherwise. */
function placeWaypoint(point: { lat: number; lng: number }, name: string): void {
  if (leader.isSignedIn()) {
    leader.pushWaypoint({ lat: point.lat, lng: point.lng, label: name });
  } else {
    waypointStore.add(point, name);
    recorder.addWaypoint(point.lat, point.lng, name);
  }
}

/** Brief auto-dismissing toast. */
function showToast(text: string): void {
  const existing = document.getElementById('hikerppl-toast');
  const toast = existing ?? document.createElement('div');
  if (!existing) {
    toast.id = 'hikerppl-toast';
    toast.style.cssText = [
      'position: fixed',
      'left: 50%',
      'bottom: 16px',
      'transform: translateX(-50%)',
      'z-index: 2000',
      'background: rgba(20,23,28,.96)',
      'color: #fff',
      'border-radius: 999px',
      'padding: 10px 18px',
      'font: 600 14px/1 system-ui, sans-serif',
      'box-shadow: 0 8px 24px rgba(0,0,0,.5)',
      'pointer-events: none',
    ].join(';');
    document.body.appendChild(toast);
  }
  toast.textContent = text;
  toast.classList.remove('hikerppl-hidden');
  window.setTimeout(() => toast.classList.add('hikerppl-hidden'), 2500);
}
