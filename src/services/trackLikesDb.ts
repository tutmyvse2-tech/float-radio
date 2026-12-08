import type { Station, TrackMetadata } from '../types';
import type { TrackAggregateRecord } from './trackLikesBackend';
export type { TrackAggregateRecord } from './trackLikesBackend';
import { createSharedSubscriptions } from './sharedSubscription';

function fnv1a32(input: string, seedOffset = 0): string {
  let hash = (0x811c9dc5 + seedOffset) >>> 0;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export function normalizeTrackText(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function buildTrackKey(artist: string, title: string): string {
  const normArtist = normalizeTrackText(artist).toLowerCase();
  const normTitle = normalizeTrackText(title).toLowerCase();
  const canonical = `${normArtist}::${normTitle}`;
  return `trk_${fnv1a32(canonical, 0)}_${fnv1a32(canonical, 0x9e3779b9)}`;
}

export function hasDetectedSongMetadata(track: TrackMetadata | null): boolean {
  if (!track) return false;
  return normalizeTrackText(track.title).length > 0 && normalizeTrackText(track.artist).length > 0;
}

const aggregateSubscriptions = createSharedSubscriptions<TrackAggregateRecord | null>();
const userSubscriptions = createSharedSubscriptions<Set<string>>();
export function subscribeTrackAggregate(key: string, onData: (record: TrackAggregateRecord | null) => void, onError?: (error: unknown) => void): () => void {
  return aggregateSubscriptions(key, async (data, error, active) => {
    const backend = await import('./trackLikesBackend');
    if (!active()) return () => {};
    return backend.subscribeTrackAggregate(key, data, error);
  }, onData, onError);
}
export function subscribeUserLikedTrackKeys(uid: string, onData: (keys: Set<string>) => void, onError?: (error: unknown) => void): () => void {
  return userSubscriptions(uid, async (data, error, active) => {
    const backend = await import('./trackLikesBackend');
    if (!active()) return () => {};
    return backend.subscribeUserLikedTrackKeys(uid, data, error);
  }, onData, onError);
}
export async function toggleTrackLikeInDb(params: Parameters<typeof import('./trackLikesBackend').toggleTrackLikeInDb>[0]) {
  const [backend, firebase] = await Promise.all([import('./trackLikesBackend'), import('../firebase')]);
  if (firebase.auth.currentUser?.uid !== params.userId) throw new Error('Authentication changed; retry explicitly');
  return backend.toggleTrackLikeInDb(params);
}
