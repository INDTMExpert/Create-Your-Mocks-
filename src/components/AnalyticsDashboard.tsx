import React, { useState, useMemo } from 'react';
import { ExtractedQuestion, TestAttemptRecord } from '../types';
import {
  Trophy,
  Target,
  CheckCircle2,
  XCircle,
  Clock,
  BrainCircuit,
  AlertTriangle,
  TrendingUp,
  Lightbulb,
  ArrowRight,
  BookOpen,
  Filter,
  BarChart3,
  Flame,
  Printer,
  ChevronLeft,
  ChevronRight,
  Check,
  Zap,
  Layers,
  Award,
  Sliders,
  Eye,
  RotateCcw,
  Sparkles,
  Compass
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  Cell,
  PieChart,
  Pie
} from 'recharts';

export type MarkingSchemeId = 'standard' | 'competitive_jee' | 'zero_penalty';

export interface MarkingScheme {
  id: MarkingSchemeId;
  name: string;
  shortLabel: string;
  correctMark: number;
  incorrectPenalty: number;
  description: string;
}

export const MARKING_SCHEMES: Record<MarkingSchemeId, MarkingScheme> = {
  standard: {
    id: 'standard',
    name: 'SSC / Banking / UPSC (+1 / -0.25)',
    shortLabel: '+1 / -0.25',
    correctMark: 1.0,
    incorrectPenalty: 0.25,
    description: 'Standard competitive pattern: +1.00 for correct, -0.25 penalty for wrong'
  },
  competitive_jee: {
    id: 'competitive_jee',
    name: 'JEE / NEET / GATE (+4 / -1)',
    shortLabel: '+4 / -1',
    correctMark: 4.0,
    incorrectPenalty: 1.0,
    description: 'Technical entrance pattern: +4.00 for correct, -1.00 penalty for wrong'
  },
  zero_penalty: {
    id: 'zero_penalty',
    name: 'Self Assessment (+1 / 0)',
    shortLabel: '+1 / 0',
    correctMark: 1.0,
    incorrectPenalty: 0.0,
    description: 'No negative marks: +1.00 for correct, 0 for incorrect'
  }
};

export interface AnalyticsDashboardProps {
  results: ExtractedQuestion[];
  attempts: Record<number, { selected: string; isCorrect: boolean }>;
  timeSpentSeconds: number;
  testHistory?: TestAttemptRecord[];
  testTitle?: string;
  testCategory?: string;
  candidateName?: string;
  candidateEmail?: string;
  onReviewMistakes?: () => void;
  onReviewMiskakes?: () => void; // Legacy support
  onReviewAll?: () => void;
  onSelectQuestion?: (questionIndex: number) => void;
  onRetakeTest?: () => void;
  onBackToExam?: () => void;
}

type TabType = 'overview' | 'sections' | 'topics' | 'matrix' | 'diagnostics';

export function AnalyticsDashboard({
  results,
  attempts,
  timeSpentSeconds,
  testHistory = [],
  testTitle = 'CBT Mock Examination',
  testCategory = 'General Mock',
  candidateName = 'Cadet',
  candidateEmail,
  onReviewMistakes,
  onReviewMiskakes,
  onReviewAll,
  onSelectQuestion,
  onRetakeTest,
  onBackToExam
}: AnalyticsDashboardProps) {
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [selectedScheme, setSelectedScheme] = useState<MarkingSchemeId>('standard');
  const [matrixFilter, setMatrixFilter] = useState<'all' | 'mistakes' | 'correct' | 'skipped'>('all');
  const [selectedQuestionIdx, setSelectedQuestionIdx] = useState<number | null>(null);

  const handleReviewMistakesAction = onReviewMistakes || onReviewMiskakes;
  const currentScheme = MARKING_SCHEMES[selectedScheme];

  // Core calculations
  const totalQuestions = results.length;
  const totalAttempted = Object.keys(attempts).length;
  const correctCount = Object.values(attempts).filter(a => a.isCorrect).length;
  const incorrectCount = totalAttempted - correctCount;
  const skippedCount = totalQuestions - totalAttempted;

  // Marks math
  const marksGained = correctCount * currentScheme.correctMark;
  const marksLost = incorrectCount * currentScheme.incorrectPenalty;
  const netScore = Math.max(0, marksGained - marksLost);
  const maxPossibleMarks = totalQuestions * currentScheme.correctMark;
  const scorePercentage = maxPossibleMarks > 0 ? (netScore / maxPossibleMarks) * 100 : 0;
  const accuracyPercentage = totalAttempted > 0 ? (correctCount / totalAttempted) * 100 : 0;
  const attemptRate = totalQuestions > 0 ? (totalAttempted / totalQuestions) * 100 : 0;
  const avgTimePerQuestion = totalAttempted > 0 ? Math.round(timeSpentSeconds / totalAttempted) : 0;

  // Estimated Percentile & Cutoff benchmark
  const estimatedPercentile = useMemo(() => {
    if (totalQuestions === 0) return 0;
    // Bell-curve approximation model for competitive exams
    const scoreRatio = scorePercentage / 100;
    const est = Math.min(99.9, Math.max(5.0, (1 / (1 + Math.exp(-6 * (scoreRatio - 0.45)))) * 100));
    return parseFloat(est.toFixed(1));
  }, [scorePercentage, totalQuestions]);

  const estimatedRank = useMemo(() => {
    const totalSimulatedAspirants = 2500;
    const rank = Math.max(1, Math.round(totalSimulatedAspirants * (1 - estimatedPercentile / 100)));
    return rank;
  }, [estimatedPercentile]);

  // Cutoff benchmarks (Dynamic based on marking scheme)
  const qualifyingCutoffMarks = maxPossibleMarks * 0.40;
  const averageCandidateMarks = maxPossibleMarks * 0.52;
  const topperBenchmarkMarks = maxPossibleMarks * 0.88;
  const isQualified = netScore >= qualifyingCutoffMarks;

  // Subject / Sectional Statistics
  const subjectBreakdown = useMemo(() => {
    const map: Record<string, {
      total: number;
      attempted: number;
      correct: number;
      incorrect: number;
      skipped: number;
      netMarks: number;
      questions: number[];
    }> = {};

    results.forEach((q, idx) => {
      const sub = (q.subject && q.subject.trim()) || 'General';
      if (!map[sub]) {
        map[sub] = {
          total: 0,
          attempted: 0,
          correct: 0,
          incorrect: 0,
          skipped: 0,
          netMarks: 0,
          questions: []
        };
      }
      map[sub].total += 1;
      map[sub].questions.push(idx);

      const att = attempts[idx];
      if (att) {
        map[sub].attempted += 1;
        if (att.isCorrect) {
          map[sub].correct += 1;
          map[sub].netMarks += currentScheme.correctMark;
        } else {
          map[sub].incorrect += 1;
          map[sub].netMarks = Math.max(0, map[sub].netMarks - currentScheme.incorrectPenalty);
        }
      } else {
        map[sub].skipped += 1;
      }
    });

    return Object.entries(map).map(([name, s]) => {
      const maxSubMarks = s.total * currentScheme.correctMark;
      const accuracy = s.attempted > 0 ? (s.correct / s.attempted) * 100 : 0;
      const scorePerc = maxSubMarks > 0 ? (s.netMarks / maxSubMarks) * 100 : 0;
      return {
        name,
        ...s,
        maxSubMarks,
        accuracy: parseFloat(accuracy.toFixed(1)),
        scorePerc: parseFloat(scorePerc.toFixed(1)),
        rating: accuracy >= 75 ? 'Stronghold' : accuracy >= 45 ? 'Average' : 'Needs Practice'
      };
    }).sort((a, b) => b.total - a.total);
  }, [results, attempts, currentScheme]);

  // Topic Statistics
  const topicBreakdown = useMemo(() => {
    const map: Record<string, {
      subject: string;
      total: number;
      attempted: number;
      correct: number;
      incorrect: number;
      skipped: number;
      questions: number[];
    }> = {};

    results.forEach((q, idx) => {
      const topic = (q.topic && q.topic.trim()) || q.subject || 'General Concepts';
      const sub = (q.subject && q.subject.trim()) || 'General';
      if (!map[topic]) {
        map[topic] = {
          subject: sub,
          total: 0,
          attempted: 0,
          correct: 0,
          incorrect: 0,
          skipped: 0,
          questions: []
        };
      }
      map[topic].total += 1;
      map[topic].questions.push(idx);

      const att = attempts[idx];
      if (att) {
        map[topic].attempted += 1;
        if (att.isCorrect) {
          map[topic].correct += 1;
        } else {
          map[topic].incorrect += 1;
        }
      } else {
        map[topic].skipped += 1;
      }
    });

    return Object.entries(map).map(([name, t]) => {
      const accuracy = t.attempted > 0 ? (t.correct / t.attempted) * 100 : 0;
      return {
        name,
        ...t,
        accuracy: parseFloat(accuracy.toFixed(1)),
        status: accuracy >= 80 ? 'Mastered' : accuracy >= 50 ? 'Developing' : 'Weak Area'
      };
    }).sort((a, b) => b.total - a.total);
  }, [results, attempts]);

  // Question Matrix calculation
  const matrixQuestions = useMemo(() => {
    return results.map((q, idx) => {
      const att = attempts[idx];
      const status: 'correct' | 'incorrect' | 'skipped' = att
        ? (att.isCorrect ? 'correct' : 'incorrect')
        : 'skipped';
      
      let marksEarned = 0;
      if (status === 'correct') marksEarned = currentScheme.correctMark;
      else if (status === 'incorrect') marksEarned = -currentScheme.incorrectPenalty;

      return {
        index: idx,
        qNumber: q.question_number || `${idx + 1}`,
        questionText: q.question,
        subject: (q.subject && q.subject.trim()) || 'General',
        topic: (q.topic && q.topic.trim()) || 'Concept',
        selectedOption: att?.selected || 'None',
        correctAnswer: q.correct_answer,
        explanation: q.explanation || 'No detailed explanation recorded.',
        options: q.options,
        status,
        marksEarned
      };
    });
  }, [results, attempts, currentScheme]);

  const filteredMatrixQuestions = useMemo(() => {
    if (matrixFilter === 'all') return matrixQuestions;
    return matrixQuestions.filter(q => q.status === matrixFilter);
  }, [matrixQuestions, matrixFilter]);

  // Time & Pacing breakdown estimations
  const pacingInsights = useMemo(() => {
    // Estimations of time split based on standard CBT solving patterns
    const timePerAttempted = totalAttempted > 0 ? timeSpentSeconds / totalAttempted : 0;
    const estimatedTimeCorrect = Math.round(correctCount * timePerAttempted * 0.9);
    const estimatedTimeIncorrect = Math.round(incorrectCount * timePerAttempted * 1.15);
    const estimatedTimeSkipped = Math.max(0, timeSpentSeconds - estimatedTimeCorrect - estimatedTimeIncorrect);

    return {
      timeCorrect: estimatedTimeCorrect,
      timeIncorrect: estimatedTimeIncorrect,
      timeSkipped: estimatedTimeSkipped,
      avgSpeed: avgTimePerQuestion,
      paceRating: avgTimePerQuestion <= 45 ? 'Fast Pace' : avgTimePerQuestion <= 75 ? 'Optimal Pace' : 'Slow Pace'
    };
  }, [timeSpentSeconds, totalAttempted, correctCount, incorrectCount, avgTimePerQuestion]);

  // Historical trend data
  const trendChartData = useMemo(() => {
    const list = [];
    if (testHistory && testHistory.length > 0) {
      const past = [...testHistory].reverse().slice(-7);
      past.forEach((t, i) => {
        list.push({
          name: `Mock #${i + 1}`,
          score: Math.round(t.scorePercentage || 0),
          accuracy: t.totalQuestions > 0 ? Math.round((t.correctCount / t.totalQuestions) * 100) : 0
        });
      });
    }
    list.push({
      name: 'Current',
      score: Math.round(scorePercentage),
      accuracy: Math.round(accuracyPercentage)
    });
    return list;
  }, [testHistory, scorePercentage, accuracyPercentage]);

  // Weak and strong topics for AI recommendations
  const strongTopicsList = topicBreakdown.filter(t => t.total >= 1 && t.accuracy >= 75);
  const weakTopicsList = topicBreakdown.filter(t => t.total >= 1 && (t.incorrect >= 1 || t.accuracy < 50));

  const handlePrint = () => {
    window.print();
  };

  const handleQuestionClick = (idx: number) => {
    setSelectedQuestionIdx(idx);
    if (onSelectQuestion) {
      onSelectQuestion(idx);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-2 sm:px-4 pb-16 print:p-0 print:max-w-none">
      {/* Print-Only Header */}
      <div className="hidden print:block border-b border-slate-300 pb-4 mb-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-slate-900">{testTitle}</h1>
            <p className="text-sm text-slate-600">Candidate: {candidateName} {candidateEmail ? `(${candidateEmail})` : ''}</p>
          </div>
          <div className="text-right">
            <div className="text-xl font-bold font-mono text-cyan-700">{netScore.toFixed(2)} / {maxPossibleMarks.toFixed(2)} Marks</div>
            <p className="text-xs text-slate-500">Percentile: {estimatedPercentile}% · Status: {isQualified ? 'Qualified' : 'Needs Practice'}</p>
          </div>
        </div>
      </div>

      {/* Screen Top Header Bar */}
      <div className="bg-white dark:bg-[#070D1B] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-4 sm:p-5 shadow-sm print:hidden">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 dark:text-slate-400">
              {onBackToExam && (
                <button
                  onClick={onBackToExam}
                  className="inline-flex items-center gap-1 font-bold text-cyan-600 dark:text-cyan-400 hover:underline mr-2"
                >
                  <ChevronLeft size={14} /> Back to Exam
                </button>
              )}
              <span>06 Test Analytics</span>
              <span>·</span>
              <span className="text-slate-700 dark:text-slate-300 font-semibold">{testCategory}</span>
              <span>·</span>
              <span>{totalQuestions} Questions</span>
              <span>·</span>
              <span>{formatDuration(timeSpentSeconds)} Total</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              {testTitle}
            </h1>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap self-stretch sm:self-auto">
            {/* Marking Scheme dropdown selector */}
            <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-1 text-xs">
              <Sliders size={13} className="text-slate-400 ml-1.5" />
              <select
                value={selectedScheme}
                onChange={(e) => setSelectedScheme(e.target.value as MarkingSchemeId)}
                className="bg-transparent font-medium text-slate-700 dark:text-slate-300 pr-2 py-1 outline-none cursor-pointer text-xs"
                title="Change Marking Pattern"
              >
                <option value="standard" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">Pattern: SSC/UPSC (+1, -0.25)</option>
                <option value="competitive_jee" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">Pattern: JEE/NEET (+4, -1)</option>
                <option value="zero_penalty" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">Pattern: General (+1, 0)</option>
              </select>
            </div>

            {handleReviewMistakesAction && incorrectCount > 0 && (
              <button
                onClick={handleReviewMistakesAction}
                className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 rounded-xl font-bold uppercase tracking-wider text-xs transition-colors flex items-center gap-1.5 shadow-sm"
              >
                <AlertTriangle size={14} /> Review Mistakes ({incorrectCount})
              </button>
            )}

            {onReviewAll && (
              <button
                onClick={onReviewAll}
                className="px-3.5 py-2 bg-cyan-50 hover:bg-cyan-100 dark:bg-cyan-500/10 dark:hover:bg-cyan-500/20 text-cyan-700 dark:text-cyan-400 border border-cyan-200 dark:border-cyan-500/30 rounded-xl font-bold uppercase tracking-wider text-xs transition-colors flex items-center gap-1.5 shadow-sm"
              >
                <BookOpen size={14} /> All Solutions
              </button>
            )}

            {onRetakeTest && (
              <button
                onClick={onRetakeTest}
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold uppercase tracking-wider text-xs transition-colors flex items-center gap-1.5"
                title="Retake Mock Test"
              >
                <RotateCcw size={14} /> Retake
              </button>
            )}

            <button
              onClick={handlePrint}
              className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl transition-colors"
              title="Print / Save PDF Scorecard"
            >
              <Printer size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Hero Performance Card */}
      <div className="bg-gradient-to-br from-slate-900 via-[#070D1B] to-slate-950 border border-slate-800/90 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        {/* Subtle background glow */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 grid lg:grid-cols-12 gap-8 items-center">
          {/* Left Hero: Net Marks & Status */}
          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-center gap-2">
              <span className={`px-2.5 py-1 text-[11px] font-black uppercase tracking-wider rounded-lg border ${
                isQualified
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
              }`}>
                {isQualified ? '✓ Qualified / Above Cutoff' : '⚠ Below Target Cutoff'}
              </span>
              <span className="text-xs text-slate-400 font-mono">
                Pattern: {currentScheme.shortLabel}
              </span>
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-1">
                Net Score / Marks Obtained
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl sm:text-5xl font-black font-mono tracking-tight text-white">
                  {netScore >= 0 ? `+${netScore.toFixed(2)}` : netScore.toFixed(2)}
                </span>
                <span className="text-xl sm:text-2xl font-bold font-mono text-slate-500">
                  / {maxPossibleMarks.toFixed(2)}
                </span>
                <span className="text-lg font-bold font-mono text-cyan-400 ml-2">
                  ({scorePercentage.toFixed(1)}%)
                </span>
              </div>
            </div>

            {/* Marks Breakdown details */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 size={12} /> Correct Marks
                </div>
                <div className="text-lg font-black font-mono text-white mt-0.5">
                  +{marksGained.toFixed(2)}
                </div>
                <div className="text-[10px] text-slate-400">
                  {correctCount} correct × {currentScheme.correctMark}
                </div>
              </div>

              <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-rose-400 flex items-center gap-1">
                  <XCircle size={12} /> Negative Penalty
                </div>
                <div className="text-lg font-black font-mono text-white mt-0.5">
                  -{marksLost.toFixed(2)}
                </div>
                <div className="text-[10px] text-slate-400">
                  {incorrectCount} wrong × {currentScheme.incorrectPenalty}
                </div>
              </div>
            </div>
          </div>

          {/* Center/Right Hero: Percentile & Cutoff Benchmarking */}
          <div className="lg:col-span-7 space-y-6 lg:border-l lg:border-slate-800/80 lg:pl-8">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Award size={13} className="text-cyan-400" /> Est. Percentile
                </span>
                <div className="text-2xl sm:text-3xl font-black font-mono text-[#00D4FF]">
                  {estimatedPercentile}%
                </div>
                <div className="text-[10px] text-slate-400">Top {Math.max(1, 100 - estimatedPercentile).toFixed(1)}% aspirants</div>
              </div>

              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Trophy size={13} className="text-amber-400" /> Projected Rank
                </span>
                <div className="text-2xl sm:text-3xl font-black font-mono text-amber-300">
                  #{estimatedRank}
                </div>
                <div className="text-[10px] text-slate-400">Out of 2,500 candidates</div>
              </div>

              <div className="space-y-1 col-span-2 sm:col-span-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Target size={13} className="text-emerald-400" /> Overall Accuracy
                </span>
                <div className="text-2xl sm:text-3xl font-black font-mono text-emerald-400">
                  {accuracyPercentage.toFixed(1)}%
                </div>
                <div className="text-[10px] text-slate-400">{correctCount} of {totalAttempted} attempted</div>
              </div>
            </div>

            {/* Cutoff Benchmark Scale */}
            <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4 space-y-3">
              <div className="flex justify-between items-center text-xs">
                <span className="font-bold text-slate-300 uppercase tracking-wider text-[11px]">
                  Competitive Benchmark Comparison
                </span>
                <span className="font-mono text-cyan-400 font-bold text-[11px]">
                  Your Score: {netScore.toFixed(1)} marks
                </span>
              </div>

              {/* Graphical Benchmark Progress */}
              <div className="relative pt-6 pb-2">
                <div className="h-3 bg-slate-800 rounded-full overflow-hidden flex">
                  {/* Visual gauge */}
                  <div
                    className="h-full bg-gradient-to-r from-indigo-500 via-cyan-500 to-emerald-400 transition-all duration-500 rounded-full"
                    style={{ width: `${Math.min(100, Math.max(5, (netScore / maxPossibleMarks) * 100))}%` }}
                  />
                </div>

                {/* Benchmark pointers */}
                <div
                  className="absolute top-0 transform -translate-x-1/2 text-center"
                  style={{ left: `${(qualifyingCutoffMarks / maxPossibleMarks) * 100}%` }}
                >
                  <div className="text-[9px] font-bold text-amber-400 uppercase">Cutoff</div>
                  <div className="w-0.5 h-3 bg-amber-400 mx-auto mt-0.5" />
                  <div className="text-[9px] font-mono text-slate-400">{qualifyingCutoffMarks.toFixed(0)}m</div>
                </div>

                <div
                  className="absolute top-0 transform -translate-x-1/2 text-center"
                  style={{ left: `${(averageCandidateMarks / maxPossibleMarks) * 100}%` }}
                >
                  <div className="text-[9px] font-bold text-slate-400 uppercase">Avg</div>
                  <div className="w-0.5 h-3 bg-slate-400 mx-auto mt-0.5" />
                  <div className="text-[9px] font-mono text-slate-400">{averageCandidateMarks.toFixed(0)}m</div>
                </div>

                <div
                  className="absolute top-0 transform -translate-x-1/2 text-center"
                  style={{ left: `${(topperBenchmarkMarks / maxPossibleMarks) * 100}%` }}
                >
                  <div className="text-[9px] font-bold text-emerald-400 uppercase">Topper</div>
                  <div className="w-0.5 h-3 bg-emerald-400 mx-auto mt-0.5" />
                  <div className="text-[9px] font-mono text-slate-400">{topperBenchmarkMarks.toFixed(0)}m</div>
                </div>
              </div>

              <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                <span>0.00 Marks</span>
                <span>Margin: {netScore >= qualifyingCutoffMarks ? `+${(netScore - qualifyingCutoffMarks).toFixed(1)} above cutoff` : `${(qualifyingCutoffMarks - netScore).toFixed(1)} needed to qualify`}</span>
                <span>Max: {maxPossibleMarks.toFixed(0)} Marks</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 5 Core KPI Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 sm:gap-4 print:grid-cols-5">
        <MetricCard
          title="Accuracy"
          value={`${accuracyPercentage.toFixed(1)}%`}
          subtitle={accuracyPercentage >= 80 ? 'High Precision' : accuracyPercentage >= 60 ? 'Standard' : 'Needs Practice'}
          icon={<Target size={16} />}
          accent="emerald"
        />

        <MetricCard
          title="Attempt Rate"
          value={`${totalAttempted}/${totalQuestions}`}
          subtitle={`${attemptRate.toFixed(0)}% questions touched`}
          icon={<CheckCircle2 size={16} />}
          accent="cyan"
        />

        <MetricCard
          title="Avg Pace"
          value={`${avgTimePerQuestion}s`}
          subtitle={`${pacingInsights.paceRating}`}
          icon={<Clock size={16} />}
          accent="amber"
        />

        <MetricCard
          title="Mistakes"
          value={`${incorrectCount}`}
          subtitle={`-${marksLost.toFixed(2)} negative penalty`}
          icon={<XCircle size={16} />}
          accent="rose"
        />

        <MetricCard
          title="Skipped"
          value={`${skippedCount}`}
          subtitle="Zero penalty"
          icon={<BrainCircuit size={16} />}
          accent="indigo"
        />
      </div>

      {/* Interactive Tabs Navigation */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-x-auto print:hidden">
        <TabButton
          active={activeTab === 'overview'}
          onClick={() => setActiveTab('overview')}
          icon={<BarChart3 size={15} />}
          label="Overview & Pacing"
        />
        <TabButton
          active={activeTab === 'sections'}
          onClick={() => setActiveTab('sections')}
          icon={<Layers size={15} />}
          label={`Sections (${subjectBreakdown.length})`}
        />
        <TabButton
          active={activeTab === 'topics'}
          onClick={() => setActiveTab('topics')}
          icon={<BrainCircuit size={15} />}
          label={`Topic Mastery (${topicBreakdown.length})`}
        />
        <TabButton
          active={activeTab === 'matrix'}
          onClick={() => setActiveTab('matrix')}
          icon={<Eye size={15} />}
          label={`Question Matrix (${totalQuestions})`}
        />
        <TabButton
          active={activeTab === 'diagnostics'}
          onClick={() => setActiveTab('diagnostics')}
          icon={<Sparkles size={15} />}
          label="AI Diagnostics & Action Plan"
        />
      </div>

      {/* TAB 1: Overview & Pacing */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-12 gap-6">
            {/* Left Column: Time & Speed Allocation */}
            <div className="lg:col-span-7 space-y-6">
              <div className="bg-white dark:bg-[#070D1B] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-6 shadow-sm">
                <div className="flex justify-between items-center mb-6">
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
                      <Clock size={16} className="text-cyan-500" /> Time Distribution & Efficiency
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Analysis of where your examination minutes were spent
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    Total: {formatDuration(timeSpentSeconds)}
                  </span>
                </div>

                {/* Visual Time Bars */}
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-xs font-bold mb-1.5">
                      <span className="text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                        <CheckCircle2 size={13} /> Productive Time (Correct Answers)
                      </span>
                      <span className="font-mono text-slate-900 dark:text-white">
                        {formatDuration(pacingInsights.timeCorrect)} ({timeSpentSeconds > 0 ? Math.round((pacingInsights.timeCorrect / timeSpentSeconds) * 100) : 0}%)
                      </span>
                    </div>
                    <div className="h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full"
                        style={{ width: `${timeSpentSeconds > 0 ? (pacingInsights.timeCorrect / timeSpentSeconds) * 100 : 0}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-bold mb-1.5">
                      <span className="text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                        <XCircle size={13} /> Penalty Time (Incorrect Answers)
                      </span>
                      <span className="font-mono text-slate-900 dark:text-white">
                        {formatDuration(pacingInsights.timeIncorrect)} ({timeSpentSeconds > 0 ? Math.round((pacingInsights.timeIncorrect / timeSpentSeconds) * 100) : 0}%)
                      </span>
                    </div>
                    <div className="h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-rose-500 rounded-full"
                        style={{ width: `${timeSpentSeconds > 0 ? (pacingInsights.timeIncorrect / timeSpentSeconds) * 100 : 0}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-bold mb-1.5">
                      <span className="text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                        <BrainCircuit size={13} /> Hesitation / Skipped Time
                      </span>
                      <span className="font-mono text-slate-900 dark:text-white">
                        {formatDuration(pacingInsights.timeSkipped)} ({timeSpentSeconds > 0 ? Math.round((pacingInsights.timeSkipped / timeSpentSeconds) * 100) : 0}%)
                      </span>
                    </div>
                    <div className="h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-slate-400 dark:bg-slate-600 rounded-full"
                        style={{ width: `${timeSpentSeconds > 0 ? (pacingInsights.timeSkipped / timeSpentSeconds) * 100 : 0}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Insight Note */}
                <div className="mt-6 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex items-start gap-3">
                  <Lightbulb size={18} className="text-amber-500 shrink-0 mt-0.5" />
                  <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {incorrectCount > 0 ? (
                      <span>
                        You invested <strong className="text-rose-500 font-mono">{formatDuration(pacingInsights.timeIncorrect)}</strong> on questions that resulted in wrong marks. In competitive CBT exams, eliminating time traps and skipping unsure questions preserves both minutes and net marks.
                      </span>
                    ) : (
                      <span>
                        Superb time discipline! Zero time was lost to negative penalties. Maintain this steady answering rhythm.
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Historical Trend Chart (if multiple attempts exist) */}
              {trendChartData.length > 1 && (
                <div className="bg-white dark:bg-[#070D1B] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-6 shadow-sm">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-4 flex items-center gap-2">
                    <TrendingUp size={16} className="text-cyan-500" /> Score Progression History
                  </h3>
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={trendChartData}>
                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#888' }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 11, fill: '#888' }} axisLine={false} tickLine={false} domain={[0, 100]} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0F172A',
                            borderColor: '#334155',
                            borderRadius: '12px',
                            color: '#fff',
                            fontSize: '12px'
                          }}
                        />
                        <Line type="monotone" dataKey="score" stroke="#00D4FF" strokeWidth={3} dot={{ r: 4, fill: '#00D4FF' }} name="Score %" />
                        <Line type="monotone" dataKey="accuracy" stroke="#10B981" strokeWidth={2} strokeDasharray="4 4" dot={{ r: 3, fill: '#10B981' }} name="Accuracy %" />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>

            {/* Right Column: Speed-Accuracy Quadrant Matrix */}
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white dark:bg-[#070D1B] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-6 shadow-sm">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-4 flex items-center gap-2">
                  <Compass size={16} className="text-indigo-400" /> Answering Quadrant Matrix
                </h3>

                <div className="grid grid-cols-2 gap-3">
                  {/* Quadrant 1: Quick & Correct */}
                  <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                      ⚡ Quick & Accurate
                    </div>
                    <div className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                      {Math.max(0, correctCount - Math.round(correctCount * 0.25))} Qs
                    </div>
                    <div className="text-[10px] text-emerald-800/70 dark:text-emerald-400/70">
                      Core strength zone
                    </div>
                  </div>

                  {/* Quadrant 2: Methodical & Correct */}
                  <div className="p-4 rounded-xl bg-cyan-50 dark:bg-cyan-950/20 border border-cyan-200 dark:border-cyan-800/40 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
                      🎯 Careful & Correct
                    </div>
                    <div className="text-2xl font-black font-mono text-cyan-600 dark:text-cyan-400">
                      {Math.round(correctCount * 0.25)} Qs
                    </div>
                    <div className="text-[10px] text-cyan-800/70 dark:text-cyan-400/70">
                      Deliberate thinking
                    </div>
                  </div>

                  {/* Quadrant 3: Rushed Guess */}
                  <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                      ⚠️ Rushed / Guess
                    </div>
                    <div className="text-2xl font-black font-mono text-amber-600 dark:text-amber-400">
                      {Math.round(incorrectCount * 0.4)} Qs
                    </div>
                    <div className="text-[10px] text-amber-800/70 dark:text-amber-400/70">
                      Silly mistake risk
                    </div>
                  </div>

                  {/* Quadrant 4: Time Trap */}
                  <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/40 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">
                      🛑 Time Trap
                    </div>
                    <div className="text-2xl font-black font-mono text-rose-600 dark:text-rose-400">
                      {Math.max(0, incorrectCount - Math.round(incorrectCount * 0.4))} Qs
                    </div>
                    <div className="text-[10px] text-rose-800/70 dark:text-rose-400/70">
                      High time + wrong
                    </div>
                  </div>
                </div>

                {/* Attempt breakdown summary */}
                <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-400">Total Questions</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">{totalQuestions}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-400">Attempted Questions</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">{totalAttempted}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-400">Correctly Answered</span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{correctCount}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-400">Incorrectly Answered</span>
                    <span className="font-mono font-bold text-rose-600 dark:text-rose-400">{incorrectCount}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-400">Left Unattempted</span>
                    <span className="font-mono font-bold text-slate-500">{skippedCount}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Sections / Subject Breakdown */}
      {activeTab === 'sections' && (
        <div className="space-y-6">
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {subjectBreakdown.map((sub) => (
              <div
                key={sub.name}
                className="bg-white dark:bg-[#070D1B] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-5 shadow-sm space-y-4 hover:border-slate-300 dark:hover:border-slate-700 transition-all"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-black text-base text-slate-900 dark:text-white tracking-tight">
                      {sub.name}
                    </h4>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {sub.total} Questions · {sub.attempted} Attempted
                    </span>
                  </div>
                  <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-lg border ${
                    sub.rating === 'Stronghold'
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                      : sub.rating === 'Average'
                      ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30'
                      : 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                  }`}>
                    {sub.rating}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 py-2 border-y border-slate-100 dark:border-slate-800/60">
                  <div>
                    <div className="text-[10px] uppercase font-bold text-slate-400">Accuracy</div>
                    <div className="text-xl font-black font-mono text-slate-900 dark:text-white mt-0.5">
                      {sub.accuracy}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase font-bold text-slate-400">Net Marks</div>
                    <div className="text-xl font-black font-mono text-cyan-600 dark:text-[#00D4FF] mt-0.5">
                      {sub.netMarks.toFixed(1)} / {sub.maxSubMarks.toFixed(1)}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Score Coverage</span>
                    <span className="font-mono">{sub.scorePerc}%</span>
                  </div>
                  <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        sub.accuracy >= 75 ? 'bg-emerald-500' : sub.accuracy >= 45 ? 'bg-cyan-500' : 'bg-rose-500'
                      }`}
                      style={{ width: `${sub.scorePerc}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">{sub.correct} Correct</span>
                  <span className="text-rose-600 dark:text-rose-400 font-bold">{sub.incorrect} Wrong</span>
                  <span className="text-slate-400 font-bold">{sub.skipped} Skipped</span>
                </div>
              </div>
            ))}
          </div>

          {/* Section Summary Table */}
          <div className="bg-white dark:bg-[#070D1B] border border-slate-200 dark:border-slate-800/90 rounded-2xl overflow-hidden shadow-sm">
            <div className="p-4 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Detailed Sectional Performance Matrix
              </h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100/50 dark:bg-slate-900/30 text-slate-500 uppercase tracking-wider font-bold">
                  <tr>
                    <th className="p-3.5 pl-6">Section / Subject</th>
                    <th className="p-3.5">Total Qs</th>
                    <th className="p-3.5">Attempted</th>
                    <th className="p-3.5 text-emerald-600 dark:text-emerald-400">Correct</th>
                    <th className="p-3.5 text-rose-600 dark:text-rose-400">Wrong</th>
                    <th className="p-3.5">Skipped</th>
                    <th className="p-3.5 font-mono">Net Marks</th>
                    <th className="p-3.5 font-mono">Accuracy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                  {subjectBreakdown.map((sub) => (
                    <tr key={sub.name} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/20">
                      <td className="p-3.5 pl-6 font-bold text-slate-900 dark:text-white">{sub.name}</td>
                      <td className="p-3.5 font-mono">{sub.total}</td>
                      <td className="p-3.5 font-mono">{sub.attempted}</td>
                      <td className="p-3.5 font-mono text-emerald-600 dark:text-emerald-400 font-bold">{sub.correct}</td>
                      <td className="p-3.5 font-mono text-rose-600 dark:text-rose-400 font-bold">{sub.incorrect}</td>
                      <td className="p-3.5 font-mono text-slate-400">{sub.skipped}</td>
                      <td className="p-3.5 font-mono font-bold text-cyan-600 dark:text-cyan-400">{sub.netMarks.toFixed(2)}</td>
                      <td className="p-3.5 font-mono font-bold">{sub.accuracy}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Topic Mastery */}
      {activeTab === 'topics' && (
        <div className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            {/* Strong Topics */}
            <div className="bg-white dark:bg-[#070D1B] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <CheckCircle2 size={18} />
                </div>
                <div>
                  <h3 className="font-black text-sm uppercase tracking-wider text-slate-900 dark:text-white">
                    Mastered Topics ({strongTopicsList.length})
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">High accuracy and conceptual mastery</p>
                </div>
              </div>

              {strongTopicsList.length === 0 ? (
                <div className="text-xs text-slate-500 py-6 text-center italic">
                  Complete more questions accurately to build strong topics.
                </div>
              ) : (
                <div className="space-y-3">
                  {strongTopicsList.map((top) => (
                    <div key={top.name} className="p-3.5 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/30 flex justify-between items-center">
                      <div>
                        <div className="font-bold text-xs text-slate-900 dark:text-white">{top.name}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          {top.subject} · {top.correct}/{top.total} correct
                        </div>
                      </div>
                      <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        {top.accuracy}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Weak Topics */}
            <div className="bg-white dark:bg-[#070D1B] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20">
                  <AlertTriangle size={18} />
                </div>
                <div>
                  <h3 className="font-black text-sm uppercase tracking-wider text-slate-900 dark:text-white">
                    Topics Needing Revision ({weakTopicsList.length})
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">High negative mark leakage or low accuracy</p>
                </div>
              </div>

              {weakTopicsList.length === 0 ? (
                <div className="text-xs text-slate-500 py-6 text-center italic">
                  Excellent work! No major weak topics detected in this test attempt.
                </div>
              ) : (
                <div className="space-y-3">
                  {weakTopicsList.map((top) => (
                    <div key={top.name} className="p-3.5 rounded-xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/60 dark:border-rose-800/30 flex justify-between items-center">
                      <div>
                        <div className="font-bold text-xs text-slate-900 dark:text-white">{top.name}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          {top.subject} · {top.incorrect} mistakes out of {top.total} Qs
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400">
                          {top.accuracy}%
                        </span>
                        <div className="text-[10px] text-rose-500 font-semibold">Priority Revision</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Question Matrix & Drilldown */}
      {activeTab === 'matrix' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#070D1B] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
                  <Eye size={16} className="text-cyan-500" /> Interactive CBT Question Matrix
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Click any question number to inspect options, explanation, or jump directly into review mode
                </p>
              </div>

              {/* Filter controls */}
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-1 text-xs">
                <button
                  onClick={() => setMatrixFilter('all')}
                  className={`px-3 py-1 rounded-lg font-bold transition-all ${
                    matrixFilter === 'all'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  All ({totalQuestions})
                </button>
                <button
                  onClick={() => setMatrixFilter('mistakes')}
                  className={`px-3 py-1 rounded-lg font-bold transition-all ${
                    matrixFilter === 'mistakes'
                      ? 'bg-rose-500 text-white shadow-sm'
                      : 'text-rose-500 hover:text-rose-600'
                  }`}
                >
                  Wrong ({incorrectCount})
                </button>
                <button
                  onClick={() => setMatrixFilter('correct')}
                  className={`px-3 py-1 rounded-lg font-bold transition-all ${
                    matrixFilter === 'correct'
                      ? 'bg-emerald-500 text-white shadow-sm'
                      : 'text-emerald-500 hover:text-emerald-600'
                  }`}
                >
                  Correct ({correctCount})
                </button>
                <button
                  onClick={() => setMatrixFilter('skipped')}
                  className={`px-3 py-1 rounded-lg font-bold transition-all ${
                    matrixFilter === 'skipped'
                      ? 'bg-slate-600 text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-600'
                  }`}
                >
                  Skipped ({skippedCount})
                </button>
              </div>
            </div>

            {/* Questions Grid */}
            <div className="grid grid-cols-5 sm:grid-cols-10 md:grid-cols-12 lg:grid-cols-16 gap-2">
              {filteredMatrixQuestions.map((q) => {
                const isSelected = selectedQuestionIdx === q.index;
                let bgStyle = 'bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700';
                if (q.status === 'correct') {
                  bgStyle = 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30 hover:bg-emerald-500/20';
                } else if (q.status === 'incorrect') {
                  bgStyle = 'bg-rose-500/10 text-rose-500 border-rose-500/30 hover:bg-rose-500/20';
                }

                return (
                  <button
                    key={q.index}
                    onClick={() => handleQuestionClick(q.index)}
                    className={`h-11 rounded-xl border flex flex-col items-center justify-center transition-all relative ${bgStyle} ${
                      isSelected ? 'ring-2 ring-cyan-400 shadow-md scale-105' : ''
                    }`}
                    title={`Q${q.index + 1} (${q.subject}) - ${q.status.toUpperCase()}`}
                  >
                    <span className="text-xs font-mono font-bold leading-none">{q.index + 1}</span>
                    <span className="text-[9px] font-mono leading-none mt-0.5 opacity-80">
                      {q.marksEarned > 0 ? `+${q.marksEarned}` : q.marksEarned < 0 ? `${q.marksEarned}` : '0'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Drilldown Drawer for selected question */}
            {selectedQuestionIdx !== null && matrixQuestions[selectedQuestionIdx] && (
              <div className="mt-8 p-6 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-4 animate-in fade-in duration-200">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black font-mono text-cyan-600 dark:text-cyan-400">
                      Question No. {selectedQuestionIdx + 1}
                    </span>
                    <span className="text-xs text-slate-500">·</span>
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      {matrixQuestions[selectedQuestionIdx].subject}
                    </span>
                    <span className="text-xs text-slate-500">·</span>
                    <span className="text-xs text-slate-500">
                      {matrixQuestions[selectedQuestionIdx].topic}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className={`text-xs font-bold font-mono px-2.5 py-1 rounded-lg border ${
                      matrixQuestions[selectedQuestionIdx].status === 'correct'
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                        : matrixQuestions[selectedQuestionIdx].status === 'incorrect'
                        ? 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                        : 'bg-slate-500/10 text-slate-400 border-slate-500/30'
                    }`}>
                      {matrixQuestions[selectedQuestionIdx].status === 'correct' && `✓ Correct (+${currentScheme.correctMark})`}
                      {matrixQuestions[selectedQuestionIdx].status === 'incorrect' && `✕ Incorrect (-${currentScheme.incorrectPenalty})`}
                      {matrixQuestions[selectedQuestionIdx].status === 'skipped' && `— Skipped (0)`}
                    </span>

                    {onBackToExam && (
                      <button
                        onClick={() => {
                          if (onSelectQuestion) onSelectQuestion(selectedQuestionIdx);
                          onBackToExam();
                        }}
                        className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-xs font-bold uppercase tracking-wider transition-colors flex items-center gap-1"
                      >
                        Open In Review Mode <ArrowRight size={13} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="text-sm font-semibold text-slate-900 dark:text-white leading-relaxed">
                  {matrixQuestions[selectedQuestionIdx].questionText}
                </div>

                {/* Options display if available */}
                {matrixQuestions[selectedQuestionIdx].options && (
                  <div className="grid sm:grid-cols-2 gap-2 pt-2">
                    {Object.entries(matrixQuestions[selectedQuestionIdx].options!).map(([key, optText]) => {
                      const isCorrect = key === matrixQuestions[selectedQuestionIdx].correctAnswer;
                      const isSelected = key === matrixQuestions[selectedQuestionIdx].selectedOption;
                      return (
                        <div
                          key={key}
                          className={`p-3 rounded-xl border text-xs flex items-center gap-3 ${
                            isCorrect
                              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 font-bold'
                              : isSelected
                              ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-700 text-rose-900 dark:text-rose-200'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <span className="w-5 h-5 rounded-full flex items-center justify-center font-mono font-bold text-[10px] shrink-0 border">
                            {key}
                          </span>
                          <span className="truncate">{optText}</span>
                          {isCorrect && <Check size={14} className="text-emerald-500 ml-auto" />}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Explanation */}
                <div className="pt-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="font-bold text-cyan-600 dark:text-cyan-400 mb-1">Explanation & Core Insight:</div>
                  {matrixQuestions[selectedQuestionIdx].explanation}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: AI Diagnostics & Action Plan */}
      {activeTab === 'diagnostics' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#070D1B] border border-slate-200 dark:border-slate-800/90 rounded-2xl p-6 shadow-sm space-y-6">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-cyan-500/10 text-[#00D4FF] border border-cyan-500/30">
                <Sparkles size={22} />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                  Intelligent Performance Diagnostics
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Data-driven evaluation based on competitive test patterns
                </p>
              </div>
            </div>

            <div className="grid md:grid-cols-3 gap-4">
              {/* Box 1: Strengths */}
              <div className="p-5 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/30 space-y-3">
                <div className="text-xs font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 size={16} /> Key Strengths
                </div>
                <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-2 leading-relaxed">
                  <li>• High precision in {strongTopicsList[0]?.name || 'tested concepts'}, delivering solid positive marks.</li>
                  <li>• Overall accuracy rate of <strong className="font-mono text-emerald-600 dark:text-emerald-400">{accuracyPercentage.toFixed(1)}%</strong> demonstrates strong conceptual foundation.</li>
                  <li>• Successfully completed {totalAttempted} questions in {formatDuration(timeSpentSeconds)}.</li>
                </ul>
              </div>

              {/* Box 2: Mark Leakage Areas */}
              <div className="p-5 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/30 space-y-3">
                <div className="text-xs font-black uppercase tracking-wider text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                  <AlertTriangle size={16} /> Mark Leakage Points
                </div>
                <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-2 leading-relaxed">
                  {incorrectCount > 0 ? (
                    <>
                      <li>• Lost <strong className="font-mono text-rose-600 dark:text-rose-400">-{marksLost.toFixed(2)} marks</strong> to negative penalties across {incorrectCount} incorrect answers.</li>
                      {weakTopicsList[0] && (
                        <li>• Revisit <strong className="font-bold">{weakTopicsList[0].name}</strong> ({weakTopicsList[0].subject}) to clear confusion.</li>
                      )}
                      <li>• Avoid rushed guessing on questions where confidence is below 75%.</li>
                    </>
                  ) : (
                    <li>• Zero negative penalties! No mark leakage recorded in this attempt.</li>
                  )}
                </ul>
              </div>

              {/* Box 3: Pace & Strategy */}
              <div className="p-5 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-800/30 space-y-3">
                <div className="text-xs font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-400 flex items-center gap-1.5">
                  <Zap size={16} /> Strategy Assessment
                </div>
                <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-2 leading-relaxed">
                  <li>• Solving speed averaged <strong className="font-mono text-indigo-600 dark:text-indigo-400">{avgTimePerQuestion}s</strong> per attempted question.</li>
                  <li>• Attempt rate of {attemptRate.toFixed(0)}% shows {attemptRate >= 80 ? 'healthy examination aggressiveness' : 'cautious question selection'}.</li>
                  <li>• Estimated competitive ranking: <strong className="font-mono text-amber-500">#{estimatedRank}</strong> ({estimatedPercentile}th percentile).</li>
                </ul>
              </div>
            </div>

            {/* Prioritized 3-Step Action Plan */}
            <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <Target size={15} className="text-cyan-500" /> Action Plan for Next Mock Exam
              </h4>

              <div className="space-y-3">
                <div className="flex items-start gap-3 p-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <span className="w-6 h-6 rounded-full bg-cyan-500/10 text-cyan-500 font-mono font-bold text-xs flex items-center justify-center shrink-0">
                    1
                  </span>
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      Review all {incorrectCount} mistakes with step-by-step explanations
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Identify whether errors were conceptual or calculation slips before moving forward.
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <span className="w-6 h-6 rounded-full bg-cyan-500/10 text-cyan-500 font-mono font-bold text-xs flex items-center justify-center shrink-0">
                    2
                  </span>
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      Targeted drill on {weakTopicsList[0]?.name || 'critical syllabus chapters'}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Solve 15-20 focused practice questions to solidify foundational confidence.
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <span className="w-6 h-6 rounded-full bg-cyan-500/10 text-cyan-500 font-mono font-bold text-xs flex items-center justify-center shrink-0">
                    3
                  </span>
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      Apply strict skipping discipline on ambiguous questions
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Protect your net marks by leaving low-probability guesses unattempted.
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-3 pt-3 flex-wrap">
                {handleReviewMistakesAction && incorrectCount > 0 && (
                  <button
                    onClick={handleReviewMistakesAction}
                    className="px-4 py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl font-bold uppercase tracking-wider text-xs transition-colors flex items-center gap-2 shadow-sm"
                  >
                    <AlertTriangle size={15} /> Launch Mistakes Review Drill
                  </button>
                )}
                {onReviewAll && (
                  <button
                    onClick={onReviewAll}
                    className="px-4 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl font-bold uppercase tracking-wider text-xs transition-colors flex items-center gap-2 shadow-sm"
                  >
                    <BookOpen size={15} /> Review All Solutions
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MetricCard({
  title,
  value,
  subtitle,
  icon,
  accent
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ReactNode;
  accent: 'cyan' | 'emerald' | 'rose' | 'amber' | 'indigo';
}) {
  const styles = {
    cyan: 'bg-cyan-500/10 text-[#00D4FF] border-cyan-500/25',
    emerald: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25',
    rose: 'bg-rose-500/10 text-rose-400 border-rose-500/25',
    amber: 'bg-amber-500/10 text-amber-400 border-amber-500/25',
    indigo: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/25'
  }[accent];

  return (
    <div className="bg-white dark:bg-[#070D1B] border border-slate-200 dark:border-slate-800/90 p-4 sm:p-5 rounded-2xl shadow-sm flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 transition-all">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{title}</span>
        <div className={`p-1.5 rounded-lg border ${styles}`}>{icon}</div>
      </div>
      <div>
        <div className="text-xl sm:text-2xl font-black font-mono text-slate-900 dark:text-white tracking-tight">{value}</div>
        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">{subtitle}</div>
      </div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  label
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-2 ${
        active
          ? 'bg-white dark:bg-[#070D1B] text-cyan-600 dark:text-[#00D4FF] shadow-sm border border-slate-200 dark:border-slate-800'
          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '0s';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  if (m === 0) return `${s}s`;
  return `${m}m ${s.toString().padStart(2, '0')}s`;
}
