import React, { useEffect, useState, useMemo } from 'react';
import { User } from 'firebase/auth';
import { getUserProfile, getTestAttempts, updateUserTargetExam } from '../firebase';
import { UserProfile, TestAttemptRecord } from '../types';
import {
  Loader2,
  Award,
  BookOpen,
  Target,
  Zap,
  Clock,
  TrendingUp,
  Flame,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Calendar,
  Sparkles,
  BarChart3,
  ChevronRight,
  Edit3,
  Check,
  X,
  FileText,
  Activity,
  Layers,
  Star,
  BrainCircuit,
  PieChart as PieChartIcon
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  Cell
} from 'recharts';

interface ProfileViewProps {
  user: User;
  onNavigateTests?: () => void;
  onNavigateScanner?: () => void;
  onNavigateNotes?: () => void;
}

export function ProfileView({ user, onNavigateTests, onNavigateScanner, onNavigateNotes }: ProfileViewProps) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [attempts, setAttempts] = useState<TestAttemptRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditingExam, setIsEditingExam] = useState(false);
  const [examInput, setExamInput] = useState('');
  const [isSavingExam, setIsSavingExam] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'analytics' | 'history'>('overview');

  useEffect(() => {
    async function loadData() {
      try {
        const [profData, attemptsData] = await Promise.all([
          getUserProfile(user.uid, user.displayName || user.email?.split('@')[0] || 'Student'),
          getTestAttempts(user.uid)
        ]);
        setProfile(profData);
        setAttempts(attemptsData);
        setExamInput(profData?.targetExam || '');
      } catch (err) {
        console.error('Failed to load profile data:', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, [user]);

  const handleSaveExam = async () => {
    if (!profile) return;
    setIsSavingExam(true);
    try {
      await updateUserTargetExam(user.uid, examInput.trim());
      setProfile(prev => prev ? { ...prev, targetExam: examInput.trim() } : null);
      setIsEditingExam(false);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSavingExam(false);
    }
  };

  // Comprehensive analytics calculations
  const stats = useMemo(() => {
    const totalTests = profile?.totalMockTests || attempts.length;
    const totalQuestions = profile?.totalQuestionsSolved || 0;
    const correctQuestions = profile?.correctQuestionsTotal || 0;
    const accuracy = totalQuestions > 0 ? Math.round((correctQuestions / totalQuestions) * 100) : 0;
    
    // Total time spent across all attempts
    const totalTimeSec = attempts.reduce((acc, att) => acc + (att.totalTimeSeconds || 0), 0);
    const avgScore = attempts.length > 0 
      ? Math.round(attempts.reduce((acc, att) => acc + (att.scorePercentage || 0), 0) / attempts.length)
      : 0;
    const bestScore = attempts.length > 0
      ? Math.round(Math.max(...attempts.map(a => a.scorePercentage || 0)))
      : 0;

    // Subject breakdown
    const subjectStats: Record<string, { correct: number; total: number; tests: number }> = {};
    attempts.forEach(att => {
      if (att.subjectScores) {
        Object.entries(att.subjectScores).forEach(([sub, sc]) => {
          if (!subjectStats[sub]) subjectStats[sub] = { correct: 0, total: 0, tests: 0 };
          subjectStats[sub].correct += sc.correct || 0;
          subjectStats[sub].total += sc.total || 0;
          subjectStats[sub].tests += 1;
        });
      }
    });

    const subjectBreakdown = Object.entries(subjectStats)
      .map(([name, s]) => ({
        name,
        total: s.total,
        correct: s.correct,
        accuracy: s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0,
        tests: s.tests
      }))
      .sort((a, b) => b.total - a.total);

    const strongestSubject = subjectBreakdown.length > 0 
      ? [...subjectBreakdown].sort((a, b) => b.accuracy - a.accuracy)[0]
      : null;

    const weakestSubject = subjectBreakdown.length > 0 && subjectBreakdown.length > 1
      ? [...subjectBreakdown].sort((a, b) => a.accuracy - b.accuracy)[0]
      : null;

    // Timeline chart data (chronological)
    const timelineData = [...attempts]
      .reverse()
      .slice(-12)
      .map((att, index) => {
        const dateObj = att.createdAt?.toDate ? att.createdAt.toDate() : new Date(att.startTime || Date.now());
        const formattedDate = dateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        return {
          id: att.id || `${index}`,
          name: att.title ? (att.title.length > 14 ? att.title.slice(0, 12) + '...' : att.title) : `Mock #${index + 1}`,
          fullTitle: att.title || `Mock Test #${index + 1}`,
          date: formattedDate,
          score: Math.round(att.scorePercentage || 0),
          correct: att.correctCount,
          total: att.totalQuestions
        };
      });

    return {
      totalTests,
      totalQuestions,
      correctQuestions,
      accuracy,
      totalTimeSec,
      avgScore,
      bestScore,
      subjectBreakdown,
      strongestSubject,
      weakestSubject,
      timelineData
    };
  }, [profile, attempts]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <div className="relative">
          <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center animate-pulse">
            <Loader2 size={32} className="animate-spin text-[#00D4FF]" />
          </div>
          <div className="absolute -inset-1 rounded-2xl bg-cyan-500/20 blur-md -z-10" />
        </div>
        <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mt-5">
          Loading Student Profile...
        </p>
      </div>
    );
  }

  if (!profile) return null;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* 1. Profile Header Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-[#070D1B] border border-cyan-500/20 p-6 md:p-8 shadow-[0_8px_32px_rgba(0,0,0,0.5)]">
        {/* Glow ambient background accents */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="absolute bottom-0 left-1/3 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl pointer-events-none -mb-20" />
        
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          {/* User info & avatar */}
          <div className="flex items-center gap-5">
            <div className="relative group shrink-0">
              <div className="w-20 h-20 md:w-24 md:h-24 rounded-2xl overflow-hidden ring-2 ring-cyan-400/60 shadow-[0_0_25px_rgba(0,212,255,0.35)] bg-[#0B152A] flex items-center justify-center">
                {user.photoURL ? (
                  <img src={user.photoURL} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-cyan-600 to-blue-700 flex items-center justify-center text-white text-3xl font-extrabold uppercase">
                    {user.displayName?.charAt(0) || user.email?.charAt(0) || 'U'}
                  </div>
                )}
              </div>
              <div className="absolute -bottom-1.5 -right-1.5 bg-gradient-to-r from-emerald-500 to-teal-400 text-white p-1 rounded-lg border-2 border-[#070D1B] shadow-sm" title="Active Account">
                <CheckCircle2 size={14} className="text-white" />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
                  {user.displayName || 'Prep Cadet'}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  Cadet Level {Math.max(1, Math.floor(stats.totalQuestions / 50) + 1)}
                </span>
              </div>
              <p className="text-xs md:text-sm text-slate-400">{user.email}</p>

              {/* Target Exam badge with inline editing */}
              <div className="pt-1 flex items-center gap-2 flex-wrap">
                {isEditingExam ? (
                  <div className="flex items-center gap-1.5 bg-[#0B152A] border border-cyan-500/40 rounded-xl px-2 py-1">
                    <input
                      type="text"
                      value={examInput}
                      onChange={(e) => setExamInput(e.target.value)}
                      placeholder="e.g. UPSC, JEE, NEET, SSC"
                      className="bg-transparent text-xs text-white placeholder-slate-500 outline-none w-36 sm:w-44 px-1"
                      autoFocus
                    />
                    <button
                      onClick={handleSaveExam}
                      disabled={isSavingExam}
                      className="p-1 rounded-lg bg-cyan-500 text-black hover:bg-cyan-400 transition-colors"
                      title="Save"
                    >
                      {isSavingExam ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                    </button>
                    <button
                      onClick={() => {
                        setExamInput(profile.targetExam || '');
                        setIsEditingExam(false);
                      }}
                      className="p-1 rounded-lg bg-slate-800 text-slate-400 hover:text-white transition-colors"
                      title="Cancel"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setIsEditingExam(true)}
                    className="group inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-purple-500/15 border border-purple-500/30 text-purple-300 text-xs font-bold hover:bg-purple-500/25 transition-all"
                  >
                    <Target size={13} className="text-purple-400" />
                    <span>Target Exam: {profile.targetExam || 'Set Target Exam'}</span>
                    <Edit3 size={11} className="opacity-0 group-hover:opacity-100 transition-opacity ml-0.5" />
                  </button>
                )}

                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold">
                  <Flame size={13} className="text-amber-400" />
                  <span>{profile.currentStreak || 1} Day Streak</span>
                </div>
              </div>
            </div>
          </div>

          {/* Quick stats counter box */}
          <div className="flex items-center gap-4 bg-[#0B152A]/80 border border-slate-800 p-3.5 rounded-2xl w-full md:w-auto justify-around md:justify-end">
            <div className="text-center px-3">
              <div className="text-xl md:text-2xl font-black font-mono text-[#00D4FF]">
                {stats.totalTests}
              </div>
              <div className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                Tests Taken
              </div>
            </div>
            <div className="w-[1px] h-8 bg-slate-800" />
            <div className="text-center px-3">
              <div className="text-xl md:text-2xl font-black font-mono text-emerald-400">
                {stats.accuracy}%
              </div>
              <div className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                Accuracy
              </div>
            </div>
            <div className="w-[1px] h-8 bg-slate-800" />
            <div className="text-center px-3">
              <div className="text-xl md:text-2xl font-black font-mono text-purple-400">
                {stats.totalQuestions}
              </div>
              <div className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                Qs Solved
              </div>
            </div>
          </div>
        </div>

        {/* View Navigation Tabs */}
        <div className="flex items-center gap-2 mt-6 pt-4 border-t border-slate-800/80">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'overview'
                ? 'bg-cyan-500/20 text-[#00D4FF] border border-cyan-500/40 shadow-[0_0_12px_rgba(0,212,255,0.2)]'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
            }`}
          >
            Overview
          </button>
          <button
            onClick={() => setActiveTab('analytics')}
            className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'analytics'
                ? 'bg-cyan-500/20 text-[#00D4FF] border border-cyan-500/40 shadow-[0_0_12px_rgba(0,212,255,0.2)]'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
            }`}
          >
            Subject Analytics
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'history'
                ? 'bg-cyan-500/20 text-[#00D4FF] border border-cyan-500/40 shadow-[0_0_12px_rgba(0,212,255,0.2)]'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
            }`}
          >
            Mock History ({attempts.length})
          </button>
        </div>
      </div>

      {/* 2. Key Metrics Grid Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Total Mock Tests"
          value={stats.totalTests}
          subtext={`${attempts.length} attempts recorded`}
          icon={<BookOpen size={20} />}
          accentColor="cyan"
        />
        <MetricCard
          title="Overall Accuracy"
          value={`${stats.accuracy}%`}
          subtext={`${stats.correctQuestions} correct of ${stats.totalQuestions}`}
          icon={<Target size={20} />}
          accentColor="indigo"
        />
        <MetricCard
          title="Average Score"
          value={`${stats.avgScore}%`}
          subtext={`Best score: ${stats.bestScore}%`}
          icon={<TrendingUp size={20} />}
          accentColor="emerald"
        />
        <MetricCard
          title="Time Practicing"
          value={formatHoursAndMinutes(stats.totalTimeSec)}
          subtext="Total active test duration"
          icon={<Clock size={20} />}
          accentColor="amber"
        />
      </div>

      {/* 3. Main Content based on active tab */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Charts & Highlights Section */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Score Progression Trend Chart */}
            <div className="lg:col-span-2 bg-[#070D1B] border border-slate-800/90 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Activity size={18} className="text-[#00D4FF]" />
                    <h3 className="text-sm font-bold uppercase tracking-wider text-white">
                      Score Progression & Trend
                    </h3>
                  </div>
                  <span className="text-[11px] font-bold text-slate-400">
                    Last {Math.min(12, stats.timelineData.length)} Tests
                  </span>
                </div>

                {stats.timelineData.length > 0 ? (
                  <div className="h-60 w-full pt-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={stats.timelineData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <defs>
                          <linearGradient id="scoreGlow" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#00D4FF" stopOpacity={0.4} />
                            <stop offset="95%" stopColor="#00D4FF" stopOpacity={0.0} />
                          </linearGradient>
                        </defs>
                        <XAxis
                          dataKey="name"
                          stroke="#64748B"
                          tick={{ fontSize: 11, fill: '#94A3B8' }}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          domain={[0, 100]}
                          stroke="#64748B"
                          tick={{ fontSize: 11, fill: '#94A3B8' }}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0B152A',
                            borderColor: '#1E293B',
                            borderRadius: '12px',
                            boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
                            color: '#fff',
                            fontSize: '12px'
                          }}
                          formatter={(value: any) => [`${value}%`, 'Score']}
                          labelFormatter={(label: any, payload: any) => {
                            const item = payload?.[0]?.payload;
                            return item ? `${item.fullTitle} (${item.date})` : label;
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="score"
                          stroke="#00D4FF"
                          strokeWidth={3}
                          fillOpacity={1}
                          fill="url(#scoreGlow)"
                          dot={{ r: 4, fill: '#00D4FF', strokeWidth: 2, stroke: '#070D1B' }}
                          activeDot={{ r: 6, fill: '#38BDF8', stroke: '#fff', strokeWidth: 2 }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-60 flex flex-col items-center justify-center border border-dashed border-slate-800 rounded-xl text-center p-6">
                    <BarChart3 size={32} className="text-slate-600 mb-2" />
                    <p className="text-sm font-semibold text-slate-300">No mock score data yet</p>
                    <p className="text-xs text-slate-500 mt-1">Complete your first mock test to see your performance trajectory.</p>
                  </div>
                )}
              </div>

              {/* Trajectory mini footer */}
              {stats.timelineData.length > 1 && (
                <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
                  <span className="text-slate-400">
                    Latest Mock Score: <strong className="text-white font-mono">{stats.timelineData[stats.timelineData.length - 1].score}%</strong>
                  </span>
                  <span className="text-emerald-400 font-bold flex items-center gap-1">
                    <TrendingUp size={13} />
                    Active Learning Trajectory
                  </span>
                </div>
              )}
            </div>

            {/* Subject Mastery Radar / Focus Panel */}
            <div className="bg-[#070D1B] border border-slate-800/90 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-4">
                  <PieChartIcon size={18} className="text-purple-400" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-white">
                    Subject Proficiency
                  </h3>
                </div>

                <div className="space-y-3.5">
                  {stats.subjectBreakdown.slice(0, 4).map((sub) => (
                    <div key={sub.name} className="space-y-1">
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-semibold text-slate-300 truncate max-w-[150px]">
                          {sub.name}
                        </span>
                        <span className="font-mono font-bold text-slate-200">
                          {sub.accuracy}% <span className="text-slate-500 text-[10px]">({sub.correct}/{sub.total})</span>
                        </span>
                      </div>
                      <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            sub.accuracy >= 75
                              ? 'bg-emerald-400'
                              : sub.accuracy >= 50
                              ? 'bg-cyan-400'
                              : 'bg-amber-400'
                          }`}
                          style={{ width: `${sub.accuracy}%` }}
                        />
                      </div>
                    </div>
                  ))}

                  {stats.subjectBreakdown.length === 0 && (
                    <p className="text-xs text-slate-500 italic py-8 text-center">
                      Subject breakdown will populate as you take tests with categorized questions.
                    </p>
                  )}
                </div>
              </div>

              {/* Strongest & Area for Improvement callout */}
              <div className="mt-4 pt-4 border-t border-slate-800/80 space-y-2">
                {stats.strongestSubject && (
                  <div className="flex items-center justify-between text-xs bg-emerald-500/10 border border-emerald-500/20 p-2.5 rounded-xl">
                    <div className="flex items-center gap-2">
                      <Star size={14} className="text-emerald-400" />
                      <span className="text-slate-300 font-medium">Strongest Subject</span>
                    </div>
                    <span className="font-bold text-emerald-300">{stats.strongestSubject.name}</span>
                  </div>
                )}
                {stats.weakestSubject && (
                  <div className="flex items-center justify-between text-xs bg-rose-500/10 border border-rose-500/20 p-2.5 rounded-xl">
                    <div className="flex items-center gap-2">
                      <AlertCircle size={14} className="text-rose-400" />
                      <span className="text-slate-300 font-medium">Needs Focus</span>
                    </div>
                    <span className="font-bold text-rose-300">{stats.weakestSubject.name}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Badges & Achievements Section */}
          <div className="bg-[#070D1B] border border-slate-800/90 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <Award size={20} className="text-amber-400" />
                <h3 className="text-sm font-bold uppercase tracking-wider text-white">
                  Earned Milestones & Badges
                </h3>
              </div>
              <span className="text-xs font-bold text-amber-400/90">
                {profile.achievements?.length || 0} Unlocked
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {DEFAULT_ACHIEVEMENTS.map((ach) => {
                const isUnlocked = profile.achievements?.includes(ach.name) ||
                  (ach.name === 'First Login') ||
                  (ach.name === 'First Mock Completed' && stats.totalTests >= 1) ||
                  (ach.name === '10 Mocks Completed' && stats.totalTests >= 10) ||
                  (ach.name === '100 Questions Solved' && stats.totalQuestions >= 100) ||
                  (ach.name === '1000 Questions Solved' && stats.totalQuestions >= 1000) ||
                  (ach.name === '7-Day Streak' && (profile.currentStreak || 0) >= 7);

                return (
                  <div
                    key={ach.name}
                    className={`p-3 rounded-2xl border text-center transition-all flex flex-col items-center justify-center gap-2 ${
                      isUnlocked
                        ? 'bg-gradient-to-b from-amber-500/15 to-transparent border-amber-500/40 text-amber-200 shadow-[0_0_15px_rgba(245,158,11,0.15)]'
                        : 'bg-slate-900/40 border-slate-800/70 text-slate-500 opacity-50'
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg ${
                      isUnlocked ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/50' : 'bg-slate-800/60 text-slate-600'
                    }`}>
                      {ach.icon}
                    </div>
                    <div>
                      <div className="text-xs font-bold leading-tight line-clamp-1">{ach.name}</div>
                      <div className="text-[10px] text-slate-400 line-clamp-1 mt-0.5">{ach.desc}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recent Mock Attempts Snippet */}
          <div className="bg-[#070D1B] border border-slate-800/90 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <FileText size={18} className="text-[#00D4FF]" />
                <h3 className="text-sm font-bold uppercase tracking-wider text-white">
                  Recent Test Attempts
                </h3>
              </div>
              {attempts.length > 4 && (
                <button
                  onClick={() => setActiveTab('history')}
                  className="text-xs font-bold text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
                >
                  View All ({attempts.length}) <ChevronRight size={14} />
                </button>
              )}
            </div>

            <div className="divide-y divide-slate-800/70">
              {attempts.slice(0, 4).map((att, idx) => (
                <AttemptRow key={att.id || idx} attempt={att} />
              ))}

              {attempts.length === 0 && (
                <div className="text-center py-10">
                  <p className="text-sm text-slate-400">No mock tests completed yet.</p>
                  <p className="text-xs text-slate-500 mt-1">Start practicing with our Paper Scanner or Notes to MCQ generator!</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. Subject Analytics Tab */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          <div className="bg-[#070D1B] border border-slate-800/90 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-base font-bold text-white">Subject-wise Accuracy & Volume</h3>
                <p className="text-xs text-slate-400 mt-0.5">Performance distribution across all practiced topics</p>
              </div>
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-800 text-slate-300">
                {stats.subjectBreakdown.length} Subjects Tracked
              </span>
            </div>

            {stats.subjectBreakdown.length > 0 ? (
              <div className="space-y-4">
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats.subjectBreakdown} margin={{ top: 10, right: 10, left: -20, bottom: 25 }}>
                      <XAxis
                        dataKey="name"
                        stroke="#64748B"
                        tick={{ fontSize: 11, fill: '#94A3B8' }}
                        interval={0}
                        angle={-20}
                        textAnchor="end"
                      />
                      <YAxis
                        domain={[0, 100]}
                        stroke="#64748B"
                        tick={{ fontSize: 11, fill: '#94A3B8' }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0B152A',
                          borderColor: '#1E293B',
                          borderRadius: '12px',
                          color: '#fff',
                          fontSize: '12px'
                        }}
                        formatter={(val: any) => [`${val}% Accuracy`, 'Mastery']}
                      />
                      <Bar dataKey="accuracy" radius={[6, 6, 0, 0]}>
                        {stats.subjectBreakdown.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={entry.accuracy >= 75 ? '#34D399' : entry.accuracy >= 50 ? '#00D4FF' : '#F87171'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-4 border-t border-slate-800/80">
                  {stats.subjectBreakdown.map((sub) => (
                    <div key={sub.name} className="p-4 rounded-xl bg-[#0B152A] border border-slate-800 flex flex-col justify-between">
                      <div className="flex justify-between items-start mb-2">
                        <span className="font-bold text-white text-sm">{sub.name}</span>
                        <span className={`px-2 py-0.5 rounded text-[11px] font-bold font-mono ${
                          sub.accuracy >= 75 ? 'bg-emerald-500/20 text-emerald-300' :
                          sub.accuracy >= 50 ? 'bg-cyan-500/20 text-cyan-300' :
                          'bg-rose-500/20 text-rose-300'
                        }`}>
                          {sub.accuracy}%
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 flex justify-between mt-2 pt-2 border-t border-slate-800/60">
                        <span>Solved: <strong>{sub.total} Qs</strong></span>
                        <span>Correct: <strong className="text-emerald-400">{sub.correct}</strong></span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-center py-12 border border-dashed border-slate-800 rounded-xl">
                <p className="text-sm text-slate-400">No subject data available yet.</p>
                <p className="text-xs text-slate-500 mt-1">Complete more tests to generate detailed subject breakdowns.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. Complete Mock History Tab */}
      {activeTab === 'history' && (
        <div className="bg-[#070D1B] border border-slate-800/90 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-base font-bold text-white">Full Mock Attempt Records</h3>
              <p className="text-xs text-slate-400 mt-0.5">Chronological record of every completed mock test session</p>
            </div>
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-800 text-slate-300">
              Total {attempts.length}
            </span>
          </div>

          <div className="divide-y divide-slate-800/70">
            {attempts.map((att, idx) => (
              <AttemptRow key={att.id || idx} attempt={att} expanded />
            ))}

            {attempts.length === 0 && (
              <div className="text-center py-12">
                <p className="text-sm text-slate-400">No mock attempts recorded yet.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function MetricCard({
  title,
  value,
  subtext,
  icon,
  accentColor
}: {
  title: string;
  value: string | number;
  subtext: string;
  icon: React.ReactNode;
  accentColor: 'cyan' | 'indigo' | 'emerald' | 'amber';
}) {
  const colorStyles = {
    cyan: 'bg-cyan-500/10 text-[#00D4FF] border-cyan-500/25',
    indigo: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/25',
    emerald: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25',
    amber: 'bg-amber-500/10 text-amber-400 border-amber-500/25'
  }[accentColor];

  return (
    <div className="bg-[#070D1B] border border-slate-800/90 p-5 rounded-2xl shadow-sm flex flex-col justify-between hover:border-slate-700 transition-all">
      <div className="flex items-center justify-between mb-3">
        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{title}</span>
        <div className={`p-2 rounded-xl border ${colorStyles}`}>{icon}</div>
      </div>
      <div>
        <div className="text-2xl md:text-3xl font-black font-mono text-white tracking-tight">{value}</div>
        <div className="text-[11px] text-slate-400 mt-1 truncate">{subtext}</div>
      </div>
    </div>
  );
}

function AttemptRow({ attempt, expanded }: { attempt: TestAttemptRecord; expanded?: boolean }) {
  const dateObj = attempt.createdAt?.toDate ? attempt.createdAt.toDate() : new Date(attempt.startTime || Date.now());
  const dateFormatted = dateObj.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  return (
    <div className="py-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 hover:bg-slate-900/30 px-2 rounded-xl transition-colors">
      <div className="space-y-1">
        <div className="flex items-center gap-2 flex-wrap">
          <h4 className="font-bold text-sm text-white">{attempt.title || 'Untitled Test'}</h4>
          {attempt.category && (
            <>
              <span className="text-slate-600">·</span>
              <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-400">
                {attempt.category}
              </span>
            </>
          )}
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span className="flex items-center gap-1">
            <Calendar size={12} /> {dateFormatted}
          </span>
          <span className="flex items-center gap-1">
            <Clock size={12} /> {formatTime(attempt.totalTimeSeconds)}
          </span>
          <span>{attempt.totalQuestions} Questions</span>
        </div>
      </div>

      <div className="flex items-center gap-4 self-end sm:self-auto">
        <div className="text-right">
          <div className="text-lg font-black font-mono text-[#00D4FF]">
            {attempt.scorePercentage?.toFixed(1) || '0.0'}%
          </div>
          <div className="text-xs text-slate-400">
            <span className="text-emerald-400 font-semibold">{attempt.correctCount}</span> / {attempt.totalQuestions} Correct
          </div>
        </div>
      </div>
    </div>
  );
}

function formatHoursAndMinutes(seconds: number): string {
  if (!seconds || seconds <= 0) return '0m';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

function formatTime(seconds: number): string {
  if (!seconds) return '0s';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}m ${s.toString().padStart(2, '0')}s`;
}

const DEFAULT_ACHIEVEMENTS = [
  { name: 'First Login', icon: '🚀', desc: 'Joined Cadet Mock Platform' },
  { name: 'First Mock Completed', icon: '🎯', desc: 'Submitted your first mock test' },
  { name: '10 Mocks Completed', icon: '📚', desc: 'Consistent practice test solver' },
  { name: '100 Questions Solved', icon: '⚡', desc: 'Reached century solving milestone' },
  { name: '1000 Questions Solved', icon: '👑', desc: 'Question master ranking unlocked' },
  { name: '7-Day Streak', icon: '🔥', desc: 'Dedicated 7 days continuous prep' },
];
