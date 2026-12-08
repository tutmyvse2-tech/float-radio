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
import { Station } from '../types';

export interface StationAggregateRecord {
  stationKey: string;
  stationName: string;
  stationUrl: string;
  stationGenre: string;
  stationCountry: string;
  likesCount: number;
}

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

export function subscribeStationAggregate(
  stationKey: string,
  onData: (record: StationAggregateRecord | null) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `stations/${stationKey}`;
  const ref = doc(db, 'stations', stationKey);

  return onSnapshot(
    ref,
    snapshot => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      const data = snapshot.data();
      onData({
        stationKey: String(data.stationKey || stationKey),
        stationName: String(data.stationName || ''),
        stationUrl: String(data.stationUrl || ''),
        stationGenre: String(data.stationGenre || ''),
        stationCountry: String(data.stationCountry || ''),
        likesCount: typeof data.likesCount === 'number' ? data.likesCount : 0
      });
    },
    error => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export function subscribeUserLikedStationKeys(
  userId: string,
  onData: (keys: Set<string>) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'stationLikes';
  const q = query(collection(db, path), where('userId', '==', userId));

  return onSnapshot(
    q,
    snapshot => {
      const next = new Set<string>();
      snapshot.forEach(docSnap => {
        const key = docSnap.data()?.stationKey;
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

export async function toggleStationLikeInDb(params: {
  userId: string;
  station: Station;
}): Promise<{ liked: boolean; stationKey: string }> {
  const { userId, station } = params;
  const stationKey = buildStationKey(station);
  const likeId = `${userId}_${stationKey}`;

  const stationId =
    (station.id || station.url || 'station').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128) ||
    'station';
  const stationName = (cleanText(station.name || '') || 'Float Radio').slice(0, 160);
  const stationUrl = (cleanText(station.url || '') || 'https://float.radio').slice(0, 500);
  const stationGenre = cleanText(station.genre || '').slice(0, 160);
  const stationCountry = cleanText(station.country || '').slice(0, 16);
  const stationBitrate = Math.max(0, Math.min(10000, Math.round(Number(station.bitrate) || 0)));

  const now = new Date();
  const hourOfDay = now.getHours();
  const dayOfWeek = now.getDay();

  const likePath = `stationLikes/${likeId}`;
  const stationPath = `stations/${stationKey}`;
  const likeRef = doc(db, 'stationLikes', likeId);
  const stationRef = doc(db, 'stations', stationKey);

  let likeExists = false;
  let stationExists = false;

  try {
    const [likeSnap, stationSnap] = await Promise.all([getDoc(likeRef), getDoc(stationRef)]);
    likeExists = likeSnap.exists();
    stationExists = stationSnap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${likePath} | ${stationPath}`);
  }

  const batch = writeBatch(db);

  if (likeExists) {
    batch.delete(likeRef);
    if (stationExists) {
      batch.update(stationRef, {
        likesCount: increment(-1),
        lastLikedAt: serverTimestamp()
      });
    }
    try {
      await batch.commit();
      return { liked: false, stationKey };
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, likePath);
    }
  } else {
    batch.set(likeRef, {
      userId,
      stationKey,
      stationId,
      stationName,
      stationUrl,
      stationGenre,
      stationCountry,
      stationBitrate,
      hourOfDay,
      dayOfWeek,
      likedAt: serverTimestamp()
    });

    if (stationExists) {
      batch.update(stationRef, {
        likesCount: increment(1),
        stationName,
        stationUrl,
        stationGenre,
        stationCountry,
        lastLikedAt: serverTimestamp()
      });
    } else {
      batch.set(stationRef, {
        stationKey,
        stationName,
        stationUrl,
        stationGenre,
        stationCountry,
        likesCount: 1,
        createdAt: serverTimestamp(),
        lastLikedAt: serverTimestamp()
      });
    }

    try {
      await batch.commit();
      return { liked: true, stationKey };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${likePath} + ${stationPath}`);
    }
  }
}
