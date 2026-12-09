import { normalizedStationName } from './stationSearch';

// FIX67: verified historical names only; never infer a station from a frequency
// or a partial name. Identity is the existing UUID, not a new catalogue record.
const KAN_GIMEL = {
  stationuuid: 'e8c19fc3-7409-4999-a9dd-b3d81cf934ed',
  searchName: 'KAN Gimel',
} as const;
const historicalNames = new Set(['Reshet Gimmel', 'Reshet Gimel'].map(normalizedStationName));

export function stationAlias(name: string) {
  return historicalNames.has(normalizedStationName(name)) ? KAN_GIMEL : undefined;
}
