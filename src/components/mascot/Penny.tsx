import React from 'react';
import { BlobPath } from './shapes/BlobPath';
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
      <BlobPath color={color} />
      {blush && <BlushCircles cheekColor={cheekColor} />}
      {/* Left eye at (72, 78), Right eye at (128, 78) */}
      <EyeShape shape={leftEye}  cx={72}  cy={78} eyeColor={eyeColor} />
      <EyeShape shape={rightEye} cx={128} cy={78} eyeColor={eyeColor} />
      {/* Mouth centered at (100, 132) */}
      <MouthShape shape={mouth} cx={100} cy={132} eyeColor={eyeColor} />
    </svg>
  );
};
