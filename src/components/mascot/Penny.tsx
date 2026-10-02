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
  const leftEye = leftEyeProp ?? preset?.leftEye ?? 'open';
  const rightEye = rightEyeProp ?? preset?.rightEye ?? 'open';
  const mouth = mouthProp ?? preset?.mouth ?? 'smile';
  const blush = blushProp ?? preset?.blush ?? false;

  const eyeColor = 'var(--mascot-eye)';
  const cheekColor = 'var(--mascot-cheek)';

  return (
    <svg
      viewBox="0 0 400 400"
      width={size}
      height={size}
      aria-hidden="true"
      className={className}
      style={style}
    >
      {/* 1. Gigantic body circle peeking into the viewport */}
      <BlobPath color={color} />

      {/* 2. Optional blush */}
      {blush && <BlushCircles cheekColor={cheekColor} />}

      {/* 3. Eyes with eyebrows concentrated on top part of body (cy=65) */}
      <EyeShape shape={leftEye} cx={48} cy={65} eyeColor={eyeColor} />
      <EyeShape shape={rightEye} cx={152} cy={65} eyeColor={eyeColor} />

      {/* 4. Giant glasses extending across the entire width with center bridge gap */}
      <GlassesShape leftCx={48} rightCx={152} cy={65} radius={48} strokeWidth={6} />

      {/* 5. Non-filled outline mouth concentrated near top part of body (cy=120) */}
      <MouthShape shape={mouth} cx={100} cy={120} eyeColor={eyeColor} />
    </svg>
  );
};
