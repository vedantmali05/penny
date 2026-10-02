import React from 'react';
import { BlobPath } from './shapes/BlobPath';
import { GlassesShape } from './shapes/GlassesShape';
import { EyeShape } from './shapes/EyeShape';
import { MouthShape } from './shapes/MouthShape';
import { BlushCircles } from './shapes/BlushCircles';
import { ACTION_PRESETS } from './presets';
import type { PennyProps } from './types';

export const Penny: React.FC<PennyProps> = ({
  size = 120,
  color = 'var(--mascot-primary)',
  leftEye: leftEyeProp,
  rightEye: rightEyeProp,
  mouth: mouthProp,
  blush: blushProp,
  action,
  className,
  style,
}) => {
  const preset = action ? ACTION_PRESETS[action] : null;

  // Explicit props win over preset
  const leftEye  = leftEyeProp  ?? preset?.leftEye  ?? 'open';
  const rightEye = rightEyeProp ?? preset?.rightEye ?? 'open';
  const mouth    = mouthProp    ?? preset?.mouth    ?? 'smile';
  const blush    = blushProp    ?? preset?.blush    ?? false;

  const eyeColor   = 'var(--mascot-eye)';
  const cheekColor = 'var(--mascot-cheek)';

  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      aria-hidden="true"
      className={className}
      style={style}
    >
      {/* 1. Huge body circle filling canvas (r=96) */}
      <BlobPath color={color} />

      {/* 2. Optional blush */}
      {blush && <BlushCircles cheekColor={cheekColor} />}

      {/* 3. Compact eyes with eyebrows concentrated at (72, 68) & (128, 68) */}
      <EyeShape shape={leftEye}  cx={72}  cy={68} eyeColor={eyeColor} />
      <EyeShape shape={rightEye} cx={128} cy={68} eyeColor={eyeColor} />

      {/* 4. Compact glasses concentrated in top face space */}
      <GlassesShape leftCx={72} rightCx={128} cy={68} radius={28} strokeWidth={4.5} />

      {/* 5. Non-filled outline mouth concentrated near top of head (cy=102) */}
      <MouthShape shape={mouth} cx={100} cy={102} eyeColor={eyeColor} />
    </svg>
  );
};
