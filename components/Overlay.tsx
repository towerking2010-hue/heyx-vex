import React, { useEffect, useState } from 'react';
import type { DesktopAnnotation } from '../src/types/annotations';
import './Overlay.css';

const colors: Record<string, string> = {
  purple: '#c69aff',
  blue: '#78b8ff',
  green: '#7de0b1',
  amber: '#ffd17a',
  red: '#ff858d',
  white: '#ffffff'
};

export default function Overlay() {
  const [annotations, setAnnotations] = useState<DesktopAnnotation[]>([]);

  useEffect(() => window.heyvex.onAnnotations(setAnnotations), []);

  return (
    <div className="vex-annotation-overlay" aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs>
          {Object.entries(colors).map(([name, color]) => (
            <marker id={`vex-arrow-${name}`} key={name} markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto" markerUnits="strokeWidth">
              <path d="M0,0 L0,6 L7,3 z" fill={color} />
            </marker>
          ))}
        </defs>
        {annotations.map((annotation, index) => {
          const color = colors[annotation.color || 'purple'] || colors.purple;
          const x = annotation.x;
          const y = annotation.y;
          if (annotation.kind === 'circle') {
            return <circle key={index} cx={x} cy={y} r={annotation.radius || 34} fill="none" stroke={color} strokeWidth="3" strokeDasharray="7 4" />;
          }
          if (annotation.kind === 'rect') {
            return <rect key={index} x={x} y={y} width={annotation.width || 80} height={annotation.height || 48} rx="7" fill="none" stroke={color} strokeWidth="3" strokeDasharray="7 4" />;
          }
          if (annotation.kind === 'arrow') {
            return <line key={index} x1={x} y1={y} x2={x + (annotation.width || 80)} y2={y + (annotation.height || 40)} stroke={color} strokeWidth="4" strokeLinecap="round" markerEnd={`url(#vex-arrow-${annotation.color || 'purple'})`} />;
          }
          return (
            <g key={index}>
              <rect x={x - 5} y={y - 25} width={Math.max(110, (annotation.label || '').length * 9 + 18)} height="34" rx="8" fill="rgba(17,13,28,.92)" stroke={color} strokeWidth="1.5" />
              <text x={x + 4} y={y - 3} fill="#fff" fontSize="15" fontWeight="600">{annotation.label || 'Look here'}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
