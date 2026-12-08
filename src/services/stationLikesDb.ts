import type { Station } from '../types';
import type { StationAggregateRecord } from './stationLikesBackend';
export type { StationAggregateRecord } from './stationLikesBackend';
import { createSharedSubscriptions } from './sharedSubscription';

function fnv1a32(input: string, seedOffset = 0): string {
  let hash = (0x811c9dc5 + seedOffset) >>> 0;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function cleanText(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function buildStationKey(station: Pick<Station, 'url' | 'name'>): string {
  const canonical = cleanText(station.url || station.name || 'float-radio').toLowerCase();
  return `stn_${fnv1a32(canonical, 0)}_${fnv1a32(canonical, 0x9e3779b9)}`;
}

const aggregateSubscriptions = createSharedSubscriptions<StationAggregateRecord | null>();
const userSubscriptions = createSharedSubscriptions<Set<string>>();
export function subscribeStationAggregate(key: string, onData: (record: StationAggregateRecord | null) => void, onError?: (error: unknown) => void): () => void {
  return aggregateSubscriptions(key, async (data, error, active) => {
    const backend = await import('./stationLikesBackend');
    if (!active()) return () => {};
    return backend.subscribeStationAggregate(key, data, error);
  }, onData, onError);
}
export function subscribeUserLikedStationKeys(uid: string, onData: (keys: Set<string>) => void, onError?: (error: unknown) => void): () => void {
  return userSubscriptions(uid, async (data, error, active) => {
    const backend = await import('./stationLikesBackend');
    if (!active()) return () => {};
    return backend.subscribeUserLikedStationKeys(uid, data, error);
  }, onData, onError);
}
export async function toggleStationLikeInDb(params: Parameters<typeof import('./stationLikesBackend').toggleStationLikeInDb>[0]) {
  const [backend, firebase] = await Promise.all([import('./stationLikesBackend'), import('../firebase')]);
  if (firebase.auth.currentUser?.uid !== params.userId) throw new Error('Authentication changed; retry explicitly');
  return backend.toggleStationLikeInDb(params);
}
