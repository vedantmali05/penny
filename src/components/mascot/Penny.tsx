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
      {/* 1. Round body (no antenna) */}
      <BlobPath color={color} />

      {/* 2. Optional blush */}
      {blush && <BlushCircles cheekColor={cheekColor} />}

      {/* 3. Eyes with eyebrows (independent object) */}
      <EyeShape shape={leftEye}  cx={68}  cy={95} eyeColor={eyeColor} />
      <EyeShape shape={rightEye} cx={132} cy={95} eyeColor={eyeColor} />

      {/* 4. Oversized glasses (standalone overlay extending past head) */}
      <GlassesShape leftCx={60} rightCx={140} cy={92} radius={38} strokeWidth={5.5} />

      {/* 5. Bigger non-filled outline mouth */}
      <MouthShape shape={mouth} cx={100} cy={146} eyeColor={eyeColor} />
    </svg>
  );
};
