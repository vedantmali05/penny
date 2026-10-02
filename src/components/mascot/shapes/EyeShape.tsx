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

  const renderEyebrow = (dy = -26, angle = 0, curve = -4) => (
    <path
      d={`M -9 ${dy} Q 0 ${dy + curve} 9 ${dy}`}
      fill="none"
      stroke={color}
      strokeWidth={3}
      strokeLinecap="round"
      transform={angle ? `rotate(${angle})` : undefined}
    />
  );

  const renderEye = () => {
    switch (shape) {
      case 'open':
        return (
          <g>
            {renderEyebrow(-25, 0, -4)}
            <circle r={6.5} fill={color} />
          </g>
        );
      case 'wide':
        return (
          <g>
            {renderEyebrow(-28, 0, -6)}
            <circle r={8.5} fill={color} />
          </g>
        );
      case 'squint':
        return (
          <g>
            {renderEyebrow(-22, 0, -2)}
            <circle r={4.5} fill={color} />
          </g>
        );
      case 'closed':
      case 'wink':
        return (
          <g>
            {renderEyebrow(-25, 0, -4)}
            <path d="M -8 0 Q 0 -7 8 0" fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" />
          </g>
        );
      case 'sleepy':
        return (
          <g>
            {renderEyebrow(-22, 5, 0)}
            <line x1={-8} y1={2} x2={8} y2={2} stroke={color} strokeWidth={3} strokeLinecap="round" />
          </g>
        );
      case 'star': {
        const s = 9;
        const inner = s * 0.4;
        const pts = [0, 1, 2, 3].map((i) => {
          const outerAngle = (i * Math.PI) / 2 - Math.PI / 2;
          const innerAngle = outerAngle + Math.PI / 4;
          return `${(s * Math.cos(outerAngle)).toFixed(2)},${(s * Math.sin(outerAngle)).toFixed(2)} ${(inner * Math.cos(innerAngle)).toFixed(2)},${(inner * Math.sin(innerAngle)).toFixed(2)}`;
        });
        return (
          <g>
            {renderEyebrow(-26, 0, -5)}
            <polygon points={pts.join(' ')} fill={color} />
          </g>
        );
      }
      case 'heart':
        return (
          <g>
            {renderEyebrow(-26, 0, -5)}
            <path
              d="M 0,-2 C 0,-7 -7,-7 -7,-2 C -7,1 0,7 0,7 C 0,7 7,1 7,-2 C 7,-7 0,-7 0,-2 Z"
              fill={color}
            />
          </g>
        );
      case 'spiral':
        return (
          <g>
            {renderEyebrow(-26, 0, -5)}
            <path
              d="M 0,0 C 2,-4 6,-4 6,0 C 6,5 2,7 -2,5 C -6,3 -7,-3 -3,-6 C 2,-9 8,-8 9,-3"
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
            {renderEyebrow(-25, -5, 2)}
            <circle r={6.5} fill={color} />
            <path d="M -2,6 Q 0,12 2,6" fill={color} />
          </g>
        );
      case 'annoyed':
        return (
          <g>
            {renderEyebrow(-22, -8, 2)}
            <circle r={6.5} fill={color} />
            <line x1={-8} y1={-3} x2={8} y2={-3} stroke={color} strokeWidth={2.5} />
          </g>
        );
      case 'looking_up':
        return (
          <g>
            {renderEyebrow(-27, 0, -6)}
            <circle r={6.5} cy={-3} fill={color} />
          </g>
        );
      default:
        return (
          <g>
            {renderEyebrow(-25, 0, -4)}
            <circle r={6.5} fill={color} />
          </g>
        );
    }
  };

  return <g transform={`translate(${cx}, ${cy})`}>{renderEye()}</g>;
};
