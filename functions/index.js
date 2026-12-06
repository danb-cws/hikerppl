const functions = require('firebase-functions');
const admin = require('firebase-admin');

admin.initializeApp();

function todayKey(date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(date);
}

function sanitizeHikeName(raw) {
  const cleaned = String(raw || '').trim().replace(/\s+/g, ' ').replace(/[.#$[\]]/g, '').slice(0, 40);
  return cleaned || 'Hike';
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

// Deletes every /days/{date} node whose date is before today (Europe/London),
// so each day's waypoints and tracks are gone by 03:00.
exports.dailyWipe = functions.pubsub
  .schedule('0 3 * * *')
  .timeZone('Europe/London')
  .onRun(async () => {
    const today = todayKey(new Date());
    const rootRef = admin.database().ref('days');
    const snapshot = await rootRef.once('value');

    const deletions = {};
    snapshot.forEach((child) => {
      if (child.key && child.key < today) deletions[child.key] = null;
    });

    const keys = Object.keys(deletions);
    if (keys.length > 0) {
      await rootRef.update(deletions);
      console.log(`Wiped ${keys.join(', ')}`);
    }
    return null;
  });

// Receives background location posts from the leader's Android app and appends
// them to the hike's track, keeping the broadcast heartbeat fresh.
exports.publishLocation = functions.https.onRequest(async (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') {
    res.set('Access-Control-Allow-Headers', 'Content-Type');
    res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.status(204).send('');
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).send('Method not allowed');
    return;
  }

  let body;
  try {
    body = JSON.parse((await readBody(req)) || '{}');
  } catch {
    res.status(400).send('Bad request');
    return;
  }

  const secret = process.env.LOCATION_SECRET || 'hikerppl-location-secret';
  if (!body || body.secret !== secret) {
    res.status(401).send('Unauthorized');
    return;
  }

  const lat = Number(body.lat);
  const lng = Number(body.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    res.status(400).send('Bad location');
    return;
  }

  const ts = Number(body.ts) || Date.now();
  const hikeName = sanitizeHikeName(body.hikeName);
  const leaderName = String(body.leaderName || 'Leader').slice(0, 60);
  const date = todayKey(new Date());

  const root = admin.database().ref(`days/${date}/${hikeName}`);
  await root.child('track').push({ lat, lng });

  const broadcastRef = root.child('broadcast');
  const snap = await broadcastRef.once('value');
  const current = snap.val() || {};
  await broadcastRef.update({
    active: true,
    name: leaderName,
    startedAt: current.startedAt || ts,
    lastBeat: ts,
  });

  res.status(200).send('ok');
});
