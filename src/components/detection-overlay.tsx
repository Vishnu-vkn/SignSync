'use client';

import { AnimatePresence, motion } from 'framer-motion';
import Image from 'next/image';
import type { ConversionMode, SignLanguage } from '@/lib/constants';

type DetectionOverlayProps = {
  detection: string | null;
  mode: ConversionMode | null;
  language: SignLanguage;
};

export function DetectionOverlay({ detection, mode, language }: DetectionOverlayProps) {
  return (
    <AnimatePresence>
      {detection && mode && (
        <>
          {mode === 'text' && (
             <motion.div
                key="text-overlay"
                initial={{ opacity: 0, y: 20, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -20, scale: 0.9 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
                className="absolute bottom-4 left-4 z-20"
             >
                <div className="bg-primary/80 text-primary-foreground font-bold text-5xl px-4 py-2 rounded-lg shadow-lg backdrop-blur-sm">
                    {detection}
                </div>
             </motion.div>
          )}
          {mode === 'signs' && (
             <motion.div
                key="image-overlay"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ duration: 0.3 }}
                className="absolute bottom-4 right-4 z-20"
             >
                <Image
                    src={`/images/${language}/${detection.toUpperCase()}.png`}
                    alt={`${language} sign for ${detection}`}
                    width={100}
                    height={100}
                    className="rounded-lg border-2 border-primary bg-white/80 backdrop-blur-sm shadow-lg"
                    unoptimized // Prevents Next.js image optimization issues with dynamic sources
                />
             </motion.div>
          )}
        </>
      )}
    </AnimatePresence>
  );
}
