import React from 'react';
import { Sparkles, CheckCircle2 } from 'lucide-react';

export const NotesHero: React.FC = () => {
  return (
    <div className="relative w-full flex flex-col lg:flex-row items-center justify-between gap-8 mb-8 pt-2">
      {/* Left side: Eyebrow, Title & Description */}
      <div className="flex-1 text-center lg:text-left z-10">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#12102B] border border-[#2D1B54] shadow-[0_0_15px_rgba(168,85,247,0.2)] mb-4">
          <Sparkles size={12} className="text-[#C084FC] animate-pulse" />
          <span className="text-[10px] md:text-[11px] font-mono font-bold tracking-widest text-[#C084FC] uppercase">
            CONVERT YOUR NOTES INTO QUESTIONS
          </span>
        </div>

        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white mb-4">
          <span className="text-[#A855F7] drop-shadow-[0_0_25px_rgba(168,85,247,0.45)]">
            Notes to MCQ{' '}
          </span>
          <span className="text-white">
            Generator
          </span>
        </h1>

        <p className="text-sm md:text-base text-[#94A3B8] max-w-xl mx-auto lg:mx-0 leading-relaxed font-normal">
          Upload your study notes, chapters, or handwritten notes and generate exam-style MCQs with explanations.
        </p>
      </div>

      {/* Right side: Modern Vector Illustration matching reference design */}
      <div className="relative w-full max-w-md lg:max-w-[420px] h-[190px] sm:h-[210px] flex items-center justify-center shrink-0">
        {/* Ambient subtle glow background */}
        <div className="absolute inset-0 bg-gradient-to-r from-purple-500/15 via-indigo-500/10 to-transparent blur-3xl pointer-events-none" />

        {/* Spiral Notebook Sheet on the left */}
        <div className="relative z-10 w-[130px] sm:w-[140px] h-[165px] sm:h-[175px]">
          {/* Back sheet shadow */}
          <div className="absolute inset-0 translate-x-1.5 -translate-y-1 rotate-2 bg-[#1C163D] rounded-xl border border-[#30215E] shadow-lg" />
          
          {/* Main notebook page */}
          <div className="relative w-full h-full bg-[#F8FAFC] rounded-xl border border-white shadow-2xl p-3 pl-5 flex flex-col justify-between overflow-hidden">
            {/* Spiral binding rings along left edge */}
            <div className="absolute left-1 top-3 bottom-3 flex flex-col justify-between pointer-events-none">
              {[...Array(7)].map((_, i) => (
                <div key={i} className="flex items-center -ml-2">
                  <div className="w-2.5 h-1.5 rounded-full bg-slate-400 border border-slate-500 shadow-xs" />
                  <div className="w-1.5 h-1.5 rounded-full bg-slate-800 -ml-0.5" />
                </div>
              ))}
            </div>

            <div>
              {/* Header "Your Notes" matching reference image */}
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-purple-100">
                <span className="text-[10px] font-bold text-purple-700 tracking-tight">
                  Your Notes
                </span>
                <div className="w-3.5 h-3.5 rounded bg-purple-100 flex items-center justify-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-purple-600" />
                </div>
              </div>

              {/* Notebook ruled lines */}
              <div className="space-y-2 pt-1">
                <div className="w-full h-1 bg-purple-200/80 rounded-full" />
                <div className="w-full h-1 bg-slate-300 rounded-full" />
                <div className="w-4/5 h-1 bg-slate-300 rounded-full" />
                <div className="w-full h-1 bg-purple-200/80 rounded-full" />
                <div className="w-3/4 h-1 bg-slate-300 rounded-full" />
                <div className="w-5/6 h-1 bg-slate-300 rounded-full" />
              </div>
            </div>

            {/* Bottom tag */}
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
              <div className="w-8 h-1 bg-purple-400/50 rounded-full" />
              <span className="text-[7px] font-mono text-purple-500 font-bold">CH. 04</span>
            </div>
          </div>
        </div>

        {/* Curved glowing violet arrow transitioning from notebook to digital mock test */}
        <div className="relative z-20 -mx-3 mb-2 flex items-center justify-center">
          <svg
            className="w-14 sm:w-16 h-12 text-[#A855F7] drop-shadow-[0_0_12px_rgba(168,85,247,0.8)]"
            viewBox="0 0 64 48"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M 6 36 C 18 10, 42 12, 50 20"
              stroke="url(#arrowGradNotes)"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M 44 14 L 56 22 L 48 30"
              fill="url(#arrowGradNotes)"
            />
            <defs>
              <linearGradient id="arrowGradNotes" x1="0" y1="0" x2="64" y2="48" gradientUnits="userSpaceOnUse">
                <stop stopColor="#E9D5FF" />
                <stop offset="1" stopColor="#A855F7" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        {/* Digital mock test tablet on the right */}
        <div className="relative z-10 w-[145px] sm:w-[155px] h-[175px] sm:h-[185px] bg-[#0A0D1F] rounded-2xl border border-[#2A1D4E] shadow-[0_0_25px_rgba(10,13,31,0.95)] p-3 flex flex-col justify-between">
          <div>
            {/* Tablet top status bar */}
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-purple-950/60">
              <div className="w-11 h-1.5 bg-slate-700 rounded-full" />
              <div className="flex gap-1">
                <div className="w-1.5 h-1.5 rounded-full bg-purple-400" />
                <div className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
              </div>
            </div>

            {/* Question prompt lines */}
            <div className="space-y-1 mb-2.5">
              <div className="w-full h-1.5 bg-purple-300/40 rounded-full" />
              <div className="w-4/5 h-1.5 bg-slate-600 rounded-full" />
            </div>

            {/* Generated MCQ options */}
            <div className="space-y-1.5">
              {/* Option A */}
              <div className="px-2 py-1 rounded-lg bg-purple-500/15 border border-purple-500/60 flex items-center justify-between shadow-[0_0_10px_rgba(168,85,247,0.2)]">
                <div className="flex items-center gap-1.5">
                  <span className="text-[9px] font-bold text-purple-300">A</span>
                  <div className="w-12 h-1 bg-purple-300/60 rounded-full" />
                </div>
                <div className="w-3 h-3 rounded-full bg-purple-500 flex items-center justify-center">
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
                <div className="w-10 h-1 bg-slate-700 rounded-full" />
              </div>
            </div>
          </div>

          {/* Bottom quiz progress indicator */}
          <div className="pt-1.5 border-t border-purple-950/60 flex items-center justify-between">
            <span className="text-[8px] font-mono text-purple-400">10 MCQs</span>
            <div className="w-8 h-1 bg-purple-900 rounded-full overflow-hidden">
              <div className="w-2/3 h-full bg-[#A855F7]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
