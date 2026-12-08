/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  collection,
  doc,
  getDoc,
  increment,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { Station, TrackMetadata } from '../types';

export interface TrackAggregateRecord {
  trackKey: string;
  artist: string;
  title: string;
  likesCount: number;
  lastStationName: string;
  lastGenre: string;
  lastCountry: string;
}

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

export function subscribeTrackAggregate(
  trackKey: string,
  onData: (record: TrackAggregateRecord | null) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `tracks/${trackKey}`;
  const ref = doc(db, 'tracks', trackKey);

  return onSnapshot(
    ref,
    snapshot => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      const data = snapshot.data();
      onData({
        trackKey: String(data.trackKey || trackKey),
        artist: String(data.artist || ''),
        title: String(data.title || ''),
        likesCount: typeof data.likesCount === 'number' ? data.likesCount : 0,
        lastStationName: String(data.lastStationName || ''),
        lastGenre: String(data.lastGenre || ''),
        lastCountry: String(data.lastCountry || '')
      });
    },
    error => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch {
        // Logged via handleFirestoreError; keep subscription cleanup safe
      }
    }
  );
}

export function subscribeUserLikedTrackKeys(
  userId: string,
  onData: (keys: Set<string>) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'trackLikes';
  const q = query(collection(db, path), where('userId', '==', userId));

  return onSnapshot(
    q,
    snapshot => {
      const next = new Set<string>();
      snapshot.forEach(docSnap => {
        const key = docSnap.data()?.trackKey;
        if (typeof key === 'string' && key) {
          next.add(key);
        }
      });
      onData(next);
    },
    error => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export async function toggleTrackLikeInDb(params: {
  userId: string;
  track: TrackMetadata;
  station: Station | null;
}): Promise<{ liked: boolean; trackKey: string }> {
  const { userId, track, station } = params;
  const stationName = (normalizeTrackText(station?.name || '') || 'Float Radio').slice(0, 160);
  const artist = (normalizeTrackText(track.artist || '') || stationName || 'Unknown Artist').slice(0, 160);
  const title = (normalizeTrackText(track.title || track.raw || '') || 'Unknown Track').slice(0, 200);
  const rawTrack = (normalizeTrackText(track.raw || '') || `${artist} - ${title}`).slice(0, 360);
  const trackKey = buildTrackKey(artist, title);
  const likeId = `${userId}_${trackKey}`;

  const stationId = (station?.id || station?.url || 'unknown-station').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128) || 'station';
  const stationGenre = normalizeTrackText(station?.genre || '').slice(0, 160);
  const stationCountry = normalizeTrackText(station?.country || '').slice(0, 16);
  const stationBitrate = Math.max(0, Math.min(10000, Math.round(Number(station?.bitrate) || 0)));

  const now = new Date();
  const hourOfDay = now.getHours();
  const dayOfWeek = now.getDay();

  const likePath = `trackLikes/${likeId}`;
  const trackPath = `tracks/${trackKey}`;
  const likeRef = doc(db, 'trackLikes', likeId);
  const trackRef = doc(db, 'tracks', trackKey);

  let likeExists = false;
  let trackExists = false;

  try {
    const [likeSnap, trackSnap] = await Promise.all([getDoc(likeRef), getDoc(trackRef)]);
    likeExists = likeSnap.exists();
    trackExists = trackSnap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${likePath} | ${trackPath}`);
  }

  const batch = writeBatch(db);

  if (likeExists) {
    batch.delete(likeRef);
    if (trackExists) {
      batch.update(trackRef, {
        likesCount: increment(-1),
        lastLikedAt: serverTimestamp()
      });
    }
    try {
      await batch.commit();
      return { liked: false, trackKey };
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, likePath);
    }
  } else {
    batch.set(likeRef, {
      userId,
      trackKey,
      artist,
      title,
      rawTrack,
      stationId,
      stationName,
      stationGenre,
      stationCountry,
      stationBitrate,
      hourOfDay,
      dayOfWeek,
      likedAt: serverTimestamp()
    });

    if (trackExists) {
      batch.update(trackRef, {
        likesCount: increment(1),
        artist,
        title,
        lastStationName: stationName,
        lastGenre: stationGenre,
        lastCountry: stationCountry,
        lastLikedAt: serverTimestamp()
      });
    } else {
      batch.set(trackRef, {
        trackKey,
        artist,
        title,
        likesCount: 1,
        lastStationName: stationName,
        lastGenre: stationGenre,
        lastCountry: stationCountry,
        createdAt: serverTimestamp(),
        lastLikedAt: serverTimestamp()
      });
    }

    try {
      await batch.commit();
      return { liked: true, trackKey };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${likePath} + ${trackPath}`);
    }
  }
}
