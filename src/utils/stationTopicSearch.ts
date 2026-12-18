/**
 * A small, explicit bridge between common user-facing business/finance topics
 * and the free-form tags used by Radio Browser. These are search aliases only;
 * they do not create or reclassify station genres.
 */
const normalize = (value: string): string => value
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLocaleLowerCase('ru')
  .replace(/ё/g, 'е')
  .replace(/\s+/g, ' ')
  .trim();

const TOPIC_ALIASES: Record<string, string> = {
  'финансы': 'financ',
  'финансов': 'financ',
  'финансовый': 'financ',
  'финансовая': 'financ',
  'финансовое': 'financ',
  'финансовые': 'financ',
  'финансовые новости': 'financ',
  'финансовый рынок': 'financ',
  finance: 'financ',
  finances: 'financ',
  financial: 'financ',
  'financial news': 'financ',
  'financial markets': 'financ',

  'экономика': 'econom',
  'экономики': 'econom',
  'экономику': 'econom',
  'экономический': 'econom',
  'экономическая': 'econom',
  'экономические': 'econom',
  'экономические новости': 'econom',
  economy: 'econom',
  economics: 'econom',
  economic: 'econom',
  'economic news': 'econom',
  economia: 'econom',
  ekonomi: 'econom',

  бизнес: 'business',
  'бизнес новости': 'business',
  'бизнес и экономика': 'business',
  деловой: 'business',
  business: 'business',
  'business news': 'business',
  'business talk': 'business',
  'business and economy': 'business',
  'business & economy': 'business'
};

/** Topic-specific prefix used only when a station-name query has no results. */
export function topicTagPrefix(query: string): string | undefined {
  const value = normalize(query);
  if (!value) return undefined;
  const exact = TOPIC_ALIASES[value];
  if (exact) return exact;

  // Also support natural partial queries while typing, without broadening
  // unrelated station-name searches.
  if (value.length >= 4 && (value.startsWith('финан') || value.startsWith('financ'))) return 'financ';
  if (value.length >= 4 && (value.startsWith('эконом') || value.startsWith('econom'))) return 'econom';
  if (value.length >= 4 && (value.startsWith('бизнес') || value.startsWith('business'))) return 'business';
  return undefined;
}

/** Prefix used by the genre dropdown's on-demand lookup for infrequent tags. */
export function genreTagSearchPrefix(query: string): string | undefined {
  const value = normalize(query);
  const exactLookup: Record<string, string> = {
    finance: 'finance',
    finances: 'finance',
    financial: 'financial',
    'financial news': 'financial',
    'финансы': 'finance',
    'финансовый': 'financial',
    'финансовая': 'financial',
    'финансовое': 'financial',
    'финансовые': 'financial',
    'финансовые новости': 'financial news',
    'экономика': 'economics',
    'экономики': 'economics',
    'экономику': 'economics',
    economics: 'economics',
    economy: 'economy',
    economic: 'economic',
    'экономический': 'economic',
    'экономическая': 'economic',
    'экономические': 'economic',
    'экономические новости': 'economic news',
    'бизнес и экономика': 'business',
    бизнес: 'business'
  };
  const exact = exactLookup[value];
  if (exact) return exact;
  const topic = topicTagPrefix(query);
  if (topic) return topic;
  if (value.length < 3 || !/^[a-z0-9]+(?:[ -][a-z0-9]+)*$/.test(value)) return undefined;
  return value;
}
