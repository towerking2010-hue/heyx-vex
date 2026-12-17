import React, { useState, useEffect } from 'react';
import './AnimeCharacter.css';

interface KeyStatus {
  id: string;
  provider: string;
  health: string;
  quotaRemaining: number;
  priority: number;
}

interface AnimeCharacterProps {
  enabled: boolean;
  characterName: string;
  keys: KeyStatus[];
  compact?: boolean;
}

const AnimeCharacter: React.FC<AnimeCharacterProps> = ({ enabled, characterName, keys, compact = false }) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [expression, setExpression] = useState<'happy' | 'thinking' | 'excited' | 'sleepy'>('happy');

  useEffect(() => {
    // Simulate processing when keys change
    if (keys.some(k => k.health === 'exhausted')) {
      setExpression('thinking');
      setIsProcessing(true);
      setTimeout(() => {
        setExpression('happy');
        setIsProcessing(false);
      }, 3000);
    }
  }, [keys]);

  // Calculate overall health
  const healthyKeys = keys.filter(k => k.health === 'healthy').length;
  const exhaustedKeys = keys.filter(k => k.health === 'exhausted').length;
  const totalKeys = keys.length;

  // Get expression based on health
  const getExpression = () => {
    if (!enabled) return 'sleepy';
    if (exhaustedKeys > 0 && healthyKeys === 0) return 'thinking';
    if (healthyKeys === totalKeys) return 'happy';
    if (healthyKeys > 0) return 'excited';
    return 'thinking';
  };

  // Use expression from state
  const currentExpression = expression;

  return (
    <div className={`anime-character ${compact ? 'compact' : ''}`}>
      <div className="character-container">
        <div className={`vex-character ${currentExpression} ${isProcessing ? 'processing' : ''}`}>
          {/* Anime girl SVG character - Vex */}
          <svg
            viewBox="0 0 200 300"
            className="character-svg"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Head */}
            <circle cx="100" cy="100" r="60" fill="#fcd9d9" stroke="#e8a0a0" strokeWidth="2" />

            {/* Hair */}
            <path
              d="M40,100 C40,40 160,40 160,100 C160,160 100,180 100,180 C100,180 40,160 40,100"
              fill="#ff6b9d"
              stroke="#ff4a80"
              strokeWidth="1"
            />

            {/* Eyes */}
            <circle cx="80" cy="90" r="12" fill="#fff" />
            <circle cx="120" cy="90" r="12" fill="#fff" />
            <circle cx="76" cy="88" r="5" fill="#333" />
            <circle cx="116" cy="88" r="5" fill="#333" />

            {/* Pupils - change with expression */}
            {currentExpression === 'thinking' && (
              <circle cx="76" cy="88" r="3" fill="#000" />
            )}
            {currentExpression === 'happy' && (
              <circle cx="72" cy="84" r="3" fill="#000" />
            )}
            {currentExpression === 'excited' && (
              <circle cx="70" cy="82" r="3" fill="#000" />
            )}

            {/* Mouth */}
            {currentExpression === 'happy' && (
              <path d="M75,125 Q100,145 125,125" fill="none" stroke="#e8a0a0" strokeWidth="4" />
            )}
            {currentExpression === 'thinking' && (
              <path d="M85,125 Q100,130 115,125" fill="none" stroke="#e8a0a0" strokeWidth="3" />
            )}
            {currentExpression === 'excited' && (
              <path d="M70,120 Q100,135 130,120" fill="none" stroke="#e8a0a0" strokeWidth="4" />
            )}
            {currentExpression === 'sleepy' && (
              <path d="M75,125 Q100,135 125,125" fill="none" stroke="#e8a0a0" strokeWidth="3" />
            )}

            {/* Ears */}
            <polygon points="30,100 20,70 40,70" fill="#ff6b9d" />
            <polygon points="170,100 180,70 160,70" fill="#ff6b9d" />

            {/* Blush */}
            <circle cx="65" cy="115" r="8" fill="rgba(255, 109, 157, 0.4)" />
            <circle cx="135" cy="115" r="8" fill="rgba(255, 109, 157, 0.4)" />
          </svg>
        </div>

        {!compact && (
          <div className="character-info">
            <h3 className="character-name">Vex</h3>

            <div className="status-display">
              <div className="status-item">
                <span className="status-label">Status: </span>
                <span className="status-value">
                  {healthyKeys}/{totalKeys} Keys Healthy
                </span>
              </div>

              <div className="status-item">
                <span className="status-label">Provider: </span>
                <span className="status-value">
                  {keys[0]?.provider?.toUpperCase() || 'None'}
                </span>
              </div>

              {isProcessing && (
                <div className="processing-bubble">
                  <span>Switching keys...</span>
                  <div className="pulse-dot"></div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AnimeCharacter;