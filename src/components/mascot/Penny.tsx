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
      {/* 1. Huge body circle filling canvas with full circular curvature visible */}
      <BlobPath color={color} />

      {/* 2. Optional blush */}
      {blush && <BlushCircles cheekColor={cheekColor} />}

      {/* 3. Eyes with eyebrows concentrated on upper part of head (cy=60) */}
      <EyeShape shape={leftEye}  cx={54}  cy={60} eyeColor={eyeColor} />
      <EyeShape shape={rightEye} cx={146} cy={60} eyeColor={eyeColor} />

      {/* 4. Oversized glasses with bridge gap going outside face bounds */}
      <GlassesShape leftCx={54} rightCx={146} cy={60} radius={42} strokeWidth={5.5} />

      {/* 5. Non-filled outline mouth concentrated near top part of head (cy=108) */}
      <MouthShape shape={mouth} cx={100} cy={108} eyeColor={eyeColor} />
    </svg>
  );
};
