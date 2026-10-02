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

  // Face coordinate layout inside 200x200 canvas (concentrated at TOP)
  const leftEyeCx = 77;
  const rightEyeCx = 123;
  const eyeCy = 62;
  const mouthCy = 92;

  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      aria-hidden="true"
      className={className}
      style={style}
    >
      {/* 1. Round Pink Body Circle */}
      <BlobPath color={color} />

      {/* 2. Optional blush */}
      {blush && <BlushCircles cheekColor={cheekColor} leftCx={63} rightCx={137} cy={76} />}

      {/* 3. Eyes & Eyebrows */}
      <EyeShape shape={leftEye}  cx={leftEyeCx}  cy={eyeCy} eyeColor={eyeColor} />
      <EyeShape shape={rightEye} cx={rightEyeCx} cy={eyeCy} eyeColor={eyeColor} />

      {/* 4. Specs with lighter pink shade, compact round lenses & temple arms */}
      <GlassesShape leftCx={leftEyeCx} rightCx={rightEyeCx} cy={eyeCy} radius={24} strokeWidth={4.5} />

      {/* 5. Outline unfilled mouth */}
      <MouthShape shape={mouth} cx={100} cy={mouthCy} eyeColor={eyeColor} />
    </svg>
  );
};
