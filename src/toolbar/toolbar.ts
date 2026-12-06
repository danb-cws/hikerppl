import { formatDistance, type Settings } from '../settings';
import type { RecorderState } from '../track-recorder/track-recorder';
import { LEADER_MODE } from '../mode';

export interface LeaderState {
  signedIn: boolean;
  name: string | null;
  broadcasting: boolean;
}

export interface TrackDetails {
  id: string;
  length: string;
  date: string;
}

export interface ToolbarCallbacks {
  onLayerSelect(name: string): void;
  onToggleFullscreen(): void;
  onRecord(): void;
  onPause(): void;
  onStopSave(): void;
  onSettingsChange(settings: Settings): void;
  onLeaderSignIn(name: string, password: string): void;
  onLeaderSignOut(): void;
  onToggleBroadcast(): void;
  onSendNotice(text: string): void;
  onBroadcastShow(hikeName: string): void;
  onBroadcastDismiss(): void;
  onRejoin(): void;
  onNoticeDismiss(): void;
  onTrackDelete(id: string): void;
}

export interface ToolbarApi {
  setLayers(names: string[], active: string): void;
  setRecorderState(state: RecorderState): void;
  setDistance(meters: number): void;
  setSettings(settings: Settings): void;
  setLeaderState(state: LeaderState): void;
  setFullscreen(active: boolean): void;
  showBroadcastPrompt(hikes: { name: string; leader: string }[]): void;
  hideBroadcastPrompt(): void;
  setLiveIndicator(visible: boolean): void;
  showNotice(from: string, text: string): void;
  showTrackDetails(details: TrackDetails): void;
  showWaypointDialog(onPlace: (name: string) => void): void;
  showHikeNameDialog(defaultName: string, onStart: (hikeName: string) => void): void;
  showMessageDialog(message: string): void;
  dispose(): void;
}

const ICONS = {
  layers:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="5" rx="1"/><rect x="4" y="9.5" width="16" height="5" rx="1"/><rect x="4" y="15" width="16" height="5" rx="1"/></svg>',
  fullscreen:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  exitFullscreen:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
  record:
    '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7" fill="currentColor"/></svg>',
  pause:
    '<svg viewBox="0 0 24 24"><rect x="7" y="7" width="4" height="10" rx="1" fill="currentColor"/><rect x="13" y="7" width="4" height="10" rx="1" fill="currentColor"/></svg>',
  stop:
    '<svg viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor"/></svg>',
  waypoint:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2C8.7 2 6 4.7 6 8c0 4.5 6 14 6 14s6-9.5 6-14c0-3.3-2.7-6-6-6z"/><circle cx="12" cy="8" r="2.4" fill="currentColor" stroke="none"/></svg>',
  broadcast:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/><path d="M8 9a5.6 5.6 0 0 0 0 6M16 9a5.6 5.6 0 0 1 0 6M5.4 6.4a9.2 9.2 0 0 0 0 11.2M18.6 6.4a9.2 9.2 0 0 1 0 11.2"/></svg>',
  notice:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5" stroke-linecap="round"/></svg>',
  settings:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  hatOutline:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5.8 9.8 a6.2 6.2 0 0 1 12.4 0"/><path d="M5.4 9.8 h13.2 l-1.9 2.3 H7.3 z"/><circle cx="12" cy="14" r="3.4"/><path d="M4.5 21 c1.7-4.4 4.5-6.2 7.5-6.2 s5.8 1.8 7.5 6.2"/></svg>',
  hatSolid:
    '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5.6 9.6 a6.4 6.4 0 0 1 12.8 0 z"/><path d="M5.2 9.6 h13.6 l-2 2.5 H7.2 z"/><circle cx="12" cy="14.4" r="3.8"/><path d="M4 21.6 c1.7-4.6 4.6-6.5 8-6.5 s6.3 1.9 8 6.5 z"/></svg>',
};

const SWATCH_COLORS = ['#2563eb', '#ec4899', '#e63946', '#1a7a4c', '#f97316', '#8b5cf6'];

export function createToolbar(container: HTMLElement, cb: ToolbarCallbacks): ToolbarApi {
  let settings: Settings = { units: 'km', trackColor: '#ec4899', leaderColor: '#2563eb' };
  let leaderState: LeaderState = { signedIn: false, name: null, broadcasting: false };
  let activeLayerName = '';

  // ---- toolbar bar ----
  const bar = el('div', 'hikerppl-toolbar');

  const layersBtn = iconBtn(ICONS.layers, 'Layers');
  layersBtn.classList.add('hikerppl-has-menu');
  const fullscreenBtn = iconBtn(ICONS.fullscreen, 'Fullscreen');

  const recordBtn = iconBtn(ICONS.record, 'Record');
  recordBtn.classList.add('hikerppl-rec');
  const pauseBtn = iconBtn(ICONS.pause, 'Pause');
  const stopBtn = iconBtn(ICONS.stop, 'Stop & save GPX');
  const media = el('div', 'hikerppl-media');
  media.append(recordBtn, pauseBtn, stopBtn);
  if (!LEADER_MODE) media.classList.add('hikerppl-hidden');

  const distanceEl = el('span', 'hikerppl-distance hikerppl-hidden', '0.00 km');

  const broadcastBtn = iconBtn(ICONS.broadcast, 'Broadcast live');
  broadcastBtn.classList.add('hikerppl-leader-only', 'hikerppl-hidden');
  const noticeBtn = iconBtn(ICONS.notice, 'Send notice');
  noticeBtn.classList.add('hikerppl-leader-only', 'hikerppl-hidden');
  const liveDot = el('span', 'hikerppl-live-dot hikerppl-hidden');
  liveDot.title = 'Live broadcast — tap to view';
  const settingsBtn = iconBtn(ICONS.settings, 'Settings');
  if (!LEADER_MODE) settingsBtn.classList.add('hikerppl-hidden');

  const leftGroup = el('div', 'hikerppl-toolbar-group');
  leftGroup.append(layersBtn, fullscreenBtn, divider(), media);

  const rightGroup = el('div', 'hikerppl-toolbar-group');
  rightGroup.append(broadcastBtn, noticeBtn, liveDot, settingsBtn);

  const center = el('div', 'hikerppl-toolbar-center');
  center.appendChild(distanceEl);
  bar.append(leftGroup, center, rightGroup);

  // ---- layers dropdown ----
  const layersMenu = el('div', 'hikerppl-menu hikerppl-menu-left hikerppl-hidden');
  layersMenu.setAttribute('role', 'menu');

  // ---- settings sheet ----
  const sheet = el('div', 'hikerppl-sheet hikerppl-hidden');
  const sheetCard = el('div', 'hikerppl-sheet-card');
  sheet.appendChild(sheetCard);

  // ---- fullscreen floating icon ----
  const fsFloat = iconBtn(ICONS.exitFullscreen, 'Exit fullscreen');
  fsFloat.classList.add('hikerppl-fs-float', 'hikerppl-hidden');

  // ---- broadcast prompt popup ----
  const broadcastPrompt = el('div', 'hikerppl-popup hikerppl-hidden');
  const broadcastPromptBody = el('div', '');
  broadcastPrompt.appendChild(broadcastPromptBody);

  // ---- notice popup ----
  const noticePopup = el('div', 'hikerppl-notice hikerppl-hidden');

  // ---- track details popup ----
  const trackDetails = el('div', 'hikerppl-popup hikerppl-hidden');
  trackDetails.style.width = '250px';

  // ---- waypoint dialog ----
  const waypointDialog = el('div', 'hikerppl-popup hikerppl-center-dialog hikerppl-hidden');

  // ---- notice dialog ----
  const noticeDialog = el('div', 'hikerppl-popup hikerppl-center-dialog hikerppl-hidden');

  // ---- message dialog ----
  const messageDialog = el('div', 'hikerppl-popup hikerppl-center-dialog hikerppl-hidden');

  // ---- hike-name dialog ----
  const hikeNameDialog = el('div', 'hikerppl-popup hikerppl-center-dialog hikerppl-hidden');

  // ---- dim overlay (keep the screen on but dark while broadcasting) ----
  const dimOverlay = el('div', 'hikerppl-dim hikerppl-hidden');
  const dimDot = el('span', 'hikerppl-dim-dot');
  const dimText = el('span', 'hikerppl-dim-text', 'Broadcasting — tap to view map');
  dimOverlay.append(dimDot, dimText);

  let dimPeekTimer: number | null = null;
  const scheduleDimPeek = () => {
    if (dimPeekTimer) window.clearTimeout(dimPeekTimer);
    dimPeekTimer = window.setTimeout(() => {
      if (leaderState.broadcasting) dimOverlay.classList.remove('hikerppl-hidden');
    }, 20000);
  };
  dimOverlay.addEventListener('click', () => {
    dimOverlay.classList.add('hikerppl-hidden');
    scheduleDimPeek();
  });

  container.append(bar, layersMenu, sheet, fsFloat, broadcastPrompt, noticePopup, trackDetails, waypointDialog, noticeDialog, messageDialog, dimOverlay, hikeNameDialog);

  // ---- rendering helpers ----
  const renderLayers = () => {
    layersMenu.textContent = '';
    const title = el('div', 'hikerppl-menu-title', 'Map layer');
    layersMenu.appendChild(title);
    for (const name of layerNames) {
      const item = el('div', 'hikerppl-menu-item', name);
      if (name === activeLayerName) item.classList.add('is-active');
      item.addEventListener('click', () => {
        cb.onLayerSelect(name);
        closeMenus();
      });
      layersMenu.appendChild(item);
    }
  };

  const renderSettings = () => {
    sheetCard.textContent = '';
    const title = el('h3', 'hikerppl-sheet-title', 'Settings');
    sheetCard.appendChild(title);

    sheetCard.appendChild(el('div', 'hikerppl-sheet-sec', 'Units'));
    const unitsOpt = el('div', 'hikerppl-opt', '');
    unitsOpt.appendChild(el('span', '', 'Distance'));
    const seg = el('div', 'hikerppl-seg');
    const km = el('span', settings.units === 'km' ? 'on' : '', 'km');
    const mi = el('span', settings.units === 'mi' ? 'on' : '', 'miles');
    km.addEventListener('click', () => cb.onSettingsChange({ ...settings, units: 'km' }));
    mi.addEventListener('click', () => cb.onSettingsChange({ ...settings, units: 'mi' }));
    seg.append(km, mi);
    unitsOpt.appendChild(seg);
    sheetCard.appendChild(unitsOpt);

    sheetCard.appendChild(el('div', 'hikerppl-sheet-sec', 'Track and waypoints'));

    const leaderOpt = el('div', 'hikerppl-opt', '');
    leaderOpt.appendChild(el('span', '', 'Leader colour'));
    const leaderSwatches = el('div', 'hikerppl-swatches');
    for (const color of SWATCH_COLORS) {
      const sw = el('span', 'hikerppl-swatch');
      sw.style.background = color;
      if (color === settings.leaderColor) sw.classList.add('on');
      sw.addEventListener('click', () => cb.onSettingsChange({ ...settings, leaderColor: color }));
      leaderSwatches.appendChild(sw);
    }
    leaderOpt.appendChild(leaderSwatches);
    sheetCard.appendChild(leaderOpt);

    const userOpt = el('div', 'hikerppl-opt', '');
    userOpt.appendChild(el('span', '', 'User colour'));
    const userSwatches = el('div', 'hikerppl-swatches');
    for (const color of SWATCH_COLORS) {
      const sw = el('span', 'hikerppl-swatch');
      sw.style.background = color;
      if (color === settings.trackColor) sw.classList.add('on');
      sw.addEventListener('click', () => cb.onSettingsChange({ ...settings, trackColor: color }));
      userSwatches.appendChild(sw);
    }
    userOpt.appendChild(userSwatches);
    sheetCard.appendChild(userOpt);

    sheetCard.appendChild(el('div', 'hikerppl-sheet-sec', 'Leader'));
    if (leaderState.signedIn) {
      const who = el('div', 'hikerppl-opt', '');
      who.appendChild(el('span', '', 'Signed in as'));
      who.appendChild(el('b', '', leaderState.name ?? 'leader'));
      sheetCard.appendChild(who);
      const signOut = el('div', 'hikerppl-opt hikerppl-signout', 'Sign out');
      signOut.addEventListener('click', () => cb.onLeaderSignOut());
      sheetCard.appendChild(signOut);
    } else {
      const nameField = inputField('Name');
      const passwordField = inputField('Password');
      passwordField.querySelector('input')!.type = 'password';
      sheetCard.append(nameField, passwordField);
      const signIn = el('button', 'hikerppl-btn', 'Sign in');
      signIn.addEventListener('click', () => {
        const name = nameField.querySelector('input')!.value.trim();
        const password = passwordField.querySelector('input')!.value;
        if (name && password) cb.onLeaderSignIn(name, password);
      });
      sheetCard.appendChild(signIn);
    }

    const close = el('button', 'hikerppl-sheet-close', '✕');
    close.addEventListener('click', () => sheet.classList.add('hikerppl-hidden'));
    sheetCard.appendChild(close);
  };

  const closeMenus = () => {
    layersMenu.classList.add('hikerppl-hidden');
  };

  const showNoticeDialog = (onSend: (text: string) => void) => {
    noticeDialog.textContent = '';
    const title = el('h3', '', 'Send notice');
    const field = inputField('Message');
    const row = el('div', 'hikerppl-btnrow');
    const send = el('span', 'hikerppl-btn hikerppl-btn-green', 'Send');
    const dismiss = el('span', 'hikerppl-btn hikerppl-btn-ghost', 'Dismiss');
    send.addEventListener('click', () => {
      const text = field.querySelector('input')!.value.trim();
      noticeDialog.classList.add('hikerppl-hidden');
      if (text) onSend(text);
    });
    dismiss.addEventListener('click', () => noticeDialog.classList.add('hikerppl-hidden'));
    row.append(send, dismiss);
    noticeDialog.append(title, field, row);
    noticeDialog.classList.remove('hikerppl-hidden');
  };

  // ---- events ----
  layersBtn.addEventListener('click', () => {
    renderLayers();
    layersMenu.classList.toggle('hikerppl-hidden');
  });

  fullscreenBtn.addEventListener('click', () => cb.onToggleFullscreen());
  fsFloat.addEventListener('click', () => cb.onToggleFullscreen());
  recordBtn.addEventListener('click', () => cb.onRecord());
  pauseBtn.addEventListener('click', () => cb.onPause());
  stopBtn.addEventListener('click', () => cb.onStopSave());
  settingsBtn.addEventListener('click', () => {
    closeMenus();
    renderSettings();
    sheet.classList.remove('hikerppl-hidden');
  });
  broadcastBtn.addEventListener('click', () => cb.onToggleBroadcast());
  noticeBtn.addEventListener('click', () => {
    showNoticeDialog((text) => cb.onSendNotice(text));
  });
  liveDot.addEventListener('click', () => cb.onRejoin());

  // ---- broadcast prompt ----
  const renderBroadcastPrompt = (hikes: { name: string; leader: string }[]) => {
    broadcastPromptBody.textContent = '';
    const h = el('h3', '', 'Live hikes');
    broadcastPromptBody.appendChild(h);
    for (const hike of hikes) {
      const row = el('div', 'hikerppl-hike-row');
      const label = el('span', '', `${hike.name} with ${hike.leader}`);
      const show = el('span', 'hikerppl-btn hikerppl-btn-green', 'Show');
      show.style.width = 'auto';
      show.style.margin = '0';
      show.addEventListener('click', () => cb.onBroadcastShow(hike.name));
      row.append(label, show);
      broadcastPromptBody.appendChild(row);
    }
    const dismiss = el('span', 'hikerppl-btn hikerppl-btn-ghost', 'Dismiss all');
    dismiss.addEventListener('click', () => cb.onBroadcastDismiss());
    broadcastPromptBody.appendChild(dismiss);
  };

  // ---- notice ----
  const renderNotice = (from: string, text: string) => {
    noticePopup.textContent = '';
    const x = el('span', 'hikerppl-notice-x', '✕');
    x.addEventListener('click', () => {
      noticePopup.classList.add('hikerppl-hidden');
      cb.onNoticeDismiss();
    });
    const b = el('b', '', `Notice from ${from}`);
    const t = el('span', '', text);
    noticePopup.append(x, b, t);
  };

  // ---- track details ----
  const renderTrackDetails = (details: TrackDetails) => {
    trackDetails.textContent = '';
    const h = el('h3', '', 'My track');
    const meta = el('p', 'hikerppl-track-meta', `${details.length} · ${details.date}`);
    const row = el('div', 'hikerppl-btnrow');
    const cancel = el('span', 'hikerppl-btn hikerppl-btn-ghost', 'Cancel');
    const del = el('span', 'hikerppl-btn hikerppl-btn-danger', 'Delete');
    cancel.addEventListener('click', () => trackDetails.classList.add('hikerppl-hidden'));
    del.addEventListener('click', () => {
      cb.onTrackDelete(details.id);
      trackDetails.classList.add('hikerppl-hidden');
    });
    row.append(cancel, del);
    trackDetails.append(h, meta, row);
  };

  // ---- public API ----
  return {
    setLayers(names, active) {
      layerNames = names;
      activeLayerName = active;
      renderLayers();
    },
    setRecorderState(state) {
      recordBtn.classList.toggle('active', state === 'recording');
      pauseBtn.classList.toggle('active', state === 'paused');
      distanceEl.classList.toggle('hikerppl-hidden', state === 'idle');
    },
    setDistance(meters) {
      currentDistance = meters;
      distanceEl.textContent = formatDistance(meters, settings.units);
    },
    setSettings(next) {
      settings = next;
      distanceEl.textContent = formatDistance(currentDistance, settings.units);
      if (!sheet.classList.contains('hikerppl-hidden')) renderSettings();
    },
    setLeaderState(next) {
      const wasBroadcasting = leaderState.broadcasting;
      leaderState = next;
      broadcastBtn.classList.toggle('hikerppl-hidden', !next.signedIn);
      noticeBtn.classList.toggle('hikerppl-hidden', !next.signedIn);
      broadcastBtn.classList.toggle('active', next.broadcasting);
      if (next.broadcasting !== wasBroadcasting) {
        dimOverlay.classList.toggle('hikerppl-hidden', !next.broadcasting);
        if (next.broadcasting) scheduleDimPeek();
      }
      if (!sheet.classList.contains('hikerppl-hidden')) renderSettings();
    },
    setFullscreen(active) {
      bar.classList.toggle('hikerppl-hidden', active);
      fsFloat.classList.toggle('hikerppl-hidden', !active);
      if (active) closeMenus();
    },
    showBroadcastPrompt(hikes) {
      renderBroadcastPrompt(hikes);
      broadcastPrompt.classList.remove('hikerppl-hidden');
    },
    hideBroadcastPrompt() {
      broadcastPrompt.classList.add('hikerppl-hidden');
    },
    setLiveIndicator(visible) {
      liveDot.classList.toggle('hikerppl-hidden', !visible);
    },
    showNotice(from, text) {
      renderNotice(from, text);
      noticePopup.classList.remove('hikerppl-hidden');
    },
    showTrackDetails(details) {
      renderTrackDetails(details);
      trackDetails.classList.remove('hikerppl-hidden');
    },
    showWaypointDialog(onPlace) {
      waypointDialog.textContent = '';
      const title = el('h3', '', 'Place waypoint?');
      const nameField = inputField('Name');
      const row = el('div', 'hikerppl-btnrow');
      const place = el('span', 'hikerppl-btn hikerppl-btn-green', 'Place');
      const dismiss = el('span', 'hikerppl-btn hikerppl-btn-ghost', 'Dismiss');
      place.addEventListener('click', () => {
        const name = nameField.querySelector('input')!.value.trim() || 'Waypoint';
        waypointDialog.classList.add('hikerppl-hidden');
        onPlace(name);
      });
      dismiss.addEventListener('click', () => waypointDialog.classList.add('hikerppl-hidden'));
      row.append(place, dismiss);
      waypointDialog.append(title, nameField, row);
      waypointDialog.classList.remove('hikerppl-hidden');
    },
    showMessageDialog(message) {
      messageDialog.textContent = '';
      const text = el('p', '', message);
      text.style.margin = '0 0 12px';
      const dismiss = el('span', 'hikerppl-btn hikerppl-btn-ghost', 'Dismiss');
      dismiss.addEventListener('click', () => messageDialog.classList.add('hikerppl-hidden'));
      messageDialog.append(text, dismiss);
      messageDialog.classList.remove('hikerppl-hidden');
    },
    showHikeNameDialog(defaultName, onStart) {
      hikeNameDialog.textContent = '';
      const title = el('h3', '', 'Start a hike');
      const field = inputField('Hike name');
      field.querySelector('input')!.value = defaultName;
      const row = el('div', 'hikerppl-btnrow');
      const start = el('span', 'hikerppl-btn hikerppl-btn-green', 'Start');
      const cancel = el('span', 'hikerppl-btn hikerppl-btn-ghost', 'Cancel');
      start.addEventListener('click', () => {
        const hikeName = field.querySelector('input')!.value.trim();
        if (!hikeName) return;
        hikeNameDialog.classList.add('hikerppl-hidden');
        onStart(hikeName);
      });
      cancel.addEventListener('click', () => hikeNameDialog.classList.add('hikerppl-hidden'));
      row.append(cancel, start);
      hikeNameDialog.append(title, field, row);
      hikeNameDialog.classList.remove('hikerppl-hidden');
    },
    dispose() {
      container.removeChild(bar);
      container.removeChild(layersMenu);
      container.removeChild(sheet);
      container.removeChild(fsFloat);
      container.removeChild(broadcastPrompt);
      container.removeChild(noticePopup);
      container.removeChild(trackDetails);
      container.removeChild(waypointDialog);
      container.removeChild(noticeDialog);
      container.removeChild(messageDialog);
      container.removeChild(dimOverlay);
      container.removeChild(hikeNameDialog);
    },
  };
}

// ---- small DOM helpers ----
function el(tag: string, className: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function iconBtn(icon: string, title: string): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'hikerppl-toolbar-btn';
  btn.title = title;
  btn.innerHTML = icon;
  return btn;
}

function divider(): HTMLElement {
  return el('div', 'hikerppl-toolbar-divider');
}

function inputField(placeholder: string): HTMLElement {
  const wrap = el('div', 'hikerppl-field');
  const input = document.createElement('input');
  input.placeholder = placeholder;
  wrap.appendChild(input);
  return wrap;
}

// module-level state used across render helpers
let layerNames: string[] = [];
let currentDistance = 0;
