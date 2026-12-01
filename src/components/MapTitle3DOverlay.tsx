import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface MapTitle3DOverlayProps {
  title: string;
  subtitle: string;
  accent: 'cyan' | 'emerald';
  triggerKey: string;
}

export const MapTitle3DOverlay: React.FC<MapTitle3DOverlayProps> = ({
  title,
  subtitle,
  accent,
  triggerKey,
}) => {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    setVisible(true);
    // Total ~5.2s cinematic fade-in, hold, and fade-out
    const timer = window.setTimeout(() => {
      setVisible(false);
    }, 5200);
    return () => window.clearTimeout(timer);
  }, [triggerKey]);

  const isCyan = accent === 'cyan';

  // Multi-layer 3D extruded bevel shadow + deep drop shadow + atmospheric neon bloom
  const extrusion3D = isCyan
    ? [
        '0 1px 0 #bae6fd',
        '0 2px 0 #7dd3fc',
        '0 3px 0 #38bdf8',
        '0 4px 0 #0ea5e9',
        '0 5px 0 #0284c7',
        '0 6px 0 #0369a1',
        '0 7px 0 #075985',
        '0 8px 0 #0c4a6e',
        '0 9px 0 #082f49',
        '0 18px 32px rgba(0, 0, 0, 0.85)',
        '0 0 45px rgba(56, 189, 248, 0.55)',
      ].join(', ')
    : [
        '0 1px 0 #a7f3d0',
        '0 2px 0 #6ee7b7',
        '0 3px 0 #34d399',
        '0 4px 0 #10b981',
        '0 5px 0 #059669',
        '0 6px 0 #047857',
        '0 7px 0 #065f46',
        '0 8px 0 #064e3b',
        '0 9px 0 #022c22',
        '0 18px 32px rgba(0, 0, 0, 0.85)',
        '0 0 45px rgba(16, 185, 129, 0.55)',
      ].join(', ');

  return (
    <AnimatePresence>
      {visible && (
        <div
          key={triggerKey}
          className="fixed inset-0 z-[45] flex items-center justify-center pointer-events-none select-none overflow-hidden px-6"
          style={{ perspective: '1200px' }}
        >
          <motion.div
            initial={{
              opacity: 0,
              scale: 0.84,
              rotateX: 22,
              y: 26,
              filter: 'blur(14px)',
            }}
            animate={{
              opacity: [0, 1, 1, 0],
              scale: [0.84, 1, 1.045, 1.12],
              rotateX: [22, 10, 8, 14],
              y: [26, 0, -6, -20],
              filter: ['blur(14px)', 'blur(0px)', 'blur(0px)', 'blur(16px)'],
            }}
            transition={{
              duration: 5.1,
              times: [0, 0.26, 0.72, 1],
              ease: 'easeInOut',
            }}
            style={{ transformStyle: 'preserve-3d' }}
            className="relative flex flex-col items-center text-center"
          >
            {/* Soft Atmospheric Glow Halo behind 3D text */}
            <div
              className={`absolute -inset-x-20 -inset-y-10 rounded-full blur-3xl opacity-45 ${
                isCyan
                  ? 'bg-gradient-to-r from-cyan-500/40 via-blue-600/35 to-indigo-500/40'
                  : 'bg-gradient-to-r from-emerald-500/40 via-teal-500/35 to-cyan-500/40'
              }`}
            />

            {/* Giant 3D Extruded Title */}
            <h1
              style={{
                textShadow: extrusion3D,
                transform: 'translateZ(40px)',
              }}
              className="relative font-black uppercase tracking-[0.14em] text-5xl sm:text-7xl md:text-8xl lg:text-9xl text-white leading-none"
            >
              {title}
            </h1>

            {/* Glowing 3D Accent Line */}
            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{
                scaleX: [0, 1, 1, 0.4],
                opacity: [0, 1, 1, 0],
              }}
              transition={{
                duration: 5.1,
                times: [0, 0.28, 0.72, 1],
                ease: 'easeInOut',
              }}
              className={`mt-5 h-1 w-56 sm:w-80 rounded-full ${
                isCyan
                  ? 'bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_20px_#38bdf8]'
                  : 'bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_20px_#10b981]'
              }`}
            />

            {/* Subtle Cinematic Subtitle */}
            <span
              style={{
                textShadow: '0 4px 18px rgba(0, 0, 0, 0.95)',
              }}
              className={`mt-3 text-xs sm:text-sm md:text-base font-bold uppercase tracking-[0.42em] ${
                isCyan ? 'text-cyan-200' : 'text-emerald-200'
              }`}
            >
              {subtitle}
            </span>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
