import React from 'react';
import { Sparkles, CheckCircle2 } from 'lucide-react';

export const ScannerHero: React.FC = () => {
  return (
    <div className="relative w-full flex flex-col lg:flex-row items-center justify-between gap-8 mb-8 pt-2">
      {/* Left side: Eyebrow, Title & Description */}
      <div className="flex-1 text-center lg:text-left z-10">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#0B1528] border border-[#1E2E4A] shadow-[0_0_12px_rgba(0,212,255,0.15)] mb-4">
          <span className="w-1.5 h-1.5 rounded-full bg-[#00D4FF] animate-pulse" />
          <span className="text-[10px] md:text-[11px] font-mono font-bold tracking-widest text-[#00D4FF] uppercase">
            TURN YOUR PAPERS INTO PRACTICE TESTS
          </span>
        </div>

        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white mb-4">
          Paper{' '}
          <span className="text-[#00D4FF] drop-shadow-[0_0_25px_rgba(0,212,255,0.45)]">
            Scanner
          </span>
        </h1>

        <p className="text-sm md:text-base text-[#94A3B8] max-w-xl mx-auto lg:mx-0 leading-relaxed font-normal">
          Upload previous year papers or test series and convert them into interactive mock tests with AI.
        </p>
      </div>

      {/* Right side: Modern Vector Illustration matching reference design */}
      <div className="relative w-full max-w-md lg:max-w-[420px] h-[190px] sm:h-[210px] flex items-center justify-center shrink-0">
        {/* Ambient subtle glow background */}
        <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/10 via-purple-500/10 to-transparent blur-3xl pointer-events-none" />

        {/* Paper stack on the left */}
        <div className="relative z-10 w-[125px] sm:w-[135px] h-[160px] sm:h-[170px]">
          {/* Back sheet 2 */}
          <div className="absolute inset-0 translate-x-2 -translate-y-1.5 rotate-3 bg-[#1A2A47]/80 rounded-xl border border-[#2D456E]/60 shadow-lg" />
          {/* Back sheet 1 */}
          <div className="absolute inset-0 translate-x-1 -translate-y-0.5 rotate-1.5 bg-[#CBD5E1]/90 rounded-xl border border-slate-300 shadow-md" />
          
          {/* Front sheet */}
          <div className="relative w-full h-full bg-[#F1F5F9] rounded-xl border border-white shadow-xl p-3 flex flex-col justify-between">
            <div>
              {/* Header block with thumbnail */}
              <div className="flex gap-2 items-center mb-2.5">
                <div className="w-5 h-5 rounded bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center">
                  <div className="w-2.5 h-2.5 bg-cyan-600 rounded-sm" />
                </div>
                <div className="space-y-1 flex-1">
                  <div className="w-3/4 h-1.5 bg-slate-400 rounded-full" />
                  <div className="w-1/2 h-1 bg-slate-300 rounded-full" />
                </div>
              </div>
              {/* Printed lines */}
              <div className="space-y-1.5 pt-1">
                <div className="w-full h-1 bg-slate-300 rounded-full" />
                <div className="w-full h-1 bg-slate-300 rounded-full" />
                <div className="w-4/5 h-1 bg-slate-300 rounded-full" />
                <div className="w-full h-1 bg-slate-300 rounded-full" />
                <div className="w-2/3 h-1 bg-slate-300 rounded-full" />
              </div>
            </div>
            
            {/* Bottom stamp */}
            <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between">
              <div className="w-8 h-1 bg-cyan-600/40 rounded-full" />
              <div className="w-3 h-3 rounded-full bg-cyan-100 flex items-center justify-center">
                <div className="w-1.5 h-1.5 rounded-full bg-cyan-500" />
              </div>
            </div>
          </div>
        </div>

        {/* Curved glowing violet arrow transitioning from papers to digital mock test */}
        <div className="relative z-20 -mx-2 mb-2 flex items-center justify-center">
          <svg
            className="w-14 sm:w-16 h-12 text-[#A855F7] drop-shadow-[0_0_12px_rgba(168,85,247,0.7)]"
            viewBox="0 0 64 48"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M 6 36 C 18 10, 42 12, 50 20"
              stroke="url(#arrowGrad)"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M 44 14 L 56 22 L 48 30"
              fill="url(#arrowGrad)"
            />
            <defs>
              <linearGradient id="arrowGrad" x1="0" y1="0" x2="64" y2="48" gradientUnits="userSpaceOnUse">
                <stop stopColor="#C084FC" />
                <stop offset="1" stopColor="#A855F7" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        {/* Interactive digital quiz card/tablet on the right */}
        <div className="relative z-10 w-[145px] sm:w-[155px] h-[175px] sm:h-[185px] bg-[#070E20] rounded-2xl border border-[#1E2D48] shadow-[0_0_25px_rgba(3,8,22,0.9)] p-3 flex flex-col justify-between">
          <div>
            {/* Screen top status bar */}
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800/80">
              <div className="w-10 h-1.5 bg-slate-700 rounded-full" />
              <div className="flex gap-1">
                <div className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                <div className="w-1.5 h-1.5 rounded-full bg-purple-400" />
              </div>
            </div>

            {/* Question prompt mock lines */}
            <div className="space-y-1 mb-2.5">
              <div className="w-full h-1.5 bg-slate-500 rounded-full" />
              <div className="w-4/5 h-1.5 bg-slate-600 rounded-full" />
            </div>

            {/* Options list */}
            <div className="space-y-1.5">
              {/* Option A (Selected Correct Answer with cyan glow and green checkmark) */}
              <div className="px-2 py-1 rounded-lg bg-[#00D4FF]/10 border border-[#00D4FF]/80 flex items-center justify-between shadow-[0_0_10px_rgba(0,212,255,0.25)]">
                <div className="flex items-center gap-1.5">
                  <span className="text-[9px] font-bold text-[#00D4FF]">A</span>
                  <div className="w-10 h-1 bg-[#00D4FF]/70 rounded-full" />
                </div>
                <div className="w-3 h-3 rounded-full bg-emerald-500 flex items-center justify-center">
                  <CheckCircle2 size={10} className="text-white" />
                </div>
              </div>

              {/* Option B */}
              <div className="px-2 py-1 rounded-lg bg-slate-900/60 border border-slate-800 flex items-center gap-1.5">
                <span className="text-[9px] font-bold text-slate-500">B</span>
                <div className="w-14 h-1 bg-slate-700 rounded-full" />
              </div>

              {/* Option C */}
              <div className="px-2 py-1 rounded-lg bg-slate-900/60 border border-slate-800 flex items-center gap-1.5">
                <span className="text-[9px] font-bold text-slate-500">C</span>
                <div className="w-11 h-1 bg-slate-700 rounded-full" />
              </div>
            </div>
          </div>

          {/* Bottom subtle progress dot indicator */}
          <div className="pt-1.5 border-t border-slate-800/80 flex items-center justify-between">
            <span className="text-[8px] font-mono text-cyan-400">Q. 01/300+</span>
            <div className="w-7 h-1 bg-cyan-500/40 rounded-full overflow-hidden">
              <div className="w-3/4 h-full bg-[#00D4FF]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
