import React from 'react';
import './AnimeCharacter.css';

interface KeyStatus { id: string; provider: string; health: string; quotaRemaining: number; priority: number; }
interface AnimeCharacterProps { enabled: boolean; characterName: string; keys: KeyStatus[]; compact?: boolean; }

const AnimeCharacter: React.FC<AnimeCharacterProps> = ({ enabled, characterName, keys, compact = false }) => {
  const healthy = keys.filter(key => key.health === 'healthy').length;
  const expression = !enabled ? 'sleepy' : healthy > 0 ? 'happy' : 'thinking';
  const total = keys.length;
  return (
    <div className={`anime-character ${compact ? 'compact' : ''}`} aria-label={characterName + ' character companion'}>
      <div className={`vex-character vex-${expression}`}>
        <svg viewBox="0 0 240 270" className="character-svg" role="img" aria-label={characterName + ', pink-haired cat-eared AI companion'}>
          <defs>
            <linearGradient id="vexHair" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffd0ed"/><stop offset=".48" stopColor="#f28bc8"/><stop offset="1" stopColor="#a77be9"/></linearGradient>
            <linearGradient id="vexHoodie" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#292333"/><stop offset="1" stopColor="#111019"/></linearGradient>
            <linearGradient id="vexEye" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c7a2ff"/><stop offset="1" stopColor="#7045b7"/></linearGradient>
            <filter id="vexGlow"><feGaussianBlur stdDeviation="5"/></filter>
          </defs>
          <ellipse cx="120" cy="252" rx="70" ry="9" fill="#9e70df" opacity=".2" filter="url(#vexGlow)"/>
          <path d="M62 104 38 23 Q36 11 49 19 L105 57 M178 104 202 23 Q204 11 191 19 L135 57" fill="#bd78dd" stroke="#7545a8" strokeWidth="4" strokeLinejoin="round"/>
          <path d="M54 79 47 35 83 62 M186 79 193 35 157 62" fill="#ffb4d9"/>
          <path d="M53 111 Q31 145 43 220 L76 241 91 165 M187 111 Q209 145 197 220 L164 241 149 165" fill="url(#vexHair)" stroke="#a75cba" strokeWidth="3"/>
          <path d="M61 177 Q35 194 48 242 Q72 250 91 220 M179 177 Q205 194 192 242 Q168 250 149 220" fill="none" stroke="#e98acb" strokeWidth="13" strokeLinecap="round"/>
          <path d="M67 179 Q47 204 64 245 M173 179 Q193 204 176 245" fill="none" stroke="#ffd1ec" strokeWidth="4" strokeLinecap="round" opacity=".8"/>
          <path d="M72 198 Q78 176 120 176 Q162 176 168 198 L190 264 H50 Z" fill="url(#vexHoodie)" stroke="#51445f" strokeWidth="3"/>
          <path d="M88 189 120 215 152 189" fill="none" stroke="#8f6ac4" strokeWidth="5"/>
          <path d="M110 215 Q120 226 130 215 L136 245 H104 Z" fill="#17131f" stroke="#8c67c2" strokeWidth="2"/>
          <circle cx="120" cy="235" r="10" fill="#bd9aff" stroke="#67479c" strokeWidth="2"/>
          <path d="M116 235 Q120 228 124 235 Q120 242 116 235" fill="#fff"/>
          <ellipse cx="120" cy="113" rx="64" ry="71" fill="#ffe1df" stroke="#d89ba9" strokeWidth="2"/>
          <path d="M57 112 Q49 48 112 43 Q169 35 184 94 Q166 77 151 77 Q127 74 110 57 Q94 82 57 112" fill="url(#vexHair)" stroke="#a75cba" strokeWidth="3"/>
          <path d="M57 93 Q46 137 65 169 Q76 142 76 114 M183 91 Q195 130 174 171 Q163 141 164 111" fill="url(#vexHair)" stroke="#a75cba" strokeWidth="3"/>
          <path d="M83 102 Q98 89 108 104" fill="none" stroke="#553d73" strokeWidth="5" strokeLinecap="round"/>
          <path d="M132 104 Q144 89 158 102" fill="none" stroke="#553d73" strokeWidth="5" strokeLinecap="round"/>
          {expression === 'sleepy' ? <>
            <path d="M83 119 Q96 126 108 119 M132 119 Q144 126 157 119" fill="none" stroke="#59406f" strokeWidth="5" strokeLinecap="round"/>
          </> : <>
            <ellipse cx="96" cy="121" rx="12" ry="18" fill="url(#vexEye)"/><ellipse cx="145" cy="121" rx="12" ry="18" fill="url(#vexEye)"/>
            <ellipse cx="96" cy="123" rx="5" ry="10" fill="#21172e"/><ellipse cx="145" cy="123" rx="5" ry="10" fill="#21172e"/>
            <circle cx="92" cy="115" r="4" fill="#fff"/><circle cx="141" cy="115" r="4" fill="#fff"/>
          </>}
          <ellipse cx="76" cy="143" rx="12" ry="6" fill="#f49ab5" opacity=".55"/><ellipse cx="164" cy="143" rx="12" ry="6" fill="#f49ab5" opacity=".55"/>
          {expression === 'happy' ? <path d="M108 151 Q120 164 133 151" fill="none" stroke="#b86b86" strokeWidth="3.5" strokeLinecap="round"/> : <path d="M112 153 Q120 150 128 153" fill="none" stroke="#b86b86" strokeWidth="3" strokeLinecap="round"/>}
          <path d="M143 59 154 46 165 58" fill="none" stroke="#49365f" strokeWidth="6" strokeLinecap="round"/>
          <path d="M79 60 Q90 41 103 42" fill="none" stroke="#fff0fa" strokeWidth="5" strokeLinecap="round" opacity=".8"/>
          <path d="M68 77 Q80 61 91 57" fill="none" stroke="#fff0fa" strokeWidth="3" strokeLinecap="round" opacity=".65"/>
        </svg>
      </div>
      {!compact && <div className="character-info">
        <h3 className="character-name">{characterName}</h3>
        <div className="status-display">
          <div className="status-item"><span className="status-label">Provider keys</span><span className="status-value">{healthy}/{total} healthy</span></div>
          <div className="status-item"><span className="status-label">Personality</span><span className="status-value">Your little desktop partner</span></div>
        </div>
      </div>}
    </div>
  );
};
export default AnimeCharacter;
