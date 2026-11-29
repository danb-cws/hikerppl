---
id: hikerppl-follower-sync
type: module-design
title: Follower Sync
status: active
parent: hikerppl-architecture
tags: [firebase, realtime]
---

# Follower Sync

## Purpose

Lets each member follow one of possibly several simultaneous hikes, receive its notices, and keep the
last-seen route on screen when signal is lost.

## Owns

- Subscribing to `/days` and reading today's hikes (each keyed by hike name).
- The multi-hike opt-in flow: prompt with every active hike ("`hike` with `leader`"); *show* follows one
  hike (auto-dismissing the others), and a later prompt can *switch* to a new hike.
- The text notice popup (from the followed hike), dismissed per-member by the notice's `at` timestamp.
- Offline last-seen: the last shown route stays visible without signal.

## Boundary

- Read-only on Firebase; never writes.
- No positioning dependency; renders via map and prompts via the toolbar.

## Contracts

- "Today" follows the backend's date convention (see `hikerppl-firebase-backend`).
- A hike is identified by its name; dismissal is final for the day (no re-join), and switching happens
  only via a later prompt.
