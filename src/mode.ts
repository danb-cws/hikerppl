/** True for the leader (Android app) build; false for the follower (browser PWA) build. */
export const LEADER_MODE = import.meta.env.VITE_MODE === 'leader';
