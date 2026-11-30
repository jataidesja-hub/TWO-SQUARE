import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { FastForward, Volume2, VolumeX, Sparkles } from 'lucide-react';

interface IntroVideoSplashProps {
  onFinish: () => void;
}

export const IntroVideoSplash: React.FC<IntroVideoSplashProps> = ({ onFinish }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isMuted, setIsMuted] = useState(true);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;

    const playPromise = vid.play();
    if (playPromise !== undefined) {
      playPromise.catch(() => {
        // Fallback if browser blocks autoplay
        vid.muted = true;
        setIsMuted(true);
        vid.play().catch(() => {
          onFinish();
        });
      });
    }
  }, [onFinish]);

  const handleTimeUpdate = () => {
    const vid = videoRef.current;
    if (!vid || !vid.duration) return;
    setProgress(Math.min(100, (vid.currentTime / vid.duration) * 100));
  };

  const toggleMute = () => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = !vid.muted;
    setIsMuted(vid.muted);
  };

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.04, filter: 'blur(12px)' }}
      transition={{ duration: 0.75, ease: 'easeInOut' }}
      className="fixed inset-0 z-[100] w-screen h-screen bg-[#030712] flex items-center justify-center overflow-hidden select-none"
    >
      {/* Full-Screen Intro Video */}
      <video
        ref={videoRef}
        src="./intro.mp4"
        autoPlay
        muted
        playsInline
        onTimeUpdate={handleTimeUpdate}
        onEnded={onFinish}
        onError={onFinish}
        className="w-full h-full object-cover"
      />

      {/* Subtle Cinematic Vignette Overlay */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#030712]/80 via-transparent to-[#030712]/40" />

      {/* Top-Left Brand Badge */}
      <motion.div
        initial={{ opacity: 0, y: -15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.5 }}
        className="absolute top-6 left-6 flex items-center gap-3 px-4 py-2 rounded-full bg-slate-950/60 backdrop-blur-xl border border-white/10 shadow-2xl"
      >
        <div className="flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-tr from-cyan-500 via-blue-500 to-indigo-600 shadow-lg shadow-cyan-500/30">
          <Sparkles className="w-4 h-4 text-white" />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-black tracking-widest bg-gradient-to-r from-white via-cyan-200 to-blue-300 bg-clip-text text-transparent">
            TWO SQUARE
          </span>
          <span className="text-[10px] font-mono uppercase tracking-widest px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
            Inicializando Sistema
          </span>
        </div>
      </motion.div>

      {/* Bottom Controls: Sound Toggle, Progress Bar & Skip Button */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4, duration: 0.5 }}
        className="absolute bottom-7 left-1/2 -translate-x-1/2 w-[92%] max-w-xl flex items-center gap-3 px-4 py-2.5 rounded-full bg-slate-950/65 backdrop-blur-2xl border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.85)]"
      >
        <button
          type="button"
          onClick={toggleMute}
          className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
          title={isMuted ? 'Ativar áudio' : 'Silenciar'}
        >
          {isMuted ? <VolumeX className="w-4 h-4 text-slate-300" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
        </button>

        {/* Progress Bar */}
        <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
          <div
            style={{ width: `${progress}%` }}
            className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-sky-400 to-blue-500 transition-all duration-150"
          />
        </div>

        <button
          type="button"
          onClick={onFinish}
          className="flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold bg-gradient-to-r from-cyan-400 to-blue-500 hover:from-cyan-300 hover:to-blue-400 text-slate-950 shadow-lg shadow-cyan-500/25 transition cursor-pointer"
        >
          <span>Entrar no Dashboard</span>
          <FastForward className="w-3.5 h-3.5" />
        </button>
      </motion.div>
    </motion.div>
  );
};
