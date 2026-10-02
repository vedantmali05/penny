import React from 'react';

// ============================================================================
// Types
// ============================================================================

export type EyeShape =
  | 'open'        // standard filled circle
  | 'closed'      // gentle arc curving downward
  | 'wink'        // same shape as closed
  | 'wide'        // enlarged circle
  | 'squint'      // tiny circle
  | 'sleepy'      // half-circle
  | 'star'        // 4-point star
  | 'heart'       // heart bezier
  | 'spiral'      // two-turn swirl path
  | 'teardrop'    // circle + teardrop
  | 'annoyed'     // circle with straight upper lid
  | 'looking_up'; // circle offset upward

export type MouthShape =
  | 'neutral'         // flat horizontal line
  | 'smile'           // gentle upward arc
  | 'big_smile'       // wide open line smile
  | 'grin'            // very wide arc
  | 'frown'           // downward arc
  | 'deep_frown'      // deeper downward arc
  | 'pout'            // small downward arc
  | 'open_o'          // unfilled circle line
  | 'open_triangle'   // unfilled triangle line
  | 'open_wide'       // unfilled rect line
  | 'smirk'           // asymmetric line
  | 'shy_smile'       // small arc off-center
  | 'tongue_out'      // double arc outline
  | 'zip'             // dashed line
  | 'wavy'            // sinusoidal line
  | 'cat'             // cat-like W line
  | 'tremble';        // downward arc + worry lines

export type ActionPreset =
  | 'hi' | 'happy' | 'big_happy' | 'sad' | 'deep_sad'
  | 'surprised' | 'wink' | 'sleepy' | 'love' | 'thinking'
  | 'excited' | 'shy' | 'worried' | 'dizzy' | 'sitting'
  | 'amazed' | 'cat' | 'meh' | 'zip' | 'shouting' | 'looking_up';

export type GazeDirection = 'left' | 'right' | 'up' | 'down' | 'center' | 'default';

export interface PennyProps {
  size?: number;
  color?: string;
  leftEye?: EyeShape;
  rightEye?: EyeShape;
  mouth?: MouthShape;
  blush?: boolean;
  gaze?: GazeDirection;
  action?: ActionPreset;
  className?: string;
  style?: React.CSSProperties;
}

interface Preset {
  leftEye: EyeShape;
  rightEye: EyeShape;
  mouth: MouthShape;
  blush: boolean;
}

// ============================================================================
// Action Presets
// ============================================================================

export const ACTION_PRESETS: Record<ActionPreset, Preset> = {
  hi:          { leftEye: 'open',       rightEye: 'wink',       mouth: 'big_smile',     blush: false },
  happy:       { leftEye: 'open',       rightEye: 'open',       mouth: 'smile',         blush: false },
  big_happy:   { leftEye: 'open',       rightEye: 'open',       mouth: 'big_smile',     blush: false },
  sad:         { leftEye: 'squint',     rightEye: 'squint',     mouth: 'frown',         blush: false },
  deep_sad:    { leftEye: 'teardrop',   rightEye: 'teardrop',   mouth: 'deep_frown',    blush: false },
  surprised:   { leftEye: 'wide',       rightEye: 'wide',       mouth: 'open_o',        blush: false },
  wink:        { leftEye: 'wink',       rightEye: 'open',       mouth: 'smile',         blush: false },
  sleepy:      { leftEye: 'sleepy',     rightEye: 'sleepy',     mouth: 'neutral',       blush: false },
  love:        { leftEye: 'heart',      rightEye: 'heart',      mouth: 'smile',         blush: false },
  thinking:    { leftEye: 'looking_up', rightEye: 'squint',     mouth: 'wavy',          blush: false },
  excited:     { leftEye: 'star',       rightEye: 'star',       mouth: 'open_wide',     blush: false },
  shy:         { leftEye: 'squint',     rightEye: 'squint',     mouth: 'shy_smile',     blush: false },
  worried:     { leftEye: 'annoyed',    rightEye: 'annoyed',    mouth: 'tremble',       blush: false },
  dizzy:       { leftEye: 'spiral',     rightEye: 'spiral',     mouth: 'open_o',        blush: false },
  sitting:     { leftEye: 'open',       rightEye: 'open',       mouth: 'neutral',       blush: false },
  amazed:      { leftEye: 'wide',       rightEye: 'wide',       mouth: 'open_triangle', blush: false },
  cat:         { leftEye: 'closed',     rightEye: 'closed',     mouth: 'cat',           blush: false },
  meh:         { leftEye: 'squint',     rightEye: 'squint',     mouth: 'wavy',          blush: false },
  zip:         { leftEye: 'open',       rightEye: 'open',       mouth: 'zip',           blush: false },
  shouting:    { leftEye: 'open',       rightEye: 'open',       mouth: 'open_wide',     blush: false },
  looking_up:  { leftEye: 'looking_up', rightEye: 'looking_up', mouth: 'neutral',       blush: false },
};

// ============================================================================
// Modular Sub-Components (Internal vector shapes)
// ============================================================================

const BlobPath: React.FC<{ color?: string }> = ({
  color = 'var(--mascot-primary, #FA7B85)',
}) => <circle cx={100} cy={100} r={76} fill={color} />;

const BlushCircles: React.FC<{ cheekColor: string; leftCx?: number; rightCx?: number; cy?: number }> = ({
  cheekColor,
  leftCx = 63,
  rightCx = 137,
  cy = 76,
}) => (
  <g opacity={0.45}>
    <ellipse cx={leftCx} cy={cy} rx={11} ry={6.5} fill={cheekColor} />
    <ellipse cx={rightCx} cy={cy} rx={11} ry={6.5} fill={cheekColor} />
  </g>
);

const GlassesShape: React.FC<{
  leftCx?: number;
  rightCx?: number;
  cy?: number;
  radius?: number;
  color?: string;
  strokeWidth?: number;
}> = ({
  leftCx = 77,
  rightCx = 123,
  cy = 62,
  radius = 24,
  color = 'var(--mascot-glasses, #FFE4E8)',
  strokeWidth = 4.5,
}) => {
  const bridgeStartX = leftCx + radius - 2;
  const bridgeEndX = rightCx - radius + 2;
  const bridgeMidX = (leftCx + rightCx) / 2;

  const leftTempleStartX = leftCx - radius + 1;
  const leftTempleEndX = leftCx - radius - 16;
  const rightTempleStartX = rightCx + radius - 1;
  const rightTempleEndX = rightCx + radius + 16;

  return (
    <g>
      {/* Left Temple Arm */}
      <path
        d={`M ${leftTempleStartX} ${cy} Q ${leftTempleStartX - 8} ${cy - 2} ${leftTempleEndX} ${cy - 5}`}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      {/* Right Temple Arm */}
      <path
        d={`M ${rightTempleStartX} ${cy} Q ${rightTempleStartX + 8} ${cy - 2} ${rightTempleEndX} ${cy - 5}`}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      {/* Left Lens Circle */}
      <circle cx={leftCx} cy={cy} r={radius} fill="none" stroke={color} strokeWidth={strokeWidth} />
      {/* Right Lens Circle */}
      <circle cx={rightCx} cy={cy} r={radius} fill="none" stroke={color} strokeWidth={strokeWidth} />
      {/* Bridge / Spacer */}
      <path
        d={`M ${bridgeStartX} ${cy - 1} Q ${bridgeMidX} ${cy - 4} ${bridgeEndX} ${cy - 1}`}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
    </g>
  );
};

const EyeShapeComponent: React.FC<{
  shape: EyeShape;
  cx: number;
  cy: number;
  eyeColor: string;
}> = ({ shape, cx, cy, eyeColor }) => {
  const color = eyeColor;

  const renderEyebrow = (dy = -13, angle = 0, curve = -2.5) => (
    <path
      d={`M -7 ${dy} Q 0 ${dy + curve} 7 ${dy}`}
      fill="none"
      stroke={color}
      strokeWidth={2.2}
      strokeLinecap="round"
      transform={angle ? `rotate(${angle})` : undefined}
    />
  );

  const renderEye = () => {
    switch (shape) {
      case 'open':
        return (
          <g>
            {renderEyebrow(-13, 0, -2.5)}
            <circle r={4.8} fill={color} />
          </g>
        );
      case 'wide':
        return (
          <g>
            {renderEyebrow(-14, 0, -4)}
            <circle r={6.2} fill={color} />
          </g>
        );
      case 'squint':
        return (
          <g>
            {renderEyebrow(-10, 0, -1.5)}
            <circle r={3.2} fill={color} />
          </g>
        );
      case 'closed':
      case 'wink':
        return (
          <g>
            {renderEyebrow(-12, 0, -2.5)}
            <path d="M -6 0 Q 0 -5 6 0" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
          </g>
        );
      case 'sleepy':
        return (
          <g>
            {renderEyebrow(-11, 5, 0)}
            <line x1={-6} y1={2} x2={6} y2={2} stroke={color} strokeWidth={2.2} strokeLinecap="round" />
          </g>
        );
      case 'star': {
        const s = 6.5;
        const inner = s * 0.4;
        const pts = [0, 1, 2, 3].map((i) => {
          const outerAngle = (i * Math.PI) / 2 - Math.PI / 2;
          const innerAngle = outerAngle + Math.PI / 4;
          return `${(s * Math.cos(outerAngle)).toFixed(2)},${(s * Math.sin(outerAngle)).toFixed(2)} ${(inner * Math.cos(innerAngle)).toFixed(2)},${(inner * Math.sin(innerAngle)).toFixed(2)}`;
        });
        return (
          <g>
            {renderEyebrow(-12, 0, -3)}
            <polygon points={pts.join(' ')} fill={color} />
          </g>
        );
      }
      case 'heart':
        return (
          <g>
            {renderEyebrow(-12, 0, -3)}
            <path
              d="M 0,-2 C 0,-6 -6,-6 -6,-2 C -6,1 0,6 0,6 C 0,6 6,1 6,-2 C 6,-6 0,-6 0,-2 Z"
              fill={color}
            />
          </g>
        );
      case 'spiral':
        return (
          <g>
            {renderEyebrow(-12, 0, -3)}
            <path
              d="M 0,0 C 2,-3 5,-3 5,0 C 5,4 2,5 -2,4 C -5,2 -6,-2 -3,-5 C 2,-7 6,-6 7,-2"
              fill="none"
              stroke={color}
              strokeWidth={2}
              strokeLinecap="round"
            />
          </g>
        );
      case 'teardrop':
        return (
          <g>
            {renderEyebrow(-12, -5, 2)}
            <circle r={4.8} fill={color} />
            <path d="M -2,5 Q 0,10 2,5" fill={color} />
          </g>
        );
      case 'annoyed':
        return (
          <g>
            {renderEyebrow(-10, -8, 2)}
            <circle r={4.8} fill={color} />
            <line x1={-6} y1={-2} x2={6} y2={-2} stroke={color} strokeWidth={2} />
          </g>
        );
      case 'looking_up':
        return (
          <g>
            {renderEyebrow(-14, 0, -4)}
            <circle r={4.8} cy={-3} fill={color} />
          </g>
        );
      default:
        return (
          <g>
            {renderEyebrow(-12, 0, -2.5)}
            <circle r={4.8} fill={color} />
          </g>
        );
    }
  };

  return <g transform={`translate(${cx}, ${cy})`}>{renderEye()}</g>;
};

const MouthShapeComponent: React.FC<{
  shape: MouthShape;
  cx: number;
  cy: number;
  eyeColor: string;
}> = ({ shape, cx, cy, eyeColor }) => {
  const color = eyeColor;
  const sw = 3.5;

  const renderMouth = () => {
    switch (shape) {
      case 'neutral':
        return <line x1={-10} y1={0} x2={10} y2={0} stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'smile':
        return <path d="M -12 0 Q 0 12 12 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'big_smile':
        return <path d="M -14 -2 Q 0 14 14 -2 Z" fill="none" stroke={color} strokeWidth={sw} strokeLinejoin="round" />;
      case 'grin':
        return <path d="M -14 0 Q 0 12 14 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'frown':
        return <path d="M -12 6 Q 0 -6 12 6" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'deep_frown':
        return <path d="M -14 8 Q 0 -10 14 8" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'pout':
        return <path d="M -6 3 Q 0 8 6 3" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'open_o':
        return <circle r={7} fill="none" stroke={color} strokeWidth={sw} />;
      case 'open_triangle':
        return <path d="M -8 5 L 0 -6 L 8 5 Z" fill="none" stroke={color} strokeWidth={sw} strokeLinejoin="round" />;
      case 'open_wide':
        return <rect x={-10} y={-5} width={20} height={11} rx={4} fill="none" stroke={color} strokeWidth={sw} />;
      case 'smirk':
        return <path d="M -10 2 Q 0 -3 10 -6" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'shy_smile':
        return <path d="M -7 1 Q 2 7 10 1" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
      case 'tongue_out':
        return (
          <g>
            <path d="M -12 0 Q 0 10 12 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <path d="M -4 4 Q 0 10 4 4" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />
          </g>
        );
      case 'zip':
        return (
          <g stroke={color} strokeWidth={sw} strokeLinecap="round">
            <line x1={-10} y1={0} x2={-5} y2={0} />
            <line x1={-2} y1={0} x2={2} y2={0} />
            <line x1={5} y1={0} x2={10} y2={0} />
          </g>
        );
      case 'wavy':
        return (
          <path
            d="M -12 0 C -8 -4 -4 4 0 0 C 4 -4 8 4 12 0"
            fill="none"
            stroke={color}
            strokeWidth={sw}
            strokeLinecap="round"
          />
        );
      case 'cat':
        return (
          <path
            d="M -12 2 Q -6 -4 0 2 Q 6 -4 12 2"
            fill="none"
            stroke={color}
            strokeWidth={sw}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      case 'tremble':
        return (
          <g>
            <path d="M -10 0 Q 0 -6 10 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />
            <line x1={-4} y1={-8} x2={-3} y2={-12} stroke={color} strokeWidth={2} strokeLinecap="round" />
            <line x1={4} y1={-8} x2={3} y2={-12} stroke={color} strokeWidth={2} strokeLinecap="round" />
          </g>
        );
      default:
        return <path d="M -12 0 Q 0 12 12 0" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
    }
  };

  return <g transform={`translate(${cx}, ${cy})`}>{renderMouth()}</g>;
};

// ============================================================================
// Main Penny Mascot Component
// ============================================================================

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
      <EyeShapeComponent shape={leftEye}  cx={leftEyeCx}  cy={eyeCy} eyeColor={eyeColor} />
      <EyeShapeComponent shape={rightEye} cx={rightEyeCx} cy={eyeCy} eyeColor={eyeColor} />

      {/* 4. Specs with lighter pink shade, compact round lenses & temple arms */}
      <GlassesShape leftCx={leftEyeCx} rightCx={rightEyeCx} cy={eyeCy} radius={24} strokeWidth={4.5} />

      {/* 5. Outline unfilled mouth */}
      <MouthShapeComponent shape={mouth} cx={100} cy={mouthCy} eyeColor={eyeColor} />
    </svg>
  );
};

export default Penny;
