/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PlayerMoodId } from '../types';
import moodOceanImg from '../assets/images/mood_ocean_luminous_1795991944387.webp';
import moodNightChillImg from '../assets/images/mood_night_chill_bright_1795991945269.webp';
import moodAuroraImg from '../assets/images/mood_aurora_vivid_1795991944793.webp';
import moodPulseImg from '../assets/images/mood_sonic_wave_bright_1795991946117.webp';
import moodSunsetImg from '../assets/images/mood_sunset_glow_1795991946893.webp';

export interface PlayerMoodOption {
  id: PlayerMoodId;
  label: string;
  vibe: string;
  image: string | null;
  tintGradient: string;
  swatchGradient: string;
}

export const PLAYER_MOODS: PlayerMoodOption[] = [
  {
    id: 'ocean',
    label: 'Глубокий океан',
    vibe: 'Бирюзовый свет и глубина',
    image: moodOceanImg,
    tintGradient: 'from-[#051829]/30 via-transparent to-[#050B18]/65',
    swatchGradient: 'linear-gradient(135deg, #0891B2 0%, #14F1D9 55%, #072038 100%)'
  },
  {
    id: 'night_chill',
    label: 'Ночной чилл',
    vibe: 'Огни гавани и дождь',
    image: moodNightChillImg,
    tintGradient: 'from-[#071526]/30 via-transparent to-[#050B18]/68',
    swatchGradient: 'linear-gradient(135deg, #0F3460 0%, #22D3EE 50%, #F59E0B 100%)'
  },
  {
    id: 'aurora',
    label: 'Сияние',
    vibe: 'Северное сияние и фьорд',
    image: moodAuroraImg,
    tintGradient: 'from-[#071529]/28 via-transparent to-[#050B18]/65',
    swatchGradient: 'linear-gradient(135deg, #312E81 0%, #2DD4BF 55%, #14F1D9 100%)'
  },
  {
    id: 'pulse',
    label: 'Энергия волны',
    vibe: 'Световые волны студии',
    image: moodPulseImg,
    tintGradient: 'from-[#061422]/28 via-transparent to-[#050B18]/68',
    swatchGradient: 'linear-gradient(135deg, #0EA5E9 0%, #14F1D9 60%, #0A1326 100%)'
  },
  {
    id: 'sunset',
    label: 'Закатный бриз',
    vibe: 'Тёплый закат у океана',
    image: moodSunsetImg,
    tintGradient: 'from-[#0A1328]/25 via-transparent to-[#050B18]/65',
    swatchGradient: 'linear-gradient(135deg, #F59E0B 0%, #FB7185 45%, #0284C7 100%)'
  },
  {
    id: 'cover',
    label: 'Обложка станции',
    vibe: 'Под цвет логотипа',
    image: null,
    tintGradient: 'from-[var(--primary)]/10 via-transparent to-indigo-500/10',
    swatchGradient: 'linear-gradient(135deg, #0A1326 0%, #172746 60%, #6366F1 100%)'
  }
];
