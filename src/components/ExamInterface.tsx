import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { motion, AnimatePresence } from 'motion/react';
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  Flag,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Send,
  Save,
  Download,
  BarChart2,
  BookOpenCheck,
  Check,
  X,
  Layers,
  Image as ImageIcon,
  Sparkles,
  HelpCircle,
  Menu,
  Pause,
  Play,
  SlidersHorizontal,
  Plus,
  Minus,
  Maximize2,
  Minimize2,
  Filter,
  CheckCheck,
  XCircle,
  AlertCircle,
  Trophy,
  Award,
  FileCheck,
  FileText,
  User,
  Info,
  Type
} from 'lucide-react';
import { ExtractedQuestion } from '../types';
import { cn } from '../lib/utils';
import { isOptionCorrect, formatDuration } from '../lib/examUtils';

export interface ExamInterfaceProps {
  questions: ExtractedQuestion[];
  testTitle: string;
  testId: string | null;
  onUpdateTitle: (title: string) => void;
  attempts: Record<number, { selected: string; isCorrect: boolean }>;
  onAnswer: (index: number, optionKey: string, isCorrect: boolean) => void;
  onClearAnswer: (index: number) => void;
  onSubmitTest: (timeSpentSeconds: number) => void;
  isSubmitted: boolean;
  onViewAnalytics: () => void;
  onSaveToLibrary?: () => void;
  isSaving?: boolean;
  isSaved?: boolean;
  onExportJSON?: () => void;
  onReset?: () => void;
  userLoggedIn?: boolean;
  initialReviewFilter?: 'all' | 'mistakes' | 'correct' | 'skipped';
  candidateName?: string;
  candidateEmail?: string;
  initialQuestionIndex?: number;
}

type FontSizeOption = 'sm' | 'md' | 'lg';

export const ExamInterface: React.FC<ExamInterfaceProps> = ({
  questions,
  testTitle,
  testId,
  onUpdateTitle,
  attempts,
  onAnswer,
  onClearAnswer,
  onSubmitTest,
  isSubmitted,
  onViewAnalytics,
  onSaveToLibrary,
  isSaving = false,
  isSaved = false,
  onExportJSON,
  onReset,
  userLoggedIn = false,
  initialReviewFilter = 'all',
  candidateName,
  candidateEmail,
  initialQuestionIndex,
}) => {
  const [currentIndex, setCurrentIndex] = useState<number>(initialQuestionIndex ?? 0);
  const [visitedIndices, setVisitedIndices] = useState<Set<number>>(() => new Set([initialQuestionIndex ?? 0]));
  const [markedForReview, setMarkedForReview] = useState<Record<number, boolean>>({});
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState<boolean>(false);
  const [isMobilePaletteOpen, setIsMobilePaletteOpen] = useState<boolean>(false);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'mistakes' | 'correct' | 'skipped'>(initialReviewFilter);
  const [paletteFilter, setPaletteFilter] = useState<'all' | 'unanswered' | 'marked'>('all');
  const [selectedSection, setSelectedSection] = useState<string>('all');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [timerToast, setTimerToast] = useState<string | null>(null);
  const [fontSize, setFontSize] = useState<FontSizeOption>('md');
  const [isQuestionPaperOpen, setIsQuestionPaperOpen] = useState<boolean>(false);
  const [isInstructionsOpen, setIsInstructionsOpen] = useState<boolean>(false);

  // Sync initialQuestionIndex when specified
  useEffect(() => {
    if (initialQuestionIndex !== undefined && initialQuestionIndex >= 0 && initialQuestionIndex < questions.length) {
      setCurrentIndex(initialQuestionIndex);
      setVisitedIndices(prev => {
        const next = new Set(prev);
        next.add(initialQuestionIndex);
        return next;
      });
    }
  }, [initialQuestionIndex, questions.length]);

  // Sync initialReviewFilter when it changes externally
  useEffect(() => {
    if (initialReviewFilter) {
      setReviewFilter(initialReviewFilter);
      if (initialReviewFilter !== 'all' && questions.length > 0) {
        const matching = questions.map((_, i) => i).filter(i => {
          const att = attempts[i];
          if (initialReviewFilter === 'mistakes') return att && !att.isCorrect;
          if (initialReviewFilter === 'correct') return att && att.isCorrect;
          if (initialReviewFilter === 'skipped') return !att || att.selected === '';
          return true;
        });
        if (matching.length > 0 && !matching.includes(currentIndex)) {
          setCurrentIndex(matching[0]);
        }
      }
    }
  }, [initialReviewFilter, questions, attempts]);

  // Dynamic Subject/Section extraction
  const sections = useMemo(() => {
    const map = new Map<string, number>();
    questions.forEach(q => {
      const subj = (q.subject && q.subject.trim()) || 'General';
      map.set(subj, (map.get(subj) || 0) + 1);
    });
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  }, [questions]);

  // Examination Countdown Timer Setup
  const defaultDuration = useMemo(() => {
    return Math.max(900, Math.ceil(questions.length * 90));
  }, [questions.length]);

  const [timeRemaining, setTimeRemaining] = useState<number>(defaultDuration);
  const [timeElapsed, setTimeElapsed] = useState<number>(0);
  const [isTimerPaused, setIsTimerPaused] = useState<boolean>(false);
  const [showPostSubmitModal, setShowPostSubmitModal] = useState<boolean>(false);
  const [isTimerAdjustOpen, setIsTimerAdjustOpen] = useState<boolean>(false);
  const [customMinutesInput, setCustomMinutesInput] = useState<string>('');
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const timeElapsedRef = useRef<number>(0);
  const examContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    timeElapsedRef.current = timeElapsed;
  }, [timeElapsed]);

  // Toast notification
  const showToast = useCallback((msg: string) => {
    setTimerToast(msg);
    const timeout = setTimeout(() => {
      setTimerToast(null);
    }, 2800);
    return () => clearTimeout(timeout);
  }, []);

  // Timer adjustment handlers
  const handleAddMinutes = (minutes: number) => {
    setTimeRemaining(prev => {
      const next = Math.max(10, prev + minutes * 60);
      const sign = minutes > 0 ? `+${minutes}` : `${minutes}`;
      showToast(`${sign} min adjusted (${formatDuration(next)} remaining)`);
      return next;
    });
  };

  const handleSetDuration = (minutes: number) => {
    const totalSecs = Math.max(60, minutes * 60);
    setTimeRemaining(totalSecs);
    setIsTimerAdjustOpen(false);
    showToast(`Timer set to ${minutes}m (${formatDuration(totalSecs)})`);
  };

  const handleResetTimer = () => {
    setTimeRemaining(defaultDuration);
    setIsTimerAdjustOpen(false);
    showToast(`Timer reset to default (${formatDuration(defaultDuration)})`);
  };

  const handleCustomMinutesSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(customMinutesInput, 10);
    if (!isNaN(parsed) && parsed > 0 && parsed <= 480) {
      handleSetDuration(parsed);
      setCustomMinutesInput('');
    }
  };

  // Fullscreen toggle handler
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().then(() => {
        setIsFullscreen(true);
      }).catch(() => {
        setIsFullscreen(false);
      });
    } else {
      document.exitFullscreen?.().then(() => {
        setIsFullscreen(false);
      }).catch(() => {});
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Mark current question as visited
  useEffect(() => {
    setVisitedIndices(prev => {
      if (prev.has(currentIndex)) return prev;
      const next = new Set(prev);
      next.add(currentIndex);
      return next;
    });
  }, [currentIndex]);

  // Countdown timer effect
  useEffect(() => {
    if (isSubmitted || isTimerPaused) {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      return;
    }

    timerIntervalRef.current = setInterval(() => {
      setTimeRemaining(prev => {
        if (prev <= 1) {
          if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
          setIsSubmitModalOpen(false);
          onSubmitTest(timeElapsedRef.current + 1);
          setShowPostSubmitModal(true);
          return 0;
        }
        return prev - 1;
      });
      setTimeElapsed(prev => prev + 1);
    }, 1000);

    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    };
  }, [isSubmitted, isTimerPaused, onSubmitTest]);

  // Status counters calculation
  const statusStats = useMemo(() => {
    let answeredOnly = 0;
    let answeredAndMarked = 0;
    let markedOnly = 0;
    let notAnsweredVisited = 0;
    let notVisited = 0;

    questions.forEach((_, idx) => {
      const isAns = attempts[idx] !== undefined && attempts[idx].selected !== '';
      const isMrk = !!markedForReview[idx];
      const isVis = visitedIndices.has(idx);

      if (isAns && isMrk) {
        answeredAndMarked++;
      } else if (isAns && !isMrk) {
        answeredOnly++;
      } else if (!isAns && isMrk) {
        markedOnly++;
      } else if (!isAns && isVis) {
        notAnsweredVisited++;
      } else {
        notVisited++;
      }
    });

    const totalAttempted = answeredOnly + answeredAndMarked;
    const totalRemaining = questions.length - totalAttempted;

    return {
      answeredOnly,
      answeredAndMarked,
      markedOnly,
      notAnsweredVisited,
      notVisited,
      totalAttempted,
      totalRemaining,
    };
  }, [questions, attempts, markedForReview, visitedIndices]);

  // Review mode stats
  const reviewStats = useMemo(() => {
    if (!isSubmitted) return null;
    let correct = 0;
    let incorrect = 0;
    let skipped = 0;

    questions.forEach((_, idx) => {
      const att = attempts[idx];
      if (!att || att.selected === '') {
        skipped++;
      } else if (att.isCorrect) {
        correct++;
      } else {
        incorrect++;
      }
    });

    const scorePercentage = questions.length > 0 ? ((correct / questions.length) * 100).toFixed(1) : '0';
    const scoreMarks = Math.max(0, correct * 1.0 - incorrect * 0.25).toFixed(2);
    return { correct, incorrect, skipped, scorePercentage, scoreMarks };
  }, [isSubmitted, questions, attempts]);

  const currentQuestion = questions[currentIndex];
  const currentAttempt = attempts[currentIndex];
  const currentHasAnswer = currentAttempt !== undefined && currentAttempt.selected !== '';
  const currentIsMarked = !!markedForReview[currentIndex];

  // Helper for question navigation
  const handleNavigate = (index: number) => {
    if (index >= 0 && index < questions.length) {
      setCurrentIndex(index);
      setIsMobilePaletteOpen(false);
    }
  };

  // Option selection handler
  const handleSelectOption = (key: string) => {
    if (isSubmitted) return;
    const isCorrect = isOptionCorrect(
      key,
      currentQuestion.options?.[key as keyof typeof currentQuestion.options] || '',
      currentQuestion.correct_answer
    );
    onAnswer(currentIndex, key, isCorrect);
  };

  // Clear answer
  const handleClearResponse = () => {
    if (isSubmitted) return;
    onClearAnswer(currentIndex);
  };

  // Self-evaluation handler
  const handleSelfReport = (isCorrect: boolean) => {
    if (isSubmitted) return;
    onAnswer(currentIndex, isCorrect ? 'SELF_CORRECT' : 'SELF_INCORRECT', isCorrect);
  };

  // Mark for review & Next
  const handleMarkForReviewAndNext = () => {
    setMarkedForReview(prev => ({
      ...prev,
      [currentIndex]: !prev[currentIndex],
    }));
    if (currentIndex < questions.length - 1) {
      handleNavigate(currentIndex + 1);
    }
  };

  // Save & Next
  const handleSaveAndNext = () => {
    if (currentIndex < questions.length - 1) {
      handleNavigate(currentIndex + 1);
    } else {
      setIsSubmitModalOpen(true);
    }
  };

  // Filtered indices for review mode
  const visibleQuestionIndices = useMemo(() => {
    if (!isSubmitted || reviewFilter === 'all') {
      return questions.map((_, i) => i);
    }
    return questions
      .map((_, i) => i)
      .filter(i => {
        const att = attempts[i];
        if (reviewFilter === 'mistakes') return att && !att.isCorrect;
        if (reviewFilter === 'correct') return att && att.isCorrect;
        if (reviewFilter === 'skipped') return !att || att.selected === '';
        return true;
      });
  }, [isSubmitted, reviewFilter, questions, attempts]);

  const handleReviewFilterChange = (filter: 'all' | 'mistakes' | 'correct' | 'skipped') => {
    setReviewFilter(filter);
    if (filter !== 'all') {
      const matching = questions.map((_, i) => i).filter(i => {
        const att = attempts[i];
        if (filter === 'mistakes') return att && !att.isCorrect;
        if (filter === 'correct') return att && att.isCorrect;
        if (filter === 'skipped') return !att || att.selected === '';
        return true;
      });
      if (matching.length > 0 && !matching.includes(currentIndex)) {
        setCurrentIndex(matching[0]);
      }
    }
  };

  const currentVisiblePos = visibleQuestionIndices.indexOf(currentIndex);
  const isFirstQuestion = isSubmitted ? currentVisiblePos <= 0 : currentIndex === 0;
  const isLastQuestion = isSubmitted
    ? (currentVisiblePos === -1 || currentVisiblePos >= visibleQuestionIndices.length - 1)
    : currentIndex === questions.length - 1;

  const handlePrevQuestion = () => {
    if (isSubmitted) {
      if (currentVisiblePos > 0) {
        handleNavigate(visibleQuestionIndices[currentVisiblePos - 1]);
      }
    } else {
      if (currentIndex > 0) {
        handleNavigate(currentIndex - 1);
      }
    }
  };

  const handleNextQuestion = () => {
    if (isSubmitted) {
      if (currentVisiblePos !== -1 && currentVisiblePos < visibleQuestionIndices.length - 1) {
        handleNavigate(visibleQuestionIndices[currentVisiblePos + 1]);
      } else {
        onViewAnalytics();
      }
    } else {
      handleSaveAndNext();
    }
  };

  // Compute question button styling in Navigator
  const getQuestionButtonProps = (idx: number) => {
    const isCurrent = idx === currentIndex;
    const isAns = attempts[idx] !== undefined && attempts[idx].selected !== '';
    const isMrk = !!markedForReview[idx];
    const isVis = visitedIndices.has(idx);

    if (isSubmitted) {
      const att = attempts[idx];
      let bgStyle = 'bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-300 dark:border-slate-700';
      let icon = null;

      if (att && att.selected !== '') {
        if (att.isCorrect) {
          bgStyle = 'bg-emerald-600 text-white shadow-sm';
          icon = <Check size={11} className="stroke-[3]" />;
        } else {
          bgStyle = 'bg-rose-600 text-white shadow-sm';
          icon = <X size={11} className="stroke-[3]" />;
        }
      }

      const isFilteredOut = reviewFilter !== 'all' && !visibleQuestionIndices.includes(idx);

      return {
        className: cn(
          'relative flex items-center justify-center font-mono font-bold text-xs rounded-lg transition-all h-9 sm:h-10 w-full min-w-0 max-w-[48px] mx-auto',
          bgStyle,
          isFilteredOut && 'opacity-30 hover:opacity-100',
          isCurrent && 'ring-2 ring-blue-500 ring-offset-2 ring-offset-white dark:ring-offset-slate-900 border-2 border-blue-400 scale-105 z-10'
        ),
        icon,
      };
    }

    let bgStyle = '';
    let hasGreenDot = false;

    if (isAns && isMrk) {
      bgStyle = 'bg-purple-600 text-white shadow-sm';
      hasGreenDot = true;
    } else if (!isAns && isMrk) {
      bgStyle = 'bg-purple-600 text-white shadow-sm';
    } else if (isAns && !isMrk) {
      bgStyle = 'bg-emerald-600 text-white shadow-sm';
    } else if (!isAns && isVis) {
      bgStyle = 'bg-rose-600 text-white shadow-sm';
    } else {
      bgStyle = 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700';
    }

    return {
      className: cn(
        'relative flex items-center justify-center font-mono font-bold text-xs rounded-lg transition-all h-9 sm:h-10 w-full min-w-0 max-w-[48px] mx-auto cursor-pointer select-none',
        bgStyle,
        isCurrent &&
          'ring-2 ring-blue-500 ring-offset-2 ring-offset-white dark:ring-offset-slate-900 border-2 border-blue-400 font-extrabold scale-105 z-10'
      ),
      hasGreenDot,
    };
  };

  // Section filtered and palette filtered questions
  const filteredIndices = useMemo(() => {
    return questions.map((q, idx) => ({ q, idx })).filter(({ q, idx }) => {
      // Section filter
      if (selectedSection !== 'all') {
        const qSubj = (q.subject && q.subject.trim()) || 'General';
        if (qSubj !== selectedSection) return false;
      }
      // Palette filter
      if (paletteFilter === 'all') return true;
      const isAns = attempts[idx] !== undefined && attempts[idx].selected !== '';
      const isMrk = !!markedForReview[idx];
      if (paletteFilter === 'unanswered') return !isAns;
      if (paletteFilter === 'marked') return isMrk;
      return true;
    });
  }, [questions, attempts, markedForReview, paletteFilter, selectedSection]);

  if (!questions || questions.length === 0 || !currentQuestion) {
    return (
      <div className="w-full p-12 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col items-center justify-center gap-3">
        <p className="text-sm font-bold uppercase tracking-widest text-slate-500">No questions available in this test</p>
        {onReset && (
          <button
            onClick={onReset}
            className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-bold uppercase tracking-wider text-xs rounded-lg transition-colors cursor-pointer"
          >
            Return to Scanner
          </button>
        )}
      </div>
    );
  }

  return (
    <div ref={examContainerRef} className="w-full max-w-[1680px] mx-auto flex flex-col gap-3 min-h-screen px-2 sm:px-4 lg:px-6">
      {/* Toast Alert */}
      <AnimatePresence>
        {timerToast && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-20 right-6 z-50 bg-cyan-600 text-white font-mono text-xs font-bold px-4 py-2 rounded-xl shadow-2xl flex items-center gap-2 border border-cyan-400"
          >
            <Clock size={15} />
            <span>{timerToast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* TOP HEADER: TEST & EXAM CONTROLS */}
      <header className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 shadow-sm backdrop-blur-md sticky top-14 sm:top-16 z-30 transition-colors w-full">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 lg:gap-4">
          {/* Left: Test Title & Quick Info */}
          <div className="flex items-center gap-3 min-w-0">
            {onReset && (
              <button
                onClick={onReset}
                className="p-2 border border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-xl transition-colors bg-slate-50 dark:bg-slate-800/50 shrink-0 cursor-pointer"
                title="Exit / Start Over"
              >
                <RotateCcw size={16} />
              </button>
            )}

            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-600/20 border border-cyan-300 dark:border-cyan-500/30 flex items-center justify-center text-cyan-600 dark:text-cyan-400 shrink-0 shadow-sm">
              <Layers size={20} />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={testTitle}
                  onChange={(e) => onUpdateTitle(e.target.value)}
                  placeholder="Competitive Mock Exam"
                  disabled={isSubmitted}
                  className="bg-transparent text-sm sm:text-base font-bold tracking-wide text-slate-900 dark:text-white uppercase border-b border-transparent hover:border-slate-300 dark:hover:border-slate-700 focus:border-cyan-500 focus:outline-none truncate max-w-[200px] sm:max-w-[340px] md:max-w-[460px]"
                />
                {isSubmitted && (
                  <span className="px-2 py-0.5 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold rounded uppercase tracking-wider shrink-0">
                    Completed
                  </span>
                )}
              </div>

              {/* Live Counters */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono mt-1 text-slate-500 dark:text-slate-400">
                <span>
                  TOTAL: <strong className="text-slate-800 dark:text-slate-200">{questions.length}</strong>
                </span>
                <span>•</span>
                <span className="text-emerald-600 dark:text-emerald-400">
                  ATTEMPTED: <strong>{statusStats.totalAttempted}</strong>
                </span>
                <span>•</span>
                <span className="text-amber-600 dark:text-amber-400">
                  REMAINING: <strong>{statusStats.totalRemaining}</strong>
                </span>
                {statusStats.markedOnly + statusStats.answeredAndMarked > 0 && (
                  <>
                    <span>•</span>
                    <span className="text-purple-600 dark:text-purple-400 hidden sm:inline">
                      REVIEW: <strong>{statusStats.markedOnly + statusStats.answeredAndMarked}</strong>
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right: Timer, Font Size, Modals & Action Controls */}
          <div className="flex items-center justify-between lg:justify-end gap-2 sm:gap-2.5 flex-wrap">
            {/* Font Size Adjuster (A- / A / A+) */}
            <div className="hidden sm:flex items-center border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 rounded-xl p-0.5 text-xs font-bold text-slate-600 dark:text-slate-300">
              <button
                type="button"
                onClick={() => setFontSize('sm')}
                className={cn('px-2 py-1 rounded-lg transition-colors cursor-pointer', fontSize === 'sm' && 'bg-white dark:bg-slate-700 text-cyan-600 shadow-xs')}
                title="Small Font"
              >
                A-
              </button>
              <button
                type="button"
                onClick={() => setFontSize('md')}
                className={cn('px-2 py-1 rounded-lg transition-colors cursor-pointer', fontSize === 'md' && 'bg-white dark:bg-slate-700 text-cyan-600 shadow-xs')}
                title="Normal Font"
              >
                A
              </button>
              <button
                type="button"
                onClick={() => setFontSize('lg')}
                className={cn('px-2 py-1 rounded-lg transition-colors cursor-pointer', fontSize === 'lg' && 'bg-white dark:bg-slate-700 text-cyan-600 shadow-xs')}
                title="Large Font"
              >
                A+
              </button>
            </div>

            {/* Countdown Timer */}
            {!isSubmitted ? (
              <div className="relative flex items-center gap-1.5 sm:gap-2">
                <div
                  className={cn(
                    'flex items-center gap-2 px-3 py-1.5 rounded-xl border font-mono font-bold text-xs sm:text-sm tracking-wider transition-all shadow-sm',
                    timeRemaining <= 60
                      ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 animate-pulse shadow-[0_0_12px_rgba(244,63,94,0.2)]'
                      : timeRemaining <= 300
                      ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-400'
                      : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setIsTimerAdjustOpen(!isTimerAdjustOpen)}
                    className="flex items-center gap-1.5 hover:text-cyan-500 transition-colors cursor-pointer"
                    title="Click to adjust examination time"
                  >
                    <Clock size={16} className={timeRemaining <= 60 ? 'text-rose-500' : 'text-cyan-500'} />
                    <span>{formatDuration(timeRemaining)}</span>
                    {isTimerPaused && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500 text-white text-[9px] font-sans font-extrabold uppercase tracking-wider animate-pulse ml-1">
                        PAUSED
                      </span>
                    )}
                  </button>

                  <div className="flex items-center gap-1 pl-1.5 border-l border-slate-200 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => {
                        const next = !isTimerPaused;
                        setIsTimerPaused(next);
                        showToast(next ? 'Test Paused • Responses Safely Held' : 'Test Resumed');
                      }}
                      title={isTimerPaused ? 'Resume Timer' : 'Pause Timer'}
                      className={cn(
                        "p-1 rounded-lg transition-colors cursor-pointer",
                        isTimerPaused
                          ? "bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 ring-1 ring-amber-400"
                          : "hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      )}
                    >
                      {isTimerPaused ? <Play size={13} className="text-emerald-600 fill-emerald-600" /> : <Pause size={13} />}
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsTimerAdjustOpen(!isTimerAdjustOpen)}
                      title="Adjust exam timer duration"
                      className="p-1 rounded-lg hover:bg-cyan-50 dark:hover:bg-cyan-900/30 text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors flex items-center gap-1 text-[10px] font-sans font-bold uppercase cursor-pointer"
                    >
                      <SlidersHorizontal size={13} />
                      <span className="hidden md:inline">Adjust</span>
                    </button>
                  </div>
                </div>

                {/* Quick Add Minutes in Header */}
                <div className="hidden sm:flex items-center gap-1 font-mono text-[11px]">
                  <button
                    type="button"
                    onClick={() => handleAddMinutes(5)}
                    className="px-2 py-1 bg-slate-100 hover:bg-cyan-50 hover:text-cyan-600 dark:bg-slate-800 dark:hover:bg-cyan-950/40 dark:hover:text-cyan-400 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-600 dark:text-slate-300 font-bold transition-colors cursor-pointer"
                    title="Add 5 minutes to exam time"
                  >
                    +5m
                  </button>
                </div>

                {/* Timer Popover */}
                <AnimatePresence>
                  {isTimerAdjustOpen && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95, y: 5 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95, y: 5 }}
                      className="absolute right-0 top-full mt-2 z-50 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-2xl space-y-4 backdrop-blur-md"
                    >
                      <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                          <SlidersHorizontal size={14} className="text-cyan-500" />
                          Adjust Exam Timer
                        </h4>
                        <button
                          type="button"
                          onClick={() => setIsTimerAdjustOpen(false)}
                          className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                        >
                          <X size={14} />
                        </button>
                      </div>

                      <div className="flex items-center justify-between p-2.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700/60">
                        <span className="text-[11px] font-bold text-slate-500 uppercase">Current Time Left</span>
                        <span className="font-mono font-bold text-sm text-cyan-600 dark:text-cyan-400">
                          {formatDuration(timeRemaining)}
                        </span>
                      </div>

                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                          Quick Step Adjustment
                        </div>
                        <div className="grid grid-cols-4 gap-1.5 font-mono text-xs">
                          <button
                            type="button"
                            onClick={() => handleAddMinutes(-5)}
                            className="py-1.5 px-2 bg-slate-100 hover:bg-rose-50 hover:text-rose-600 dark:bg-slate-800 dark:hover:bg-rose-950/40 border border-slate-200 dark:border-slate-700 rounded-lg font-bold transition-colors cursor-pointer"
                          >
                            -5m
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAddMinutes(-1)}
                            className="py-1.5 px-2 bg-slate-100 hover:bg-rose-50 hover:text-rose-600 dark:bg-slate-800 dark:hover:bg-rose-950/40 border border-slate-200 dark:border-slate-700 rounded-lg font-bold transition-colors cursor-pointer"
                          >
                            -1m
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAddMinutes(1)}
                            className="py-1.5 px-2 bg-slate-100 hover:bg-cyan-50 hover:text-cyan-600 dark:bg-slate-800 dark:hover:bg-cyan-950/40 border border-slate-200 dark:border-slate-700 rounded-lg font-bold transition-colors cursor-pointer"
                          >
                            +1m
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAddMinutes(5)}
                            className="py-1.5 px-2 bg-slate-100 hover:bg-cyan-50 hover:text-cyan-600 dark:bg-slate-800 dark:hover:bg-cyan-950/40 border border-slate-200 dark:border-slate-700 rounded-lg font-bold transition-colors cursor-pointer"
                          >
                            +5m
                          </button>
                        </div>
                      </div>

                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                          Set Fixed Duration
                        </div>
                        <div className="grid grid-cols-4 gap-1.5 font-mono text-xs">
                          {[15, 30, 45, 60, 90, 120, 150, 180].map((mins) => (
                            <button
                              key={mins}
                              type="button"
                              onClick={() => handleSetDuration(mins)}
                              className="py-1.5 px-2 bg-slate-100 hover:bg-cyan-50 hover:text-cyan-600 dark:bg-slate-800 dark:hover:bg-cyan-950/40 border border-slate-200 dark:border-slate-700 rounded-lg font-bold transition-colors cursor-pointer"
                            >
                              {mins}m
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                          Custom Minutes
                        </div>
                        <form onSubmit={handleCustomMinutesSubmit} className="flex gap-2">
                          <input
                            type="number"
                            min="1"
                            max="480"
                            placeholder="e.g. 50"
                            value={customMinutesInput}
                            onChange={(e) => setCustomMinutesInput(e.target.value)}
                            className="flex-1 px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-white focus:border-cyan-500 focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={!customMinutesInput}
                            className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white font-bold uppercase text-[10px] tracking-wider rounded-xl disabled:opacity-40 transition-colors cursor-pointer"
                          >
                            Set
                          </button>
                        </form>
                      </div>

                      <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={handleResetTimer}
                          className="text-[10px] font-bold uppercase tracking-wider text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw size={12} />
                          Reset ({Math.round(defaultDuration / 60)}m)
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsTimerAdjustOpen(false)}
                          className="text-[10px] font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
                        >
                          Done
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs font-bold text-slate-600 dark:text-slate-400 shadow-sm">
                <Clock size={14} className="text-cyan-500" />
                <span>TIME SPENT: {formatDuration(timeElapsed)}</span>
              </div>
            )}

            {/* Question Paper Quick Modal Trigger */}
            <button
              type="button"
              onClick={() => setIsQuestionPaperOpen(true)}
              title="View Complete Question Paper"
              className="px-2.5 py-1.5 border border-slate-200 dark:border-slate-700 hover:border-slate-400 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors bg-slate-50 dark:bg-slate-800/50 hidden md:flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <FileText size={14} className="text-cyan-600 dark:text-cyan-400" />
              <span>Paper</span>
            </button>

            {/* Instructions Quick Modal Trigger */}
            <button
              type="button"
              onClick={() => setIsInstructionsOpen(true)}
              title="View Examination Rules & Marking Scheme"
              className="p-2 border border-slate-200 dark:border-slate-700 hover:border-slate-400 text-slate-600 dark:text-slate-300 rounded-xl transition-colors bg-slate-50 dark:bg-slate-800/50 hidden sm:flex items-center justify-center shrink-0 cursor-pointer shadow-xs"
            >
              <Info size={15} className="text-slate-500 hover:text-cyan-600" />
            </button>

            {/* Fullscreen Viewport Toggle */}
            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen ? 'Exit Full Screen' : 'Full Screen Exam Mode'}
              className="p-2 border border-slate-200 dark:border-slate-700 hover:border-slate-400 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-xl transition-colors bg-slate-50 dark:bg-slate-800/50 hidden sm:flex items-center justify-center shrink-0 cursor-pointer"
            >
              {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>

            {/* Mobile Question Palette Drawer Trigger */}
            <button
              onClick={() => setIsMobilePaletteOpen(true)}
              className="lg:hidden flex items-center gap-2 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 hover:bg-slate-200 cursor-pointer"
            >
              <Menu size={16} />
              <span>Palette ({statusStats.totalAttempted}/{questions.length})</span>
            </button>

            {/* Action buttons */}
            <div className="flex items-center gap-2">
              {onSaveToLibrary && (
                <button
                  type="button"
                  onClick={onSaveToLibrary}
                  disabled={isSaving || !!testId || isSaved}
                  className={cn(
                    'px-3 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-1.5 border cursor-pointer',
                    testId || isSaved
                      ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-400 opacity-90'
                      : isSaving
                      ? 'bg-cyan-50 dark:bg-cyan-500/10 border-cyan-200 dark:border-cyan-500/20 text-cyan-600 dark:text-cyan-400 opacity-60'
                      : 'bg-cyan-50 dark:bg-cyan-500/10 border-cyan-200 dark:border-cyan-500/30 text-cyan-700 dark:text-cyan-400 hover:bg-cyan-100 dark:hover:bg-cyan-500/20 shadow-sm'
                  )}
                  title="Save this test and questions to your Library"
                >
                  <Save size={14} />
                  <span className="hidden sm:inline">
                    {testId || isSaved ? 'Saved in Library' : isSaving ? 'Saving...' : 'Save to Library'}
                  </span>
                </button>
              )}

              {onExportJSON && (
                <button
                  onClick={onExportJSON}
                  className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-slate-50 dark:hover:bg-slate-700 transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
                  title="Export Test as JSON"
                >
                  <Download size={14} />
                  <span className="hidden sm:inline">Export</span>
                </button>
              )}

              {isSubmitted ? (
                <button
                  onClick={onViewAnalytics}
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-sm transition-all cursor-pointer"
                >
                  <BarChart2 size={14} />
                  <span>Analytics</span>
                </button>
              ) : (
                <button
                  onClick={() => setIsSubmitModalOpen(true)}
                  className="px-4 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-[0_0_15px_rgba(6,182,212,0.35)] transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                >
                  <Send size={14} />
                  <span>Submit Exam</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* SECTION / SUBJECT TABS BAR */}
        {sections.length > 0 && (
          <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider shrink-0">
              <span className="text-[10px] text-slate-400 font-bold uppercase mr-1">Sections:</span>
              <button
                type="button"
                onClick={() => setSelectedSection('all')}
                className={cn(
                  'px-3 py-1 rounded-lg border transition-all cursor-pointer flex items-center gap-1.5',
                  selectedSection === 'all'
                    ? 'bg-cyan-600 text-white border-cyan-600 shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                )}
              >
                <span>All Sections</span>
                <span className="px-1.5 py-0.2 bg-black/15 rounded text-[10px] font-mono">{questions.length}</span>
              </button>

              {sections.map(({ name, count }) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => {
                    setSelectedSection(name);
                    const firstMatchIdx = questions.findIndex(q => ((q.subject && q.subject.trim()) || 'General') === name);
                    if (firstMatchIdx !== -1) {
                      setCurrentIndex(firstMatchIdx);
                    }
                  }}
                  className={cn(
                    'px-3 py-1 rounded-lg border transition-all cursor-pointer flex items-center gap-1.5',
                    selectedSection === name
                      ? 'bg-cyan-600 text-white border-cyan-600 shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                  )}
                >
                  <span>{name}</span>
                  <span className="px-1.5 py-0.2 bg-black/15 rounded text-[10px] font-mono">{count}</span>
                </button>
              ))}
            </div>

            <div className="hidden sm:flex items-center gap-3 text-[11px] font-mono text-slate-500 shrink-0">
              <span>Section Question Count: <strong className="text-slate-800 dark:text-slate-200">{filteredIndices.length}</strong></span>
            </div>
          </div>
        )}

        {/* Evaluation Banner (Visible when submitted) */}
        {isSubmitted && reviewStats && (
          <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/40 -mx-3 sm:-mx-4 -mb-3 sm:-mb-4 p-3 sm:p-4 rounded-b-2xl">
            <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
              <span className="font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Exam Result:
              </span>
              <span className="text-cyan-600 dark:text-cyan-400 font-bold">
                SCORE: {reviewStats.scorePercentage}%
              </span>
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                CORRECT: {reviewStats.correct}
              </span>
              <span className="text-rose-600 dark:text-rose-400 font-bold">
                INCORRECT: {reviewStats.incorrect}
              </span>
              <span className="text-slate-500 font-bold">
                SKIPPED: {reviewStats.skipped}
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setShowPostSubmitModal(true)}
                className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 text-[10px] font-bold uppercase tracking-wider border border-indigo-200 dark:border-indigo-800 transition-colors flex items-center gap-1 shadow-sm cursor-pointer"
                title="View full score & performance breakdown"
              >
                <Award size={13} className="text-indigo-600 dark:text-indigo-400" />
                <span>Result Summary</span>
              </button>

              <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider">
                <button
                  onClick={() => handleReviewFilterChange('all')}
                  className={cn(
                    'px-2.5 py-1 rounded-lg transition-colors cursor-pointer',
                    reviewFilter === 'all'
                      ? 'bg-cyan-600 text-white'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  )}
                >
                  All ({questions.length})
                </button>
                <button
                  onClick={() => handleReviewFilterChange('mistakes')}
                  className={cn(
                    'px-2.5 py-1 rounded-lg transition-colors cursor-pointer',
                    reviewFilter === 'mistakes'
                      ? 'bg-rose-600 text-white'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  )}
                >
                  Mistakes ({reviewStats.incorrect})
                </button>
                <button
                  onClick={() => handleReviewFilterChange('correct')}
                  className={cn(
                    'px-2.5 py-1 rounded-lg transition-colors cursor-pointer',
                    reviewFilter === 'correct'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  )}
                >
                  Correct ({reviewStats.correct})
                </button>
                <button
                  onClick={() => handleReviewFilterChange('skipped')}
                  className={cn(
                    'px-2.5 py-1 rounded-lg transition-colors cursor-pointer',
                    reviewFilter === 'skipped'
                      ? 'bg-slate-600 text-white'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  )}
                >
                  Skipped ({reviewStats.skipped})
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* PAUSE NOTICE BANNER */}
      <AnimatePresence>
        {isTimerPaused && !isSubmitted && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="w-full p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/60 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-900 dark:text-amber-200 shadow-sm"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
                <Pause size={20} />
              </div>
              <div>
                <div className="text-xs sm:text-sm font-bold uppercase tracking-wider flex items-center gap-2">
                  <span>Exam Timer Paused</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold uppercase">Time Frozen</span>
                </div>
                <p className="text-xs text-amber-800 dark:text-amber-300/90 mt-0.5">
                  Your progress, questions, and responses are safely preserved. You can inspect your questions or resume when ready.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsTimerPaused(false);
                showToast('Test Resumed');
              }}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-md hover:scale-[1.02] active:scale-[0.98] transition-all shrink-0 cursor-pointer"
            >
              <Play size={14} className="fill-current" />
              <span>Resume Exam</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MAIN TWO-COLUMN RESPONSIVE LAYOUT */}
      <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start flex-1">
        {/* LEFT COLUMN: SINGLE-QUESTION DISPLAY (Maximum horizontal width) */}
        <section className="col-span-1 lg:col-span-8 xl:col-span-9 2xl:col-span-9 flex flex-col gap-4 order-1 min-w-0">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm rounded-2xl p-4 sm:p-6 lg:p-8 flex flex-col relative transition-colors min-h-[600px] w-full">
            {/* Top Question Info Bar */}
            <div className="flex flex-wrap items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 gap-3 mb-6">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="px-3 py-1.5 bg-cyan-50 dark:bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 text-xs font-bold font-mono rounded-xl border border-cyan-200 dark:border-cyan-500/30">
                  Question No. {currentIndex + 1} / {questions.length}
                </span>

                {currentQuestion.subject && (
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-xl uppercase tracking-wider border border-slate-200 dark:border-slate-700/60">
                    {currentQuestion.subject}
                  </span>
                )}

                {currentQuestion.topic && (
                  <span className="text-[11px] font-mono text-cyan-600 dark:text-cyan-400 bg-slate-50 dark:bg-slate-800/50 px-2.5 py-1 rounded-lg">
                    Topic: {currentQuestion.topic}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {currentQuestion.question_type && (
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5 rounded-lg">
                    {currentQuestion.question_type}
                  </span>
                )}

                <span className="text-[11px] font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-500/20">
                  Marks: +1.00, -0.25
                </span>

                {currentQuestion.confidence === 'Low Confidence Extraction' && (
                  <span className="px-2 py-1 bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 text-[10px] font-bold rounded-lg border border-amber-200 dark:border-amber-500/30 flex items-center gap-1">
                    <AlertTriangle size={12} /> Low Confidence
                  </span>
                )}

                {/* Mark for review toggle */}
                {!isSubmitted && (
                  <button
                    onClick={() =>
                      setMarkedForReview(prev => ({
                        ...prev,
                        [currentIndex]: !prev[currentIndex],
                      }))
                    }
                    className={cn(
                      'px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs',
                      currentIsMarked
                        ? 'bg-purple-50 dark:bg-purple-500/20 border-purple-300 dark:border-purple-600 text-purple-700 dark:text-purple-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-purple-600 hover:border-purple-300 bg-slate-50 dark:bg-slate-800/40'
                    )}
                    title={currentIsMarked ? 'Unmark review' : 'Mark for review'}
                  >
                    <Flag size={13} className={currentIsMarked ? 'fill-purple-600 text-purple-600' : ''} />
                    <span className="text-[10px] uppercase">
                      {currentIsMarked ? 'Marked for Review' : 'Mark Review'}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Question Text & Content */}
            <div className="space-y-6 flex-1 w-full">
              {/* Review Question Result Badge */}
              {isSubmitted && (
                <div>
                  {currentAttempt && currentAttempt.selected !== '' ? (
                    currentAttempt.isCorrect ? (
                      <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800/80 rounded-2xl flex items-center justify-between gap-3 text-emerald-800 dark:text-emerald-300 shadow-sm">
                        <div className="flex items-center gap-2.5">
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <div>
                            <span className="font-bold text-xs sm:text-sm uppercase tracking-wider">Correct Answer (Right)</span>
                            <span className="text-xs text-emerald-700 dark:text-emerald-400 ml-2">
                              You selected Option <strong className="font-mono bg-emerald-200/80 dark:bg-emerald-800/80 px-2 py-0.5 rounded">{currentAttempt.selected}</strong>
                            </span>
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-900/60 font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                          +1.00 Marks
                        </span>
                      </div>
                    ) : (
                      <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800/80 rounded-2xl flex items-center justify-between gap-3 text-rose-800 dark:text-rose-300 shadow-sm">
                        <div className="flex items-center gap-2.5">
                          <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
                          <div>
                            <span className="font-bold text-xs sm:text-sm uppercase tracking-wider">Incorrect Answer (Wrong)</span>
                            <span className="text-xs text-rose-700 dark:text-rose-400 ml-2">
                              Your answer: Option <strong className="font-mono bg-rose-200/80 dark:bg-rose-900/80 px-2 py-0.5 rounded">{currentAttempt.selected}</strong> • Official correct answer: Option <strong className="font-mono bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded">{currentQuestion.correct_answer}</strong>
                            </span>
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-rose-100 dark:bg-rose-900/60 font-mono text-xs font-bold text-rose-700 dark:text-rose-300 shrink-0">
                          -0.25 Marks
                        </span>
                      </div>
                    )
                  ) : (
                    <div className="p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800/80 rounded-2xl flex items-center justify-between gap-3 text-amber-800 dark:text-amber-300 shadow-sm">
                      <div className="flex items-center gap-2.5">
                        <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
                        <div>
                          <span className="font-bold text-xs sm:text-sm uppercase tracking-wider">Skipped / Unattempted</span>
                          <span className="text-xs text-amber-700 dark:text-amber-400 ml-2">
                            Official correct answer: Option <strong className="font-mono bg-cyan-100 dark:bg-cyan-900 text-cyan-800 dark:text-cyan-300 px-2 py-0.5 rounded">{currentQuestion.correct_answer}</strong>
                          </span>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-900/50 font-mono text-xs font-bold text-amber-700 dark:text-amber-300 shrink-0">
                        0.00 Marks
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Question Statement with variable font size */}
              <div
                className={cn(
                  'font-medium text-slate-900 dark:text-white leading-relaxed prose dark:prose-invert max-w-none select-text',
                  fontSize === 'sm' && 'text-sm sm:text-base',
                  fontSize === 'md' && 'text-base sm:text-lg font-semibold',
                  fontSize === 'lg' && 'text-lg sm:text-xl font-bold'
                )}
              >
                <Markdown remarkPlugins={[remarkGfm]}>
                  {currentQuestion.question || '*Empty Question*'}
                </Markdown>
              </div>

              {/* Needs Diagram Notice */}
              {currentQuestion.needs_diagram && (
                <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-400 uppercase tracking-widest bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 p-3.5 rounded-xl">
                  <ImageIcon size={18} />
                  <span>Visual Analysis / Diagram Required to Solve</span>
                </div>
              )}

              {/* ANSWER OPTIONS: Full Horizontal Width Stacking (No Cramping or Sliders!) */}
              {currentQuestion.options && Object.keys(currentQuestion.options).length > 0 ? (
                <div className="flex flex-col gap-3 pt-2 w-full">
                  {Object.entries(currentQuestion.options).map(([key, value]) => {
                    if (!value) return null;
                    const isSelected = currentAttempt?.selected === key;
                    const isOptionCorrectAnswer = isOptionCorrect(
                      key,
                      value as string,
                      currentQuestion.correct_answer
                    );

                    let optionClasses = '';

                    if (isSubmitted) {
                      if (isOptionCorrectAnswer) {
                        optionClasses =
                          'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-500 text-emerald-900 dark:text-emerald-100 ring-1 ring-emerald-500/30';
                      } else if (isSelected && !isOptionCorrectAnswer) {
                        optionClasses =
                          'bg-rose-50 dark:bg-rose-500/10 border-rose-500 text-rose-900 dark:text-rose-100 ring-1 ring-rose-500/30';
                      } else {
                        optionClasses =
                          'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500 opacity-60';
                      }
                    } else {
                      if (isSelected) {
                        optionClasses =
                          'bg-cyan-50 dark:bg-cyan-500/15 border-cyan-500 text-cyan-950 dark:text-cyan-50 ring-2 ring-cyan-500/25 shadow-sm';
                      } else {
                        optionClasses =
                          'bg-slate-50/80 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/60 hover:bg-slate-100/80 dark:hover:bg-slate-800 hover:border-cyan-400 dark:hover:border-cyan-500/50 text-slate-800 dark:text-slate-200 cursor-pointer';
                      }
                    }

                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={isSubmitted}
                        onClick={() => handleSelectOption(key)}
                        className={cn(
                          'flex items-start p-4 sm:p-5 rounded-2xl border text-left transition-all w-full select-none cursor-pointer group',
                          optionClasses
                        )}
                      >
                        {/* Radio Option Key */}
                        <span
                          className={cn(
                            'font-mono text-sm font-bold mr-4 mt-0.5 px-3 py-1 rounded-xl border shrink-0 transition-all flex items-center justify-center min-w-[36px]',
                            isSelected
                              ? 'bg-cyan-600 text-white border-cyan-600 shadow-xs'
                              : isSubmitted && isOptionCorrectAnswer
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white dark:bg-slate-700 border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300 group-hover:border-cyan-400'
                          )}
                        >
                          {key}
                        </span>

                        {/* Full Width Option Text */}
                        <span
                          className={cn(
                            'flex-1 font-medium leading-relaxed break-words',
                            fontSize === 'sm' && 'text-sm',
                            fontSize === 'md' && 'text-[15px]',
                            fontSize === 'lg' && 'text-base sm:text-lg'
                          )}
                        >
                          {value}
                        </span>

                        {/* Status Icons */}
                        {isSubmitted && isOptionCorrectAnswer && (
                          <div className="flex items-center gap-1.5 ml-3 shrink-0 mt-0.5">
                            <span className="hidden sm:inline text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 font-mono">
                              Correct Option
                            </span>
                            <Check
                              size={20}
                              className="text-emerald-600 dark:text-emerald-400 stroke-[3]"
                            />
                          </div>
                        )}
                        {isSubmitted && isSelected && !isOptionCorrectAnswer && (
                          <div className="flex items-center gap-1.5 ml-3 shrink-0 mt-0.5">
                            <span className="hidden sm:inline text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 font-mono">
                              Your Choice
                            </span>
                            <X
                              size={20}
                              className="text-rose-600 dark:text-rose-400 stroke-[3]"
                            />
                          </div>
                        )}
                        {!isSubmitted && isSelected && (
                          <div className="w-3.5 h-3.5 rounded-full bg-cyan-500 ml-3 shrink-0 mt-2 shadow-[0_0_10px_rgba(6,182,212,0.8)]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                /* Numerical / Direct Answer */
                <div className="mt-4 p-5 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 rounded-2xl w-full">
                  {!isSubmitted ? (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <div className="text-xs font-bold uppercase tracking-widest text-slate-700 dark:text-slate-300">
                          Self-Evaluation / Direct Answer
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Solve this question and evaluate your attempt.
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleSelfReport(true)}
                          className={cn(
                            'px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-xl border transition-colors cursor-pointer',
                            currentAttempt?.selected === 'SELF_CORRECT'
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/30 hover:bg-emerald-100'
                          )}
                        >
                          Mark Solved Correct
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSelfReport(false)}
                          className={cn(
                            'px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-xl border transition-colors cursor-pointer',
                            currentAttempt?.selected === 'SELF_INCORRECT'
                              ? 'bg-rose-600 text-white border-rose-600'
                              : 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-500/30 hover:bg-rose-100'
                          )}
                        >
                          Mark Incorrect
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3">
                      {currentAttempt?.isCorrect ? (
                        <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <X size={18} className="text-rose-600 dark:text-rose-400" />
                      )}
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                        {currentAttempt?.isCorrect ? 'Marked Correct' : 'Marked Incorrect / Skipped'}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Verified Solution & Detailed Explanation (Review Mode) */}
              {isSubmitted && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800 w-full"
                >
                  <div className="p-6 bg-indigo-50/80 dark:bg-indigo-900/20 border-l-4 border-indigo-500 dark:border-indigo-400 rounded-r-2xl rounded-bl-2xl shadow-sm">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-4 border-b border-indigo-200 dark:border-indigo-800/50">
                      <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-300">
                        <BookOpenCheck className="w-5 h-5 shrink-0" />
                        <span className="text-xs font-bold uppercase tracking-widest">
                          Official Correct Answer
                        </span>
                      </div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white bg-white dark:bg-indigo-950/70 px-4 py-1.5 rounded-xl border border-indigo-200 dark:border-indigo-500/30 shadow-sm">
                        Option {currentQuestion.correct_answer || 'N/A'}
                      </div>
                    </div>

                    <div className="space-y-3 prose dark:prose-invert max-w-none text-[15px] text-slate-800 dark:text-indigo-100/90 leading-relaxed font-medium">
                      <Markdown remarkPlugins={[remarkGfm]}>
                        {currentQuestion.explanation || '*No explanation provided for this question.*'}
                      </Markdown>
                    </div>

                    <div className="flex flex-wrap gap-2 mt-5 pt-4 border-t border-indigo-100 dark:border-indigo-800/30 text-[10px] font-mono">
                      {currentQuestion.difficulty && (
                        <span className="px-2.5 py-1 bg-white/70 dark:bg-slate-900/60 border border-indigo-200/50 dark:border-indigo-500/20 text-indigo-800 dark:text-indigo-300 font-bold rounded-lg uppercase tracking-wider">
                          Difficulty: {currentQuestion.difficulty}
                        </span>
                      )}
                      {currentQuestion.source_page && (
                        <span className="px-2.5 py-1 bg-white/70 dark:bg-slate-900/60 border border-indigo-200/50 dark:border-indigo-500/20 text-indigo-800 dark:text-indigo-300 rounded-lg">
                          Source: {currentQuestion.source_page}
                        </span>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </div>

            {/* BOTTOM NAVIGATION CONTROL BAR */}
            <div className="mt-8 pt-5 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 w-full">
              {/* Left Group: Previous & Clear Response */}
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={handlePrevQuestion}
                  disabled={isFirstQuestion}
                  className="flex-1 sm:flex-initial px-4 py-2.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ChevronLeft size={16} />
                  <span>Previous</span>
                </button>

                {!isSubmitted && (
                  <button
                    type="button"
                    onClick={handleClearResponse}
                    disabled={!currentHasAnswer}
                    className="flex-1 sm:flex-initial px-4 py-2.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 dark:hover:bg-rose-950/30 dark:hover:text-rose-400 dark:hover:border-rose-800 text-slate-600 dark:text-slate-400 disabled:opacity-40 disabled:cursor-not-allowed rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw size={14} />
                    <span>Clear Response</span>
                  </button>
                )}
              </div>

              {/* Right Group: Mark for Review & Next, Save & Next, Submit Mock */}
              <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap sm:flex-nowrap">
                {!isSubmitted && (
                  <button
                    type="button"
                    onClick={handleMarkForReviewAndNext}
                    className="flex-1 sm:flex-initial px-4 py-2.5 bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800/40 text-purple-700 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-900/40 rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Flag size={14} />
                    <span>Mark for Review & Next</span>
                  </button>
                )}

                {isSubmitted && reviewStats && reviewStats.incorrect > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextMistake = questions.findIndex(
                        (_, idx) => idx > currentIndex && attempts[idx] && !attempts[idx].isCorrect
                      );
                      if (nextMistake !== -1) {
                        setCurrentIndex(nextMistake);
                      } else {
                        const firstMistake = questions.findIndex(
                          (_, idx) => attempts[idx] && !attempts[idx].isCorrect
                        );
                        if (firstMistake !== -1) setCurrentIndex(firstMistake);
                      }
                    }}
                    className="flex-1 sm:flex-initial px-4 py-2.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/50 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                    title="Jump to next wrong answer"
                  >
                    <XCircle size={15} />
                    <span>Next Mistake</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleNextQuestion}
                  className="flex-1 sm:flex-initial px-6 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-[0_0_15px_rgba(6,182,212,0.3)] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>
                    {isSubmitted
                      ? (isLastQuestion ? 'View Analytics' : 'Next Question')
                      : (currentIndex === questions.length - 1 ? 'Save & Submit' : 'Save & Next')}
                  </span>
                  <ChevronRight size={16} />
                </button>

                {!isSubmitted && (
                  <button
                    type="button"
                    onClick={() => setIsSubmitModalOpen(true)}
                    className="flex-1 sm:flex-initial px-4 py-2.5 bg-slate-900 dark:bg-slate-800 hover:bg-cyan-700 dark:hover:bg-cyan-600 text-white rounded-xl text-xs font-bold uppercase tracking-wider border border-slate-700 dark:border-slate-600 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Send size={14} />
                    <span>Submit</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN: QUESTION PALETTE & CANDIDATE PANEL */}
        <aside className="hidden lg:block lg:col-span-4 xl:col-span-3 2xl:col-span-3 sticky top-36 space-y-4 order-2 min-w-0">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col">
            {/* Candidate Info Card */}
            <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700/60 mb-4">
              <div className="w-10 h-10 rounded-full bg-cyan-500/10 border border-cyan-400 text-cyan-600 dark:text-cyan-400 flex items-center justify-center font-bold text-sm shrink-0">
                {candidateName ? candidateName.charAt(0).toUpperCase() : <User size={18} />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {candidateName || 'Candidate Cadet'}
                </div>
                <div className="text-[10px] font-mono text-slate-500 truncate">
                  {candidateEmail || (isSubmitted ? 'Mock Completed' : 'CBT Session Active')}
                </div>
              </div>
              <span className={cn(
                "px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider",
                isSubmitted ? "bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300" : "bg-cyan-100 dark:bg-cyan-900/50 text-cyan-700 dark:text-cyan-300"
              )}>
                {isSubmitted ? 'Done' : 'Active'}
              </span>
            </div>

            {/* Palette Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 mb-3">
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-800 dark:text-slate-200 flex items-center gap-2">
                <Layers size={14} className="text-cyan-500" />
                Question Palette
              </h3>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded-md text-slate-600 dark:text-slate-400">
                {statusStats.totalAttempted}/{questions.length} Attempted
              </span>
            </div>

            {/* Quick Filter tabs for palette */}
            {!isSubmitted && (
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl mb-3 text-[10px] font-bold uppercase tracking-wider text-center">
                <button
                  type="button"
                  onClick={() => setPaletteFilter('all')}
                  className={cn(
                    'py-1 rounded-lg transition-colors cursor-pointer',
                    paletteFilter === 'all'
                      ? 'bg-white dark:bg-slate-700 text-cyan-600 dark:text-cyan-400 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  )}
                >
                  All ({questions.length})
                </button>
                <button
                  type="button"
                  onClick={() => setPaletteFilter('unanswered')}
                  className={cn(
                    'py-1 rounded-lg transition-colors cursor-pointer',
                    paletteFilter === 'unanswered'
                      ? 'bg-white dark:bg-slate-700 text-rose-600 dark:text-rose-400 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  )}
                >
                  Left ({statusStats.totalRemaining})
                </button>
                <button
                  type="button"
                  onClick={() => setPaletteFilter('marked')}
                  className={cn(
                    'py-1 rounded-lg transition-colors cursor-pointer',
                    paletteFilter === 'marked'
                      ? 'bg-white dark:bg-slate-700 text-purple-600 dark:text-purple-400 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  )}
                >
                  Review ({statusStats.markedOnly + statusStats.answeredAndMarked})
                </button>
              </div>
            )}

            {/* Questions Grid (5 Columns) */}
            <div className="max-h-[340px] xl:max-h-[400px] overflow-y-auto overflow-x-hidden pr-1 space-y-1">
              <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                {questions.map((_, idx) => {
                  const btnProps = getQuestionButtonProps(idx);
                  return (
                    <button
                      key={idx}
                      onClick={() => handleNavigate(idx)}
                      className={btnProps.className}
                      title={`Go to Question ${idx + 1}`}
                      aria-label={`Question ${idx + 1}`}
                    >
                      <span>{idx + 1}</span>
                      {btnProps.hasGreenDot && (
                        <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 border-2 border-white dark:border-slate-900 rounded-full" />
                      )}
                      {btnProps.icon && (
                        <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-slate-900 text-white rounded-full flex items-center justify-center border border-white dark:border-slate-800">
                          {btnProps.icon}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* STATUS LEGEND & LIVE NUMERICAL SUMMARY */}
            <div className="mt-4 pt-3.5 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center justify-between">
                <span>Status Legend</span>
                <span className="font-mono text-[10px] text-slate-500">Live Counters</span>
              </div>

              {!isSubmitted ? (
                <div className="space-y-2 font-medium">
                  {/* Answered */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 rounded bg-emerald-600 shrink-0" />
                      <span className="text-slate-600 dark:text-slate-400 text-[11px]">Answered</span>
                    </div>
                    <span className="font-mono font-bold text-slate-900 dark:text-white text-xs">
                      {statusStats.answeredOnly}
                    </span>
                  </div>

                  {/* Not Answered */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 rounded bg-rose-600 shrink-0" />
                      <span className="text-slate-600 dark:text-slate-400 text-[11px]">Not Answered</span>
                    </div>
                    <span className="font-mono font-bold text-slate-900 dark:text-white text-xs">
                      {statusStats.notAnsweredVisited}
                    </span>
                  </div>

                  {/* Not Visited */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 rounded bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 shrink-0" />
                      <span className="text-slate-600 dark:text-slate-400 text-[11px]">Not Visited</span>
                    </div>
                    <span className="font-mono font-bold text-slate-900 dark:text-white text-xs">
                      {statusStats.notVisited}
                    </span>
                  </div>

                  {/* Marked for Review */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 rounded bg-purple-600 shrink-0" />
                      <span className="text-slate-600 dark:text-slate-400 text-[11px]">Marked for Review</span>
                    </div>
                    <span className="font-mono font-bold text-slate-900 dark:text-white text-xs">
                      {statusStats.markedOnly}
                    </span>
                  </div>

                  {/* Answered & Marked for Review */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="relative w-3.5 h-3.5 rounded bg-purple-600 shrink-0">
                        <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 bg-emerald-400 rounded-full" />
                      </span>
                      <span className="text-slate-600 dark:text-slate-400 text-[11px]">Ans. & Marked Review</span>
                    </div>
                    <span className="font-mono font-bold text-slate-900 dark:text-white text-xs">
                      {statusStats.answeredAndMarked}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800/60 flex items-center gap-2 text-[10px] text-slate-400">
                    <span className="w-3.5 h-3.5 rounded ring-2 ring-blue-500 border border-blue-400 shrink-0" />
                    <span>Current Selected Question</span>
                  </div>
                </div>
              ) : (
                <div className="space-y-2 font-medium">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 rounded bg-emerald-600 shrink-0 flex items-center justify-center text-white">
                        <Check size={9} />
                      </span>
                      <span className="text-slate-600 dark:text-slate-400 text-[11px]">Correct Answers</span>
                    </div>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-xs">
                      {reviewStats?.correct}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 rounded bg-rose-600 shrink-0 flex items-center justify-center text-white">
                        <X size={9} />
                      </span>
                      <span className="text-slate-600 dark:text-slate-400 text-[11px]">Incorrect Answers</span>
                    </div>
                    <span className="font-mono font-bold text-rose-600 dark:text-rose-400 text-xs">
                      {reviewStats?.incorrect}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 rounded bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 shrink-0" />
                      <span className="text-slate-600 dark:text-slate-400 text-[11px]">Skipped Questions</span>
                    </div>
                    <span className="font-mono font-bold text-slate-500 text-xs">
                      {reviewStats?.skipped}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Quick Utility Actions at Bottom of Sidebar */}
            <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIsQuestionPaperOpen(true)}
                  className="py-2 px-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <FileText size={13} className="text-cyan-500" />
                  <span>Paper</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsInstructionsOpen(true)}
                  className="py-2 px-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Info size={13} className="text-cyan-500" />
                  <span>Instructions</span>
                </button>
              </div>

              {!isSubmitted && (
                <button
                  type="button"
                  onClick={() => setIsSubmitModalOpen(true)}
                  className="w-full py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  <Send size={13} />
                  <span>Submit Exam ({statusStats.totalAttempted}/{questions.length})</span>
                </button>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* MOBILE DRAWER: QUESTION PALETTE */}
      <AnimatePresence>
        {isMobilePaletteOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex justify-end bg-slate-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="w-full max-w-xs h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 p-5 flex flex-col shadow-2xl overflow-y-auto"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 mb-4">
                <h3 className="text-xs font-bold uppercase tracking-widest text-slate-800 dark:text-slate-200 flex items-center gap-2">
                  <Layers size={14} className="text-cyan-500" />
                  Question Palette
                </h3>
                <button
                  onClick={() => setIsMobilePaletteOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-lg cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Grid of buttons on mobile */}
              <div className="grid grid-cols-5 gap-2 my-2">
                {questions.map((_, idx) => {
                  const btnProps = getQuestionButtonProps(idx);
                  return (
                    <button
                      key={idx}
                      onClick={() => handleNavigate(idx)}
                      className={btnProps.className}
                    >
                      <span>{idx + 1}</span>
                      {btnProps.hasGreenDot && (
                        <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 border-2 border-white dark:border-slate-900 rounded-full" />
                      )}
                      {btnProps.icon && (
                        <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-slate-900 text-white rounded-full flex items-center justify-center border border-white dark:border-slate-800">
                          {btnProps.icon}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Status summary list on mobile */}
              <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 text-[11px]">Answered</span>
                  <span className="font-mono font-bold text-emerald-600">{statusStats.answeredOnly}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 text-[11px]">Not Answered</span>
                  <span className="font-mono font-bold text-rose-600">{statusStats.notAnsweredVisited}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 text-[11px]">Not Visited</span>
                  <span className="font-mono font-bold text-slate-400">{statusStats.notVisited}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 text-[11px]">Marked for Review</span>
                  <span className="font-mono font-bold text-purple-600">{statusStats.markedOnly}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 text-[11px]">Ans. & Marked for Review</span>
                  <span className="font-mono font-bold text-purple-600">{statusStats.answeredAndMarked}</span>
                </div>
              </div>

              {!isSubmitted && (
                <div className="mt-auto pt-6">
                  <button
                    onClick={() => {
                      setIsMobilePaletteOpen(false);
                      setIsSubmitModalOpen(true);
                    }}
                    className="w-full py-3 bg-cyan-600 text-white font-bold uppercase tracking-wider text-xs rounded-xl shadow-lg flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Send size={14} />
                    <span>Submit Examination</span>
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* QUESTION PAPER FULL MODAL */}
      <AnimatePresence>
        {isQuestionPaperOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden"
            >
              <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
                    <FileText size={18} />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                      Question Paper Overview
                    </h3>
                    <p className="text-[11px] text-slate-500 font-mono">
                      {testTitle} • Total {questions.length} Questions
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsQuestionPaperOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
                {questions.map((q, idx) => (
                  <div
                    key={idx}
                    className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-md bg-cyan-100 dark:bg-cyan-900/40 text-cyan-700 dark:text-cyan-300 font-mono font-bold text-xs">
                          Q.{idx + 1}
                        </span>
                        {q.subject && (
                          <span className="text-[10px] uppercase font-bold text-slate-500 bg-white dark:bg-slate-700 px-2 py-0.5 rounded">
                            {q.subject}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          handleNavigate(idx);
                          setIsQuestionPaperOpen(false);
                        }}
                        className="text-xs font-bold text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
                      >
                        Go to Question →
                      </button>
                    </div>

                    <div className="text-sm text-slate-900 dark:text-white font-medium prose dark:prose-invert max-w-none">
                      <Markdown remarkPlugins={[remarkGfm]}>{q.question}</Markdown>
                    </div>

                    {q.options && Object.keys(q.options).length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        {Object.entries(q.options).map(([optKey, optVal]) => optVal ? (
                          <div
                            key={optKey}
                            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800 flex items-start gap-2 text-xs"
                          >
                            <span className="font-mono font-bold text-cyan-600 shrink-0">({optKey})</span>
                            <span className="text-slate-700 dark:text-slate-300">{optVal}</span>
                          </div>
                        ) : null)}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsQuestionPaperOpen(false)}
                  className="px-5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  Close Paper
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* CBT INSTRUCTIONS MODAL */}
      <AnimatePresence>
        {isInstructionsOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden"
            >
              <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                    <Info size={18} />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                      CBT Examination Instructions
                    </h3>
                    <p className="text-[11px] text-slate-500 font-mono">
                      Official rules & navigation guide
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsInstructionsOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                <div>
                  <h4 className="font-bold uppercase tracking-wider text-slate-900 dark:text-white mb-2 text-sm">
                    1. General Instructions
                  </h4>
                  <ul className="list-disc pl-5 space-y-1.5">
                    <li>The countdown timer at the top right of the screen will display the remaining time available for you to complete the examination.</li>
                    <li>When the timer reaches zero, the examination will end by default and all submitted answers will be recorded.</li>
                    <li>You can pause and resume the examination whenever needed; responses will be held safely.</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-bold uppercase tracking-wider text-slate-900 dark:text-white mb-2 text-sm">
                    2. Question Palette Symbols
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-2">
                    <div className="flex items-center gap-2.5 p-2 bg-slate-50 dark:bg-slate-800 rounded-xl">
                      <span className="w-5 h-5 rounded bg-emerald-600 shrink-0" />
                      <span><strong>Answered:</strong> You have selected an answer.</span>
                    </div>
                    <div className="flex items-center gap-2.5 p-2 bg-slate-50 dark:bg-slate-800 rounded-xl">
                      <span className="w-5 h-5 rounded bg-rose-600 shrink-0" />
                      <span><strong>Not Answered:</strong> Visited but not answered.</span>
                    </div>
                    <div className="flex items-center gap-2.5 p-2 bg-slate-50 dark:bg-slate-800 rounded-xl">
                      <span className="w-5 h-5 rounded bg-slate-200 dark:bg-slate-700 shrink-0" />
                      <span><strong>Not Visited:</strong> You have not seen the question.</span>
                    </div>
                    <div className="flex items-center gap-2.5 p-2 bg-slate-50 dark:bg-slate-800 rounded-xl">
                      <span className="w-5 h-5 rounded bg-purple-600 shrink-0" />
                      <span><strong>Marked for Review:</strong> Not answered, held for review.</span>
                    </div>
                    <div className="flex items-center gap-2.5 p-2 bg-slate-50 dark:bg-slate-800 rounded-xl sm:col-span-2">
                      <span className="relative w-5 h-5 rounded bg-purple-600 shrink-0">
                        <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-emerald-400 rounded-full" />
                      </span>
                      <span><strong>Answered & Marked for Review:</strong> Answered and will be considered for final scoring!</span>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="font-bold uppercase tracking-wider text-slate-900 dark:text-white mb-2 text-sm">
                    3. Marking Scheme
                  </h4>
                  <ul className="list-disc pl-5 space-y-1.5">
                    <li><strong className="text-emerald-600">+1.00 Marks</strong> for each correct response.</li>
                    <li><strong className="text-rose-600">-0.25 Marks</strong> negative marking for each incorrect response.</li>
                    <li><strong className="text-slate-500">0.00 Marks</strong> for unattempted or skipped questions.</li>
                  </ul>
                </div>
              </div>

              <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsInstructionsOpen(false)}
                  className="px-5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  I Understand
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* SUBMISSION CONFIRMATION MODAL */}
      <AnimatePresence>
        {isSubmitModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden"
            >
              <div className="p-6 pb-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                    <Send size={18} className="text-cyan-500" />
                    Submit Examination
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 font-mono">
                    {testTitle || 'Competitive Mock Test'}
                  </p>
                </div>
                <button
                  onClick={() => setIsSubmitModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-lg transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-6 space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Total Questions</div>
                    <div className="text-xl font-bold font-mono text-slate-900 dark:text-white mt-1">
                      {questions.length}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30">
                    <div className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400">Attempted</div>
                    <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                      {statusStats.totalAttempted}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30">
                    <div className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-400">Remaining</div>
                    <div className="text-xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-1">
                      {statusStats.totalRemaining}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/30">
                    <div className="text-[10px] font-bold uppercase text-purple-700 dark:text-purple-400">Marked Review</div>
                    <div className="text-xl font-bold font-mono text-purple-600 dark:text-purple-400 mt-1">
                      {statusStats.markedOnly + statusStats.answeredAndMarked}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30">
                    <div className="text-[10px] font-bold uppercase text-rose-700 dark:text-rose-400">Not Answered</div>
                    <div className="text-xl font-bold font-mono text-rose-600 dark:text-rose-400 mt-1">
                      {statusStats.notAnsweredVisited}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Time Spent</div>
                    <div className="text-xl font-bold font-mono text-slate-700 dark:text-slate-300 mt-1">
                      {formatDuration(timeElapsed)}
                    </div>
                  </div>
                </div>

                {statusStats.totalRemaining > 0 ? (
                  <div className="flex items-start gap-3 p-3.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 rounded-xl text-amber-800 dark:text-amber-300 text-xs leading-relaxed">
                    <AlertTriangle size={18} className="text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <strong>Incomplete Mock Test:</strong> You answered <strong>{statusStats.totalAttempted}</strong> of <strong>{questions.length}</strong> questions. <strong>{statusStats.totalRemaining}</strong> questions are still unattempted.
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-3 p-3.5 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/40 rounded-xl text-emerald-800 dark:text-emerald-300 text-xs leading-relaxed">
                    <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <strong>All Complete:</strong> You have answered all {questions.length} questions in this mock exam!
                    </div>
                  </div>
                )}
              </div>

              <div className="p-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3 bg-slate-50 dark:bg-slate-800/40">
                <button
                  type="button"
                  onClick={() => setIsSubmitModalOpen(false)}
                  className="px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
                >
                  Continue Test
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsSubmitModalOpen(false);
                    onSubmitTest(timeElapsed);
                    setShowPostSubmitModal(true);
                  }}
                  className="px-5 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold uppercase tracking-wider rounded-xl shadow-lg transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Send size={14} />
                  <span>Submit Anyway</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* POST-SUBMISSION RESULTS SUMMARY MODAL */}
      <AnimatePresence>
        {showPostSubmitModal && reviewStats && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden"
            >
              <div className="p-6 bg-gradient-to-r from-cyan-600 via-indigo-600 to-purple-600 text-white relative">
                <button
                  type="button"
                  onClick={() => setShowPostSubmitModal(false)}
                  className="absolute top-4 right-4 p-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center text-amber-300 shadow-md">
                    <Trophy size={26} />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold tracking-widest text-cyan-200">
                      Exam Submitted Successfully
                    </span>
                    <h3 className="text-xl font-bold tracking-tight">
                      {testTitle || 'Competitive Mock Test'}
                    </h3>
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-6">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-800 rounded-2xl text-center">
                    <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">Score</span>
                    <div className="text-2xl font-bold font-mono text-cyan-600 dark:text-cyan-400 mt-0.5">
                      {reviewStats.scorePercentage}%
                    </div>
                  </div>

                  <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl text-center">
                    <span className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400">Rights (Correct)</span>
                    <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {reviewStats.correct}
                    </div>
                  </div>

                  <div className="p-3.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-2xl text-center">
                    <span className="text-[10px] font-bold uppercase text-rose-700 dark:text-rose-400">Wrongs (Incorrect)</span>
                    <div className="text-2xl font-bold font-mono text-rose-600 dark:text-rose-400 mt-0.5">
                      {reviewStats.incorrect}
                    </div>
                  </div>

                  <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-center">
                    <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">Skipped</span>
                    <div className="text-2xl font-bold font-mono text-slate-700 dark:text-slate-300 mt-0.5">
                      {reviewStats.skipped}
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-2 text-xs">
                  <div className="flex items-center justify-between font-mono">
                    <span className="text-slate-500">Total Questions:</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">{questions.length} questions</span>
                  </div>
                  <div className="flex items-center justify-between font-mono">
                    <span className="text-slate-500">Net Estimated Marks:</span>
                    <span className="font-bold text-cyan-600 dark:text-cyan-400">
                      {reviewStats.scoreMarks} / {questions.length * 1.0} (+1.00 for correct, -0.25 for incorrect)
                    </span>
                  </div>
                  <div className="flex items-center justify-between font-mono">
                    <span className="text-slate-500">Total Time Spent:</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">{formatDuration(timeElapsed)}</span>
                  </div>
                </div>

                <div className="p-3.5 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/40 rounded-xl text-blue-900 dark:text-blue-200 text-xs flex items-center gap-2.5">
                  <BookOpenCheck className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span>
                    You can now review every question in detail with verified solutions, right vs wrong answer badges, and option explanations.
                  </span>
                </div>
              </div>

              <div className="p-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-end gap-2.5 bg-slate-50 dark:bg-slate-800/40">
                {reviewStats.incorrect > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowPostSubmitModal(false);
                      handleReviewFilterChange('mistakes');
                    }}
                    className="w-full sm:w-auto px-4 py-2.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/50 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold uppercase tracking-wider rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <XCircle size={15} />
                    <span>Review Mistakes ({reviewStats.incorrect})</span>
                  </button>
                )}

                {onSaveToLibrary && !isSaved && !testId && (
                  <button
                    type="button"
                    onClick={onSaveToLibrary}
                    disabled={isSaving}
                    className="w-full sm:w-auto px-4 py-2.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold uppercase tracking-wider rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Save size={15} />
                    <span>{isSaving ? 'Saving...' : 'Save to Library'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setShowPostSubmitModal(false);
                    onViewAnalytics();
                  }}
                  className="w-full sm:w-auto px-4 py-2.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold uppercase tracking-wider rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <BarChart2 size={15} />
                  <span>View Analytics</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowPostSubmitModal(false);
                    setReviewFilter('all');
                  }}
                  className="w-full sm:w-auto px-5 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold uppercase tracking-wider rounded-xl shadow-md hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <BookOpenCheck size={15} />
                  <span>Review Questions & Solutions</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
