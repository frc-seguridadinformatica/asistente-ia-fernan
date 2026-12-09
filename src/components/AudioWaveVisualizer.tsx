import React from 'react';
import { motion } from 'motion/react';
import type { AccentColor } from '../types/chat';
import { ACCENT_STYLES } from '../utils/theme';

interface AudioWaveVisualizerProps {
  active: boolean;
  accent: AccentColor;
  bars?: number;
}

const BAR_HEIGHTS = [0.35, 0.75, 1.0, 0.55, 0.9, 0.45, 0.8, 0.6, 0.95, 0.5];

export const AudioWaveVisualizer: React.FC<AudioWaveVisualizerProps> = ({
  active,
  accent,
  bars = 10,
}) => {
  const accentStyle = ACCENT_STYLES[accent];
  const barList = BAR_HEIGHTS.slice(0, bars);

  if (!active) return null;

  return (
    <div
      className="flex h-5 items-center gap-[3px]"
      aria-hidden="true"
    >
      {barList.map((peak, idx) => (
        <motion.span
          key={idx}
          className={`w-[3px] h-full origin-center rounded-full ${accentStyle.waveGradient}`}
          initial={{ scaleY: 0.25 }}
          animate={{
            scaleY: [0.25, peak, 0.35, Math.min(1, peak + 0.15), 0.25],
          }}
          transition={{
            duration: 0.9 + (idx % 3) * 0.18,
            repeat: Infinity,
            ease: 'easeInOut',
            delay: idx * 0.06,
          }}
        />
      ))}
    </div>
  );
};
