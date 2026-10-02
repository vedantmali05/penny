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

  const renderEyebrow = (dy = -20, angle = 0, curve = -3) => (
    <path
      d={`M -7 ${dy} Q 0 ${dy + curve} 7 ${dy}`}
      fill="none"
      stroke={color}
      strokeWidth={2.5}
      strokeLinecap="round"
      transform={angle ? `rotate(${angle})` : undefined}
    />
  );

  const renderEye = () => {
    switch (shape) {
      case 'open':
        return (
          <g>
            {renderEyebrow(-20, 0, -3)}
            <circle r={5.5} fill={color} />
          </g>
        );
      case 'wide':
        return (
          <g>
            {renderEyebrow(-23, 0, -5)}
            <circle r={7} fill={color} />
          </g>
        );
      case 'squint':
        return (
          <g>
            {renderEyebrow(-17, 0, -2)}
            <circle r={3.5} fill={color} />
          </g>
        );
      case 'closed':
      case 'wink':
        return (
          <g>
            {renderEyebrow(-20, 0, -3)}
            <path d="M -6 0 Q 0 -6 6 0" fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" />
          </g>
        );
      case 'sleepy':
        return (
          <g>
            {renderEyebrow(-17, 5, 0)}
            <line x1={-6} y1={2} x2={6} y2={2} stroke={color} strokeWidth={2.5} strokeLinecap="round" />
          </g>
        );
      case 'star': {
        const s = 7;
        const inner = s * 0.4;
        const pts = [0, 1, 2, 3].map((i) => {
          const outerAngle = (i * Math.PI) / 2 - Math.PI / 2;
          const innerAngle = outerAngle + Math.PI / 4;
          return `${(s * Math.cos(outerAngle)).toFixed(2)},${(s * Math.sin(outerAngle)).toFixed(2)} ${(inner * Math.cos(innerAngle)).toFixed(2)},${(inner * Math.sin(innerAngle)).toFixed(2)}`;
        });
        return (
          <g>
            {renderEyebrow(-20, 0, -4)}
            <polygon points={pts.join(' ')} fill={color} />
          </g>
        );
      }
      case 'heart':
        return (
          <g>
            {renderEyebrow(-20, 0, -4)}
            <path
              d="M 0,-2 C 0,-6 -6,-6 -6,-2 C -6,1 0,6 0,6 C 0,6 6,1 6,-2 C 6,-6 0,-6 0,-2 Z"
              fill={color}
            />
          </g>
        );
      case 'spiral':
        return (
          <g>
            {renderEyebrow(-20, 0, -4)}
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
            {renderEyebrow(-20, -5, 2)}
            <circle r={5.5} fill={color} />
            <path d="M -2,5 Q 0,10 2,5" fill={color} />
          </g>
        );
      case 'annoyed':
        return (
          <g>
            {renderEyebrow(-17, -8, 2)}
            <circle r={5.5} fill={color} />
            <line x1={-6} y1={-2} x2={6} y2={-2} stroke={color} strokeWidth={2} />
          </g>
        );
      case 'looking_up':
        return (
          <g>
            {renderEyebrow(-22, 0, -5)}
            <circle r={5.5} cy={-3} fill={color} />
          </g>
        );
      default:
        return (
          <g>
            {renderEyebrow(-20, 0, -3)}
            <circle r={5.5} fill={color} />
          </g>
        );
    }
  };

  return <g transform={`translate(${cx}, ${cy})`}>{renderEye()}</g>;
};
