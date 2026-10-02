import React from 'react';
import type { EyeShape as EyeShapeType } from '../types';

interface EyeShapeProps {
  shape: EyeShapeType;
  cx: number;
  cy: number;
  eyeColor: string;
}

export const EyeShape: React.FC<EyeShapeProps> = ({ shape, cx, cy, eyeColor }) => {
  const color = eyeColor;

  const renderEye = () => {
    switch (shape) {
      case 'open':
        return <circle r={9} fill={color} />;
      case 'wide':
        return <circle r={13} fill={color} />;
      case 'squint':
        return <circle r={5} fill={color} />;
      case 'closed':
      case 'wink':
        return <path d="M -9 0 Q 0 9 9 0" fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" />;
      case 'sleepy':
        return (
          <g>
            <circle r={9} fill={color} />
            {/* Drooping eyelid — covers top half */}
            <rect x={-10} y={-10} width={20} height={11} fill="var(--mascot-primary)" rx={2} />
          </g>
        );
      case 'star': {
        // 4-pointed star inscribed in r=11
        const s = 11;
        const inner = s * 0.4;
        const pts = [0,1,2,3].map((i) => {
          const outerAngle = (i * Math.PI) / 2 - Math.PI / 2;
          const innerAngle = outerAngle + Math.PI / 4;
          return `${(s * Math.cos(outerAngle)).toFixed(2)},${(s * Math.sin(outerAngle)).toFixed(2)} ${(inner * Math.cos(innerAngle)).toFixed(2)},${(inner * Math.sin(innerAngle)).toFixed(2)}`;
        });
        return <polygon points={pts.join(' ')} fill={color} />;
      }
      case 'heart':
        return (
          <path
            d="M 0,-3 C 0,-9 -9,-9 -9,-3 C -9,1 0,9 0,9 C 0,9 9,1 9,-3 C 9,-9 0,-9 0,-3 Z"
            fill={color}
          />
        );
      case 'spiral':
        return (
          <path
            d="M 0,0 C 2,-5 8,-5 8,0 C 8,6 2,9 -2,7 C -8,4 -9,-4 -4,-8 C 2,-12 10,-10 11,-4"
            fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round"
          />
        );
      case 'teardrop':
        return (
          <g>
            <circle r={9} fill={color} />
            <path d="M -3,8 Q 0,15 3,8" fill={color} />
          </g>
        );
      case 'annoyed':
        return (
          <g>
            <circle r={9} fill={color} />
            {/* Flat upper eyelid bar */}
            <rect x={-10} y={-10} width={20} height={7} fill="var(--mascot-primary)" />
          </g>
        );
      case 'looking_up':
        return (
          /* circle shifted up by 4px */
          <circle r={9} cy={-4} fill={color} />
        );
      default:
        return <circle r={9} fill={color} />;
    }
  };

  return <g transform={`translate(${cx}, ${cy})`}>{renderEye()}</g>;
};
