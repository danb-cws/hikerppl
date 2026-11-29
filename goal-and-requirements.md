---
id: hikerppl-goal-and-requirements
type: goal-and-requirements
title: HikerPPL
status: active
tags: [pwa, mapping, hiking, offline]
---

# HikerPPL

One installable map for the group — see your own location and the leader's live route, even offline.

## Overview

HikerPPL is a progressive web app (PWA) for a hiking group of roughly 100 followers plus one leader per
hike. The leader signs in and live-broadcasts their trail under a short **hike name** (e.g. "Ridge
Walk"); followers see the leader's full route alongside their own GNSS position, so walkers who fall
behind can catch up — including late joiners, who see the whole track from the start of the hike.
Several hikes can run the same day in different places, kept apart by their hike name. A leader can hand
off mid-hike and the trail continues under the same hike name. Shared tracks and waypoints are wiped at
3am; the cached map and last-seen route keep working without signal.

## Problem Statement

On a group hike the line stretches out and walkers at the back lose the group. There is no single place
to see where the leader is and where you are — and no way to catch up if you join late or the leader
changes. HikerPPL is that map: the leader's live route and your own location on one installable map,
per hike, that works without signal.

## Target Users

- **Follower** (~100 per hike) — sees their own position and one hike's live route; joins late and still
  sees the whole track; may ignore every hike and use the map solo.
- **Leader** (one per hike at a time) — signs in, broadcasts a trail, drops waypoints; can hand off to
  another leader mid-hike.

## Primary Requirements

1. **Leader sign-in and broadcast.** The leader signs in and can start broadcasting a trail under a
   short hike name (defaults to their own name).
2. **Followers see the full track.** Followers see their own location plus the leader's live route. Late
   joiners see the whole track from the start of the hike, not just points published after they joined.
3. **Multiple hikes per day.** Two hikes can run the same day in different locations; each is a separate
   broadcast with its own track and waypoints, identified by its hike name.
4. **Follower opt-in, one hike at a time.** A follower gets a prompt per active hike ("`Ridge Walk` with
   `Martin` — show / ignore"). Choosing *show* on one auto-ignores the others. If a new hike starts
   later, its prompt lets the follower switch (hiding the previous hike's track). There is no other
   switch control.
5. **Leader waypoints.** The leader drops named waypoints (e.g. "Lunch stop") that followers see on the
   map.
6. **Leader handoff.** The trail is continuous across a handoff: a new leader broadcasts under the same
   hike name and the route keeps growing; the displayed leader name updates.
7. **3am wipe.** All shared tracks and waypoints are cleared automatically at 3am.
8. **Offline.** The map and the last-seen route remain usable with no signal.

## Secondary Requirements

Shipped but not the priority:

- Personal track recording and GPX export.
- Personal (non-shared) waypoints.
- Leader text notices.
- Settings (units km/mi, leader/user colours).
- Fullscreen and connection-lost indication.

## Jobs to Be Done

- When I fall behind, I want to see the leader's live route and my own position, so I don't get lost.
- When I join late, I want the whole track from the start, so I can catch up.
- When I have no signal, I want the map to still work.
- When I am the leader, I want to broadcast my track and waypoints under my hike, so the group can
  follow — and hand off without breaking the trail.

## Key User Story

A walker at the back of the group opens HikerPPL on the hill, picks their hike from the prompt, and sees
their own position and the leader's whole live route — so they can catch up, even with no signal.

## Goals

- Show each follower's own location and their chosen hike's full live route.
- Let the leader live-publish a track and waypoints under a hike name.
- Keep two simultaneous hikes' data separate.
- Keep the trail continuous across a leader handoff.
- Keep the map usable with no signal for areas already cached.
- Remove each day's shared tracks and waypoints at 3am.

## Non-Goals

- No full registration or identity system — one shared leader credential (a fixed password for the
  leader role); the leader's *name* and *hike name* are display labels, not separate accounts.
- No follower-to-follower messaging.
- No distributed-versus-classic architecture decision yet (RNS/LXMF remains an open option).
- Google Maps is not included — its tiles cannot legally be cached offline; OS maps use the official
  Ordnance Survey API instead.

## Success Conditions

- A follower opens the PWA, picks a hike, and sees their own position plus the leader's full route.
- A late-joining follower sees the whole track from the start of the hike.
- Two hikes the same day stay separate, and a follower follows only one.
- A leader hands off and the trail continues with the new leader's name shown.
- A follower with no signal still sees the map and the last published route.
- At 3am, the day's waypoints and tracks are gone.

## Capabilities

- **Installable PWA.** Served from GitHub Pages; installs to the home screen and updates via the service
  worker.
- **Own position with a heading arrow.** GNSS position with a direction arrow when moving.
- **Hike broadcast (opt-in).** A leader broadcasts a trail and waypoints under a hike name; followers
  pick one hike to follow from per-hike prompts.
- **Whole-track display.** The route is the hike's full track for the day, so late joiners see it all.
- **Multiple simultaneous hikes.** Hikes are keyed by hike name, so separate groups stay separate.
- **Continuous handoff.** A new leader continues the same hike's trail; the leader label updates.
- **Leader waypoints.** Named waypoints dropped by the leader are shared with followers.
- **Selectable map layers.** OpenTopoMap (default), OSM + Waymarked Trails (offline fallback), and the
  optional Ordnance Survey layer.
- **Offline tile caching.** The OSM-based layer caches tiles; the OS layer is online-only.
- **Daily wipe at 3am.** Shared tracks and waypoints are deleted automatically each day at 3am.

## Technology

| Aspect | Choice | Rationale |
| --- | --- | --- |
| Delivery | PWA on GitHub Pages | No app-store review; installable and self-updating |
| Backend | Firebase Realtime Database + Cloud Functions | One shared node read by many listeners; a scheduled function wipes at 3am |
| Map | Leaflet with raster tile layers | Vanilla TS; raster tiles are exactly Leaflet's strength |
| Offline layer | OSM + Waymarked Trails, tile-cached with attribution | Free and legal to cache offline |
| Premium layer | Ordnance Survey Maps API (online-only) | Official UK OS maps |
| Positioning | Browser Geolocation API (GNSS) | Cross-platform |
| Auth (MVP) | One shared leader account: name + fixed password against a fixed Firebase email | Placeholder until registration is designed |

## Data model (shared state)

Shared state is keyed by **hike name + date** so two hikes the same day do not collide, and the 3am wipe
deletes a day's data wholesale. The full schema and rules live in `hikerppl-firebase-backend`; the hike
name is the unit of separation, and a handoff changes the broadcast's leader name but not the hike name.
