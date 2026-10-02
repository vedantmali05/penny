import type { ActionPreset, EyeShape, MouthShape } from './types';

interface Preset { leftEye: EyeShape; rightEye: EyeShape; mouth: MouthShape; blush: boolean; }

export const ACTION_PRESETS: Record<ActionPreset, Preset> = {
  hi:          { leftEye: 'open',       rightEye: 'wink',       mouth: 'big_smile',    blush: false },
  happy:       { leftEye: 'open',       rightEye: 'open',       mouth: 'smile',        blush: false },
  big_happy:   { leftEye: 'open',       rightEye: 'open',       mouth: 'big_smile',    blush: false },
  sad:         { leftEye: 'squint',     rightEye: 'squint',     mouth: 'frown',        blush: false },
  deep_sad:    { leftEye: 'teardrop',   rightEye: 'teardrop',   mouth: 'deep_frown',   blush: false },
  surprised:   { leftEye: 'wide',       rightEye: 'wide',       mouth: 'open_o',       blush: false },
  wink:        { leftEye: 'wink',       rightEye: 'open',       mouth: 'smile',        blush: false },
  sleepy:      { leftEye: 'sleepy',     rightEye: 'sleepy',     mouth: 'neutral',      blush: false },
  love:        { leftEye: 'heart',      rightEye: 'heart',      mouth: 'smile',        blush: false },
  thinking:    { leftEye: 'looking_up', rightEye: 'squint',     mouth: 'wavy',         blush: false },
  excited:     { leftEye: 'star',       rightEye: 'star',       mouth: 'open_wide',    blush: false },
  shy:         { leftEye: 'squint',     rightEye: 'squint',     mouth: 'shy_smile',    blush: false },
  worried:     { leftEye: 'annoyed',    rightEye: 'annoyed',    mouth: 'tremble',      blush: false },
  dizzy:       { leftEye: 'spiral',     rightEye: 'spiral',     mouth: 'open_o',       blush: false },
  sitting:     { leftEye: 'open',       rightEye: 'open',       mouth: 'neutral',      blush: false },
  amazed:      { leftEye: 'wide',       rightEye: 'wide',       mouth: 'open_triangle',blush: false },
  cat:         { leftEye: 'closed',     rightEye: 'closed',     mouth: 'cat',          blush: false },
  meh:         { leftEye: 'squint',     rightEye: 'squint',     mouth: 'wavy',         blush: false },
  zip:         { leftEye: 'open',       rightEye: 'open',       mouth: 'zip',          blush: false },
  shouting:    { leftEye: 'open',       rightEye: 'open',       mouth: 'open_wide',    blush: false },
  looking_up:  { leftEye: 'looking_up', rightEye: 'looking_up', mouth: 'neutral',      blush: false },
};
