---
id: hikerppl-leader-publish
type: module-design
title: Leader Publish
status: active
parent: hikerppl-architecture
tags: [firebase, auth, publishing]
---

# Leader Publish

## Purpose

Lets the one leader sign in with a name + fixed password, broadcast a live track under a hike name,
and send text notices.

## Owns

- Firebase sign-in with the shared leader account: the leader types a display **name** + the fixed
  **password**, authenticated against the build-time `VITE_LEADER_EMAIL`.
- The broadcast on/off toggle; while on, appends the leader's position to the hike's track node and
  writes `/days/{date}/{hikeName}/broadcast` (`active`, `name`, `startedAt`, `lastBeat`).
- Shared waypoint posting (while signed in) and the per-hike text notice node (`text`, `name`, `at`).

## Boundary

- The only PWA module that writes to Firebase; reads position from positioning.
- Renders nothing itself — follower-sync draws the published route via map; the toolbar renders the
  sign-in dialog and leader controls.

## Decisions

- Cadence: while broadcasting, a track point is appended every ~10 m moved or every ~15 s, whichever
  comes first.
- The leader broadcasts under a short **hike name** (sanitized, defaults to their name); a new leader
  continues the same hike by broadcasting under the same name (handoff).
- The leader's **name** is a self-asserted display label (persisted in `localStorage`), not a credential;
  the password is the shared secret and is never shipped in the bundle.
