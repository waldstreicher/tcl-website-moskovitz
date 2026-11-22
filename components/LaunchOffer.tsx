// ARCHIVED 2026-11-22 — Limited Market Launch offer ($800 for one treatment area, reg. $2,999, through Dec 31, 2026).
// Not rendered anywhere. See the commented-out block in HeroSection.tsx to bring it back.
'use client';

import { motion } from 'framer-motion';

// Introductory "Limited Market Launch" offer shown beside the hero headline.
// To retire the offer, remove <LaunchOffer /> from HeroSection.tsx.
const REGULAR = '$2,999';
const LAUNCH = '$800';
const DEADLINE = 'December 31, 2026';
const ENDS_SHORT = 'Ends Dec 31, 2026';
const SCOPE = 'for one treatment area';

export default function LaunchOffer() {
  return (
    <motion.aside
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay: 1.0, ease: 'easeOut' }}
      aria-label="Limited market launch offer"
      className="w-full max-w-md lg:w-[28rem] border-l-2 border-tcl-gold pl-6 lg:pl-8 text-white"
    >
      <div className="mb-6">
        <span className="inline-block bg-tcl-gold text-white text-sm font-semibold tracking-[0.2em] uppercase px-4 py-2 rounded-sm shadow-[0_8px_24px_rgba(0,0,0,0.35)]">
          Limited Market Launch
        </span>
        <p className="text-white/75 text-xs tracking-[0.2em] uppercase mt-2">{ENDS_SHORT}</p>
      </div>
      <div className="flex items-baseline gap-4 mb-1">
        <span className="font-serif text-7xl lg:text-8xl leading-none text-white font-semibold drop-shadow-[0_4px_24px_rgba(0,0,0,0.6)]">{LAUNCH}</span>
        <span className="text-white/60 text-2xl line-through decoration-2">{REGULAR}</span>
      </div>
      <p className="text-white/90 text-lg font-sans mb-4">{SCOPE}</p>
      <p className="text-white/75 text-sm font-sans leading-relaxed mb-7 max-w-xs">
        Introductory price for procedures performed before <span className="text-white font-medium">{DEADLINE}</span>.
      </p>
      <a
        href="#consult"
        className="inline-block px-8 py-4 bg-tcl-gold text-white text-sm font-medium tracking-widest uppercase rounded-sm hover:bg-tcl-gold-dark transition-colors"
      >
        Claim the Launch Price
      </a>
    </motion.aside>
  );
}
