import React, { useState, useEffect } from 'react';
import {
  FileUp,
  BrainCircuit,
  Library,
  Sparkles,
  Play,
  ArrowRight,
  CheckCircle2,
  Clock,
  Award,
  Layers,
  BarChart2,
  ShieldCheck,
  Zap,
  Target,
  BookOpen,
  FileText,
  User,
  ChevronRight,
  ExternalLink,
  RotateCcw
} from 'lucide-react';
import { motion } from 'motion/react';
import { User as FirebaseUser } from 'firebase/auth';
import { SavedTest, getSavedTests } from '../firebase';
import { ExtractedQuestion } from '../types';
import { SAMPLE_TESTS, SampleTestConfig } from '../lib/sampleTests';

export interface HomePageProps {
  user: FirebaseUser | null;
  onNavigateScanner: () => void;
  onNavigateNotes: () => void;
  onNavigateLibrary: () => void;
  onNavigateProfile: () => void;
  onStartSampleTest: (sample: SampleTestConfig) => void;
  onLoadSavedTest: (test: SavedTest) => void;
  activeTestSession?: {
    title: string;
    questionCount: number;
    completedCount: number;
    isSubmitted: boolean;
  } | null;
  onResumeActiveTest?: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  user,
  onNavigateScanner,
  onNavigateNotes,
  onNavigateLibrary,
  onNavigateProfile,
  onStartSampleTest,
  onLoadSavedTest,
  activeTestSession,
  onResumeActiveTest,
}) => {
  const [recentTests, setRecentTests] = useState<SavedTest[]>([]);
  const [loadingRecent, setLoadingRecent] = useState<boolean>(false);
  const [activeExamTab, setActiveExamTab] = useState<'ssc' | 'jee' | 'banking' | 'upsc'>('ssc');

  useEffect(() => {
    if (user) {
      setLoadingRecent(true);
      getSavedTests(user.uid)
        .then((tests) => {
          // Sort by createdAt descending and take top 3
          const sorted = [...tests].sort((a, b) => {
            const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAt || 0);
            const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAt || 0);
            return timeB - timeA;
          });
          setRecentTests(sorted.slice(0, 3));
        })
        .catch((err) => {
          console.warn('Failed to load recent tests for home', err);
        })
        .finally(() => {
          setLoadingRecent(false);
        });
    } else {
      setRecentTests([]);
    }
  }, [user]);

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-12 pb-16">
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-[#09142E] via-[#071026] to-[#040816] border border-[#162645] p-6 sm:p-10 lg:p-12 shadow-2xl">
        {/* Ambient background glows */}
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-10 w-80 h-80 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-4xl mx-auto text-center space-y-6">
          {/* Eyebrow Badge */}
          <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-[#0A1630] border border-[#1E365E] shadow-[0_0_15px_rgba(0,212,255,0.15)]">
            <span className="w-2 h-2 rounded-full bg-[#00D4FF] animate-pulse" />
            <span className="text-[11px] font-mono font-bold tracking-widest text-[#00D4FF] uppercase">
              AI-POWERED COMPUTER BASED TEST (CBT) PLATFORM
            </span>
          </div>

          {/* Main Title */}
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-tight">
            Transform Your Study Materials Into{' '}
            <span className="text-[#00D4FF] drop-shadow-[0_0_30px_rgba(0,212,255,0.5)]">
              Interactive Mock Tests
            </span>
          </h1>

          {/* Subtitle */}
          <p className="text-sm sm:text-base lg:text-lg text-[#94A3B8] max-w-2xl mx-auto leading-relaxed">
            Upload physical exam papers, handwritten revision notes, or past year PDFs. Our multimodal AI engine extracts questions, verifies answer keys, and delivers full-featured CBT practice tests with real-time analytics.
          </p>

          {/* Active Test Session Banner (if exists) */}
          {activeTestSession && onResumeActiveTest && (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="p-4 rounded-2xl bg-[#091F38] border border-cyan-400/50 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-[0_0_25px_rgba(0,212,255,0.2)] text-left"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-cyan-500/20 text-[#00D4FF] flex items-center justify-center shrink-0 border border-cyan-400/60 shadow-[0_0_10px_rgba(0,212,255,0.3)]">
                  <Play size={18} fill="currentColor" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-cyan-300 bg-cyan-950/80 px-2 py-0.5 rounded border border-cyan-700/50">
                      Active Test In Progress
                    </span>
                    <span className="text-xs text-slate-300">
                      {activeTestSession.completedCount}/{activeTestSession.questionCount} Questions Attempted
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-white truncate max-w-md mt-0.5">
                    {activeTestSession.title || 'Untitled Test Session'}
                  </h4>
                </div>
              </div>

              <button
                onClick={onResumeActiveTest}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#00D4FF] hover:bg-cyan-300 text-slate-950 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(0,212,255,0.4)] transition-all shrink-0"
              >
                <span>Resume CBT Exam</span>
                <ArrowRight size={14} />
              </button>
            </motion.div>
          )}

          {/* Main Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
            <button
              onClick={onNavigateScanner}
              className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-gradient-to-r from-[#2563EB] to-[#00D4FF] hover:from-[#1D4ED8] hover:to-[#06B6D4] text-white font-bold text-sm tracking-wider uppercase flex items-center justify-center gap-2.5 shadow-[0_0_25px_rgba(0,212,255,0.4)] transition-all transform hover:scale-[1.02] active:scale-[0.98]"
            >
              <FileUp size={18} />
              <span>Scan Question Paper</span>
            </button>

            <button
              onClick={onNavigateNotes}
              className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-gradient-to-r from-[#7E22CE] to-[#A855F7] hover:from-[#6B21A8] hover:to-[#9333EA] text-white font-bold text-sm tracking-wider uppercase flex items-center justify-center gap-2.5 shadow-[0_0_25px_rgba(168,85,247,0.35)] transition-all transform hover:scale-[1.02] active:scale-[0.98]"
            >
              <BrainCircuit size={18} />
              <span>Notes to MCQ Generator</span>
            </button>

            <button
              onClick={onNavigateLibrary}
              className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-[#0B152A] hover:bg-[#11203E] border border-[#1E3256] text-slate-200 hover:text-white font-bold text-sm tracking-wider uppercase flex items-center justify-center gap-2 transition-all"
            >
              <Library size={18} />
              <span>My Test Library</span>
            </button>
          </div>

          {/* Key Metrics Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-6 border-t border-[#16233B]/80 text-center">
            <div className="p-3 rounded-xl bg-[#071128]/70 border border-[#16233B]">
              <div className="text-xl sm:text-2xl font-black text-[#00D4FF] font-mono">300+ Qs</div>
              <div className="text-[11px] text-[#94A3B8] font-medium mt-0.5">High-Capacity PDF Scans</div>
            </div>
            <div className="p-3 rounded-xl bg-[#071128]/70 border border-[#16233B]">
              <div className="text-xl sm:text-2xl font-black text-[#C084FC] font-mono">100%</div>
              <div className="text-[11px] text-[#94A3B8] font-medium mt-0.5">Auto Keys & Explanations</div>
            </div>
            <div className="p-3 rounded-xl bg-[#071128]/70 border border-[#16233B]">
              <div className="text-xl sm:text-2xl font-black text-emerald-400 font-mono">NTA / TCS</div>
              <div className="text-[11px] text-[#94A3B8] font-medium mt-0.5">Real CBT Exam Simulation</div>
            </div>
            <div className="p-3 rounded-xl bg-[#071128]/70 border border-[#16233B]">
              <div className="text-xl sm:text-2xl font-black text-amber-400 font-mono">Instant</div>
              <div className="text-[11px] text-[#94A3B8] font-medium mt-0.5">Diagnostic Error Analytics</div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. DUAL CORE CAPABILITIES (LAUNCHPADS) */}
      <section className="space-y-6">
        <div className="text-center space-y-2">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Two Powerful Ways to Create Practice Tests
          </h2>
          <p className="text-sm text-[#94A3B8] max-w-xl mx-auto">
            Choose whether to extract existing question sets or synthesize brand new questions from raw study notes.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Card A: Paper Scanner */}
          <div className="relative rounded-3xl bg-gradient-to-b from-[#071229] to-[#040A18] border border-[#182846] p-6 sm:p-8 flex flex-col justify-between shadow-xl group hover:border-cyan-500/60 transition-all">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full bg-cyan-950/70 border border-cyan-500/40 text-[10px] font-mono font-bold uppercase tracking-wider text-[#00D4FF]">
                  OCR & PYQ Digitizer
                </span>
                <span className="text-xs text-slate-500 font-mono">PDF, PNG, JPG</span>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-400/50 text-[#00D4FF] flex items-center justify-center shrink-0 shadow-[0_0_15px_rgba(0,212,255,0.3)]">
                  <FileUp size={24} />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white group-hover:text-cyan-300 transition-colors">
                    Paper Scanner
                  </h3>
                  <p className="text-xs sm:text-sm text-[#94A3B8] mt-1 leading-relaxed">
                    Drop your physical exam papers, coaching mock series, or question paper PDFs. The AI scans layouts, handles multi-column layouts, isolates diagrams, and structures question banks with zero manual data entry.
                  </p>
                </div>
              </div>

              {/* Feature Checklist */}
              <div className="space-y-2.5 pt-2">
                <div className="flex items-center gap-2.5 text-xs text-slate-300">
                  <CheckCircle2 size={15} className="text-[#00D4FF] shrink-0" />
                  <span>Extracts up to 300+ questions per document in continuous batches</span>
                </div>
                <div className="flex items-center gap-2.5 text-xs text-slate-300">
                  <CheckCircle2 size={15} className="text-[#00D4FF] shrink-0" />
                  <span>Auto-detects subject sections (Math, Physics, Reasoning, English)</span>
                </div>
                <div className="flex items-center gap-2.5 text-xs text-slate-300">
                  <CheckCircle2 size={15} className="text-[#00D4FF] shrink-0" />
                  <span>Google Search Grounding for verified official answer keys</span>
                </div>
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-[#16233B] flex items-center justify-between">
              <span className="text-xs font-mono text-[#00D4FF]">Turn Papers into Practice</span>
              <button
                onClick={onNavigateScanner}
                className="px-5 py-2.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/60 text-[#00D4FF] font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-[0_0_15px_rgba(0,212,255,0.2)] transition-all group-hover:scale-105"
              >
                <span>Launch Scanner</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>

          {/* Card B: Notes to MCQ Generator */}
          <div className="relative rounded-3xl bg-gradient-to-b from-[#100D28] to-[#080616] border border-[#2B1B4E] p-6 sm:p-8 flex flex-col justify-between shadow-xl group hover:border-purple-500/60 transition-all">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full bg-purple-950/70 border border-purple-500/40 text-[10px] font-mono font-bold uppercase tracking-wider text-[#C084FC]">
                  Concept Synthesis & Recall
                </span>
                <span className="text-xs text-slate-500 font-mono">Text, Chapters, Notes</span>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-purple-500/15 border border-purple-400/50 text-[#C084FC] flex items-center justify-center shrink-0 shadow-[0_0_15px_rgba(168,85,247,0.3)]">
                  <BrainCircuit size={24} />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white group-hover:text-purple-300 transition-colors">
                    Notes to MCQ Generator
                  </h3>
                  <p className="text-xs sm:text-sm text-[#94A3B8] mt-1 leading-relaxed">
                    Paste raw lecture transcripts or upload textbook notes. The AI extracts core conceptual formulas and creates challenging competitive MCQs with comprehensive explanations to test your recall.
                  </p>
                </div>
              </div>

              {/* Feature Checklist */}
              <div className="space-y-2.5 pt-2">
                <div className="flex items-center gap-2.5 text-xs text-slate-300">
                  <CheckCircle2 size={15} className="text-[#C084FC] shrink-0" />
                  <span>Synthesizes questions from handwritten or typed chapter notes</span>
                </div>
                <div className="flex items-center gap-2.5 text-xs text-slate-300">
                  <CheckCircle2 size={15} className="text-[#C084FC] shrink-0" />
                  <span>Configurable volume (5, 10, 25, 50 questions) & difficulty</span>
                </div>
                <div className="flex items-center gap-2.5 text-xs text-slate-300">
                  <CheckCircle2 size={15} className="text-[#C084FC] shrink-0" />
                  <span>Step-by-step conceptual explanations for active correction</span>
                </div>
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-[#20153D] flex items-center justify-between">
              <span className="text-xs font-mono text-[#C084FC]">Turn Notes into Quizzes</span>
              <button
                onClick={onNavigateNotes}
                className="px-5 py-2.5 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/60 text-[#C084FC] font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-[0_0_15px_rgba(168,85,247,0.2)] transition-all group-hover:scale-105"
              >
                <span>Launch Generator</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 3. INSTANT TEST DRIVE: CURATED QUICK-START MOCKS */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#00D4FF] uppercase tracking-wider mb-1">
              <Zap size={14} />
              <span>TEST DRIVE THE CBT ENGINE</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Ready-to-Practice Mock Tests
            </h2>
            <p className="text-xs sm:text-sm text-[#94A3B8]">
              No upload required. Launch an authentic timed computer-based test right now.
            </p>
          </div>

          <button
            onClick={onNavigateLibrary}
            className="text-xs text-[#00D4FF] hover:underline flex items-center gap-1 font-semibold self-start sm:self-auto"
          >
            <span>View All in Library</span>
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {SAMPLE_TESTS.map((sample) => (
            <div
              key={sample.id}
              className="rounded-2xl bg-[#071026] border border-[#16233B] hover:border-cyan-500/50 p-5 flex flex-col justify-between shadow-xl transition-all group"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-md bg-cyan-950/80 border border-cyan-500/40 text-[10px] font-mono font-bold uppercase tracking-wider text-[#00D4FF]">
                    {sample.category}
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono flex items-center gap-1">
                    <Clock size={12} />
                    {sample.durationMinutes} Mins
                  </span>
                </div>

                <h3 className="text-base font-bold text-white group-hover:text-cyan-300 transition-colors line-clamp-2">
                  {sample.title}
                </h3>

                <div className="flex items-center gap-3 text-xs text-slate-400 pt-1">
                  <span>{sample.questionCount} Questions</span>
                  <span>•</span>
                  <span className="font-mono text-cyan-400">{sample.examPattern}</span>
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-[#16233B] flex items-center justify-between">
                <span className="text-[10px] font-mono text-slate-500">CBT Simulation</span>
                <button
                  onClick={() => onStartSampleTest(sample)}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#00D4FF] hover:from-[#1D4ED8] hover:to-[#06B6D4] text-white font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-[0_0_15px_rgba(0,212,255,0.3)] transition-all group-hover:scale-105"
                >
                  <Play size={12} fill="currentColor" />
                  <span>Start Test</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. USER'S RECENT SAVED TESTS (If logged in & has tests) */}
      {user && recentTests.length > 0 && (
        <section className="space-y-4 p-6 rounded-3xl bg-[#071126] border border-[#16233B] shadow-xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-400/40 text-[#00D4FF] flex items-center justify-center">
                <Library size={18} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Your Recent Saved Tests</h3>
                <p className="text-xs text-[#94A3B8]">Quickly launch your saved tests from cloud storage</p>
              </div>
            </div>

            <button
              onClick={onNavigateLibrary}
              className="text-xs text-[#00D4FF] hover:underline flex items-center gap-1 font-semibold"
            >
              <span>Manage Library</span>
              <ArrowRight size={14} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            {recentTests.map((t) => {
              let qCount = 0;
              try {
                const qs = t.questions || JSON.parse(t.questionsStringified);
                qCount = qs.length;
              } catch {}
              return (
                <div
                  key={t.id}
                  className="p-4 rounded-xl bg-[#0A1630] border border-[#182846] flex flex-col justify-between hover:border-cyan-400/60 transition-all"
                >
                  <div>
                    <span className="text-[10px] font-mono font-bold text-cyan-400 uppercase tracking-wider">
                      {t.category || 'General'}
                    </span>
                    <h4 className="text-sm font-bold text-white truncate mt-1">{t.title}</h4>
                    <span className="text-xs text-slate-400 font-mono mt-1 block">
                      {qCount} Questions
                    </span>
                  </div>

                  <button
                    onClick={() => onLoadSavedTest(t)}
                    className="mt-4 w-full py-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-[#00D4FF] text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Play size={12} fill="currentColor" />
                    <span>Launch CBT Test</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 5. COMPETITIVE EXAM PATTERNS SUPPORTED */}
      <section className="space-y-6">
        <div className="text-center space-y-2">
          <span className="text-xs font-mono font-bold text-[#00D4FF] uppercase tracking-wider">
            STANDARDIZED MARKING & TIMERS
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Built for India’s Toughest Competitive Exams
          </h2>
          <p className="text-xs sm:text-sm text-[#94A3B8] max-w-xl mx-auto">
            Every test calculates authentic negative marks and follows the exact exam rules used by official testing bodies.
          </p>
        </div>

        {/* Exam tabs selector */}
        <div className="flex items-center justify-center gap-2 flex-wrap">
          {[
            { id: 'ssc', label: 'SSC CGL / CHSL' },
            { id: 'jee', label: 'JEE Main / Advanced' },
            { id: 'banking', label: 'Banking (IBPS / SBI)' },
            { id: 'upsc', label: 'UPSC CSE & CDS' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveExamTab(tab.id as any)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activeExamTab === tab.id
                  ? 'bg-[#00D4FF] text-slate-950 shadow-[0_0_15px_rgba(0,212,255,0.4)]'
                  : 'bg-[#071026] text-slate-400 hover:text-white border border-[#16233B]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab detail card */}
        <div className="p-6 rounded-2xl bg-[#071026] border border-[#16233B] max-w-3xl mx-auto shadow-xl">
          {activeExamTab === 'ssc' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-base font-bold text-white">Staff Selection Commission (SSC CGL)</h4>
                <span className="text-xs font-mono text-[#00D4FF] bg-cyan-950/80 px-2.5 py-1 rounded border border-cyan-500/40 font-bold">
                  Tier-1: +2.0 / -0.50
                </span>
              </div>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                4 Sections (Reasoning, General Awareness, Quantitative Aptitude, English Comprehension). 100 Questions in 60 minutes. Our CBT interface displays real-time negative marks and sectional breakdown.
              </p>
              <div className="grid grid-cols-3 gap-3 pt-2 text-center">
                <div className="p-2.5 rounded-lg bg-[#0A1428] border border-[#16233B]">
                  <div className="text-sm font-bold text-emerald-400 font-mono">+2 Marks</div>
                  <div className="text-[10px] text-slate-400">Correct Answer</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#0A1428] border border-[#16233B]">
                  <div className="text-sm font-bold text-rose-400 font-mono">-0.50 Marks</div>
                  <div className="text-[10px] text-slate-400">Negative Penalty</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#0A1428] border border-[#16233B]">
                  <div className="text-sm font-bold text-cyan-400 font-mono">60 Minutes</div>
                  <div className="text-[10px] text-slate-400">CBT Stopwatch</div>
                </div>
              </div>
            </div>
          )}

          {activeExamTab === 'jee' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-base font-bold text-white">Joint Entrance Examination (JEE Main)</h4>
                <span className="text-xs font-mono text-[#00D4FF] bg-cyan-950/80 px-2.5 py-1 rounded border border-cyan-500/40 font-bold">
                  NTA Pattern: +4.0 / -1.0
                </span>
              </div>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                Physics, Chemistry, and Mathematics. Exact NTA palette with Question Status (Answered, Not Answered, Marked for Review) and complex equation rendering.
              </p>
              <div className="grid grid-cols-3 gap-3 pt-2 text-center">
                <div className="p-2.5 rounded-lg bg-[#0A1428] border border-[#16233B]">
                  <div className="text-sm font-bold text-emerald-400 font-mono">+4 Marks</div>
                  <div className="text-[10px] text-slate-400">Correct Answer</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#0A1428] border border-[#16233B]">
                  <div className="text-sm font-bold text-rose-400 font-mono">-1.00 Mark</div>
                  <div className="text-[10px] text-slate-400">Negative Penalty</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#0A1428] border border-[#16233B]">
                  <div className="text-sm font-bold text-cyan-400 font-mono">180 Mins</div>
                  <div className="text-[10px] text-slate-400">Official Exam Clock</div>
                </div>
              </div>
            </div>
          )}

          {activeExamTab === 'banking' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-base font-bold text-white">IBPS / SBI PO & Clerk</h4>
                <span className="text-xs font-mono text-[#00D4FF] bg-cyan-950/80 px-2.5 py-1 rounded border border-cyan-500/40 font-bold">
                  Banking: +1.0 / -0.25
                </span>
              </div>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                High-speed sectional timing with Reasoning, Quantitative Aptitude, and English Language. Accurate penalty calculations and speed analysis per question.
              </p>
              <div className="grid grid-cols-3 gap-3 pt-2 text-center">
                <div className="p-2.5 rounded-lg bg-[#0A1428] border border-[#16233B]">
                  <div className="text-sm font-bold text-emerald-400 font-mono">+1 Mark</div>
                  <div className="text-[10px] text-slate-400">Correct Answer</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#0A1428] border border-[#16233B]">
                  <div className="text-sm font-bold text-rose-400 font-mono">-0.25 Marks</div>
                  <div className="text-[10px] text-slate-400">Negative Penalty</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#0A1428] border border-[#16233B]">
                  <div className="text-sm font-bold text-cyan-400 font-mono">Sectional</div>
                  <div className="text-[10px] text-slate-400">Pace Tracker</div>
                </div>
              </div>
            </div>
          )}

          {activeExamTab === 'upsc' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-base font-bold text-white">Union Public Service Commission (Prelims)</h4>
                <span className="text-xs font-mono text-[#00D4FF] bg-cyan-950/80 px-2.5 py-1 rounded border border-cyan-500/40 font-bold">
                  UPSC GS Paper 1: +2.0 / -0.66
                </span>
              </div>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                Multi-statement elimination questions, History, Polity, Economy, and Current Affairs with 1/3rd negative marking penalty and detailed explanatory rationales.
              </p>
              <div className="grid grid-cols-3 gap-3 pt-2 text-center">
                <div className="p-2.5 rounded-lg bg-[#0A1428] border border-[#16233B]">
                  <div className="text-sm font-bold text-emerald-400 font-mono">+2 Marks</div>
                  <div className="text-[10px] text-slate-400">Correct Answer</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#0A1428] border border-[#16233B]">
                  <div className="text-sm font-bold text-rose-400 font-mono">-0.66 Marks</div>
                  <div className="text-[10px] text-slate-400">Negative Penalty</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#0A1428] border border-[#16233B]">
                  <div className="text-sm font-bold text-cyan-400 font-mono">120 Mins</div>
                  <div className="text-[10px] text-slate-400">Full GS Duration</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 6. HOW IT WORKS (3-STEP PIPELINE) */}
      <section className="space-y-6">
        <div className="text-center space-y-2">
          <span className="text-xs font-mono font-bold text-[#00D4FF] uppercase tracking-wider">
            EFFORTLESS WORKFLOW
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            How Create Your Mock Works
          </h2>
          <p className="text-xs sm:text-sm text-[#94A3B8] max-w-xl mx-auto">
            From raw study materials to a full simulated CBT test session in less than 30 seconds.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-2xl bg-[#071026] border border-[#16233B] relative overflow-hidden">
            <span className="text-3xl font-black text-[#1E3A66] font-mono absolute top-4 right-4">01</span>
            <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-400/40 text-[#00D4FF] flex items-center justify-center mb-4">
              <FileUp size={20} />
            </div>
            <h4 className="text-base font-bold text-white mb-2">Upload Files or Notes</h4>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Drag and drop past exam PDFs, scanned sheets, or paste handwritten lecture notes. No manual retyping required.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-[#071026] border border-[#16233B] relative overflow-hidden">
            <span className="text-3xl font-black text-[#1E3A66] font-mono absolute top-4 right-4">02</span>
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-400/40 text-[#C084FC] flex items-center justify-center mb-4">
              <BrainCircuit size={20} />
            </div>
            <h4 className="text-base font-bold text-white mb-2">AI Parses & Verifies Keys</h4>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Multimodal Gemini analyzes layout, isolates options, grounds solutions via Google Search, and structures a standard CBT question bank.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-[#071026] border border-[#16233B] relative overflow-hidden">
            <span className="text-3xl font-black text-[#1E3A66] font-mono absolute top-4 right-4">03</span>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-400/40 text-emerald-400 flex items-center justify-center mb-4">
              <Award size={20} />
            </div>
            <h4 className="text-base font-bold text-white mb-2">Practice & Diagnose Errors</h4>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Experience authentic CBT testing conditions with timers and palettes, then review instant scorecards, topic mastery, and AI recommendations.
            </p>
          </div>
        </div>
      </section>

      {/* 7. FOOTER CALL TO ACTION */}
      <section className="rounded-3xl bg-gradient-to-r from-[#091530] via-[#0D1C42] to-[#140D36] border border-cyan-500/30 p-8 sm:p-12 text-center space-y-6 shadow-2xl relative overflow-hidden">
        <div className="absolute inset-0 bg-radial-gradient from-cyan-500/10 to-transparent pointer-events-none" />
        <div className="relative z-10 max-w-2xl mx-auto space-y-4">
          <h3 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
            Ready to Supercharge Your Exam Score?
          </h3>
          <p className="text-xs sm:text-sm text-slate-300">
            Stop passively reading PDFs. Start testing active recall today with authentic mock tests tailored to your curriculum.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              onClick={onNavigateScanner}
              className="w-full sm:w-auto px-7 py-3 rounded-xl bg-[#00D4FF] hover:bg-cyan-300 text-slate-950 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(0,212,255,0.4)] transition-all"
            >
              <FileUp size={16} />
              <span>Start With Paper Scanner</span>
            </button>
            <button
              onClick={onNavigateNotes}
              className="w-full sm:w-auto px-7 py-3 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(168,85,247,0.35)] transition-all"
            >
              <BrainCircuit size={16} />
              <span>Start With Notes to MCQ</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
