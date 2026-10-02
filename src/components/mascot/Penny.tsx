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
      {/* 1. Very large body circle peeking into viewport */}
      <BlobPath color={color} />

      {/* 2. Optional blush */}
      {blush && <BlushCircles cheekColor={cheekColor} />}

      {/* 3. Eyes with eyebrows concentrated on top part of head */}
      <EyeShape shape={leftEye}  cx={52}  cy={68} eyeColor={eyeColor} />
      <EyeShape shape={rightEye} cx={148} cy={68} eyeColor={eyeColor} />

      {/* 4. Oversized glasses with bridge gap going outside head bounds */}
      <GlassesShape leftCx={52} rightCx={148} cy={68} radius={42} strokeWidth={5.5} />

      {/* 5. Outline mouth concentrated near top part of head */}
      <MouthShape shape={mouth} cx={100} cy={118} eyeColor={eyeColor} />
    </svg>
  );
};
