import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { getUserProfile, getTestAttempts } from '../firebase';
import { UserProfile, TestAttemptRecord } from '../types';
import { Loader2, Award, BookOpen, Target, Zap, Clock, TrendingUp } from 'lucide-react';

export function ProfileView({ user }: { user: User }) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [attempts, setAttempts] = useState<TestAttemptRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const [profData, attemptsData] = await Promise.all([
          getUserProfile(user.uid, user.displayName || 'User'),
          getTestAttempts(user.uid)
        ]);
        setProfile(profData);
        setAttempts(attemptsData);
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, [user]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-64">
        <Loader2 size={32} className="animate-spin text-cyan-500 mb-4" />
        <p className="text-sm font-bold text-slate-500 uppercase tracking-widest">Loading Profile...</p>
      </div>
    );
  }

  if (!profile) return null;

  const bestSubject = attempts.length > 0 ? getBestSubject(attempts) : 'None';
  const weakestSubject = attempts.length > 0 ? getWeakestSubject(attempts) : 'None';
  const overallAccuracy = profile.totalQuestionsSolved > 0 
    ? Math.round((profile.correctQuestionsTotal / profile.totalQuestionsSolved) * 100) 
    : 0;

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Header Info */}
      <div className="flex items-center gap-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl shadow-sm">
        <div className="w-20 h-20 bg-cyan-100 dark:bg-cyan-900/30 rounded-full flex items-center justify-center text-cyan-600 dark:text-cyan-400 text-3xl font-bold uppercase overflow-hidden shrink-0">
          {user.photoURL ? <img src={user.photoURL} alt="Avatar" className="w-full h-full object-cover" /> : user.displayName?.charAt(0) || 'U'}
        </div>
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">{user.displayName || 'Student'}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">{user.email}</p>
          {profile.targetExam && (
             <p className="text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400 mt-2">Target Exam: {profile.targetExam}</p>
          )}
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
         <StatCard icon={<BookOpen size={20} />} label="Total Mocks" value={profile.totalMockTests} color="cyan" />
         <StatCard icon={<Target size={20} />} label="Overall Accuracy" value={`${overallAccuracy}%`} color="indigo" />
         <StatCard icon={<Zap size={20} />} label="Current Streak" value={`${profile.currentStreak} Days`} color="amber" />
         <StatCard icon={<Award size={20} />} label="Questions Solved" value={profile.totalQuestionsSolved} color="emerald" />
      </div>

      {/* Subject Analysis */}
      <div className="grid md:grid-cols-2 gap-6">
         <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl shadow-sm flex flex-col gap-4">
            <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 flex items-center gap-2"><TrendingUp size={16} /> Strongest Area</h3>
            <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400">{bestSubject}</div>
         </div>
         <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl shadow-sm flex flex-col gap-4">
            <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 flex items-center gap-2"><TrendingUp size={16} className="rotate-180" /> Area for Improvement</h3>
            <div className="text-xl font-bold text-rose-600 dark:text-rose-400">{weakestSubject}</div>
         </div>
      </div>

      {/* Achievements */}
      <div>
        <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-4 ml-2">Achievements</h3>
        <div className="flex flex-wrap gap-3">
          {profile.achievements?.map((ach, idx) => (
             <div key={idx} className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 border border-amber-200 dark:border-amber-700/50 text-amber-800 dark:text-amber-400 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest flex items-center gap-2 shadow-sm">
                <Award size={16} />
                {ach}
             </div>
          ))}
          {(!profile.achievements || profile.achievements.length === 0) && (
            <p className="text-sm text-slate-500 dark:text-slate-400 italic">No achievements yet. Keep practicing!</p>
          )}
        </div>
      </div>
      
      {/* Recent Activity */}
      <div>
        <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-4 ml-2">Recent Mocks</h3>
        <div className="space-y-3">
           {attempts.slice(0, 5).map((att, idx) => (
             <div key={att.id || `${att.testId}-${att.startTime}-${idx}`} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
               <div>
                  <h4 className="font-bold text-slate-900 dark:text-white">{att.title}</h4>
                  <div className="flex items-center gap-2 mt-1 text-[10px] uppercase font-bold tracking-widest text-slate-500">
                    <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">{att.category}</span>
                    <span className="flex items-center gap-1"><Clock size={12} /> {formatTime(att.totalTimeSeconds)}</span>
                  </div>
               </div>
               <div className="flex flex-col items-end">
                  <div className="text-lg font-bold font-mono text-cyan-600 dark:text-cyan-400">{att.scorePercentage.toFixed(1)}%</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">{att.correctCount}/{att.totalQuestions} Correct</div>
               </div>
             </div>
           ))}
           {attempts.length === 0 && (
             <p className="text-sm text-slate-500 dark:text-slate-400 italic p-4 text-center border border-dashed border-slate-300 dark:border-slate-700 rounded-xl">No mock attempts recorded yet.</p>
           )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, color }: { icon: React.ReactNode, label: string, value: string | number, color: string }) {
  const colorMap: Record<string, string> = {
    cyan: "bg-cyan-50 dark:bg-cyan-900/10 border-cyan-200 dark:border-cyan-800/30 text-cyan-700 dark:text-cyan-400",
    indigo: "bg-indigo-50 dark:bg-indigo-900/10 border-indigo-200 dark:border-indigo-800/30 text-indigo-700 dark:text-indigo-400",
    amber: "bg-amber-50 dark:bg-amber-900/10 border-amber-200 dark:border-amber-800/30 text-amber-700 dark:text-amber-400",
    emerald: "bg-emerald-50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800/30 text-emerald-700 dark:text-emerald-400"
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 md:p-5 rounded-2xl shadow-sm flex flex-col gap-3">
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${colorMap[color]}`}>
        {icon}
      </div>
      <div>
        <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">{label}</div>
        <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white">{value}</div>
      </div>
    </div>
  );
}

function getBestSubject(attempts: TestAttemptRecord[]): string {
  const subjectStats: Record<string, { correct: number, total: number }> = {};
  attempts.forEach(att => {
     Object.entries(att.subjectScores || {}).forEach(([sub, stats]) => {
        if (!subjectStats[sub]) subjectStats[sub] = { correct: 0, total: 0 };
        subjectStats[sub].correct += stats.correct;
        subjectStats[sub].total += stats.total;
     });
  });

  if (Object.keys(subjectStats).length === 0) return 'None (No attempts yet)';

  let best = 'None';
  let bestScore = -1;
  Object.entries(subjectStats).forEach(([sub, stats]) => {
     if (stats.total > 0) {
       const score = stats.correct / stats.total;
       if (score > bestScore) {
         bestScore = score;
         best = sub;
       }
     }
  });
  return best !== 'None' ? best : 'None';
}

function getWeakestSubject(attempts: TestAttemptRecord[]): string {
  const subjectStats: Record<string, { correct: number, total: number }> = {};
  attempts.forEach(att => {
     Object.entries(att.subjectScores || {}).forEach(([sub, stats]) => {
        if (!subjectStats[sub]) subjectStats[sub] = { correct: 0, total: 0 };
        subjectStats[sub].correct += stats.correct;
        subjectStats[sub].total += stats.total;
     });
  });

  if (Object.keys(subjectStats).length === 0) return 'None (No attempts yet)';

  let weakest = 'None';
  let worstScore = 2; // more than 1
  Object.entries(subjectStats).forEach(([sub, stats]) => {
     if (stats.total > 0) {
       const score = stats.correct / stats.total;
       if (score < worstScore) {
         worstScore = score;
         weakest = sub;
       }
     }
  });
  
  if (worstScore >= 1) return 'None (100% Perfect!)';
  
  return weakest !== 'None' ? weakest : 'None';
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}
