import React from 'react';
import { ExtractedQuestion, TestAttemptRecord } from '../types';
import { BookOpenCheck, Target, CheckCircle2, X, Clock, BrainCircuit, AlertTriangle, TrendingUp, Lightbulb } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

interface AnalyticsProps {
  results: ExtractedQuestion[];
  attempts: Record<number, { selected: string; isCorrect: boolean }>;
  timeSpentSeconds: number;
  testHistory?: TestAttemptRecord[]; // Pass past records to show trends
  onReviewMiskakes?: () => void;
  onReviewMistakes?: () => void;
}

export function AnalyticsDashboard({ results, attempts, timeSpentSeconds, testHistory = [], onReviewMiskakes, onReviewMistakes }: AnalyticsProps) {
  const handleReview = onReviewMistakes || onReviewMiskakes;
  const totalQuestions = results.length;
  const totalAttempted = Object.keys(attempts).length;
  const correctAnswers = Object.values(attempts).filter(a => a.isCorrect).length;
  const skippedCount = totalQuestions - totalAttempted;
  const wrongAnswers = totalAttempted - correctAnswers;
  
  const accuracy = totalAttempted > 0 ? ((correctAnswers / totalAttempted) * 100).toFixed(1) : '0.0';
  const scorePercentage = totalQuestions > 0 ? ((correctAnswers / totalQuestions) * 100).toFixed(1) : '0.0';
  const avgTimePerQuestion = totalAttempted > 0 ? (timeSpentSeconds / totalAttempted).toFixed(1) : '0';

  // Analyze by subject
  const subjectStats: Record<string, { correct: number, total: number }> = {};
  results.forEach((q, idx) => {
    const sub = q.subject || 'General';
    if (!subjectStats[sub]) subjectStats[sub] = { correct: 0, total: 0 };
    subjectStats[sub].total += 1;
    if (attempts[idx]?.isCorrect) {
      subjectStats[sub].correct += 1;
    }
  });

  // Analyze by topic
  const topicStats: Record<string, { correct: number, total: number }> = {};
  results.forEach((q, idx) => {
    const topic = q.topic || q.subject || 'General';
    if (!topicStats[topic]) topicStats[topic] = { correct: 0, total: 0 };
    topicStats[topic].total += 1;
    if (attempts[idx]?.isCorrect) {
      topicStats[topic].correct += 1;
    }
  });

  // Insights generation
  const insights: string[] = [];
  if (parseFloat(accuracy) > 80) {
    insights.push(`Excellent accuracy at ${accuracy}%! You have a strong grasp of the material.`);
  } else if (parseFloat(accuracy) < 50) {
    insights.push(`Your accuracy is ${accuracy}%. Review the explanations carefully and try again.`);
  }

  const strongTopics = Object.entries(topicStats).filter(([_, stats]) => stats.total >= 2 && (stats.correct / stats.total) >= 0.75).map(x => x[0]);
  const weakTopics = Object.entries(topicStats).filter(([_, stats]) => stats.total >= 2 && (stats.correct / stats.total) <= 0.4).map(x => x[0]);
  
  if (strongTopics.length > 0) insights.push(`You're consistently strong in ${strongTopics[0]}.`);
  if (weakTopics.length > 0) insights.push(`Spend more time practicing ${weakTopics[0]}.`);
  
  if (parseFloat(avgTimePerQuestion) > 60) {
    insights.push(`You're taking ${avgTimePerQuestion}s per question. Try to speed up your solving time.`);
  }

  // Chart Data preparation
  let chartData: any[] = [];
  if (testHistory && testHistory.length > 0) {
    const recent = [...testHistory].reverse().slice(0, 10);
    chartData = recent.map((t, i) => ({
      name: `T${i+1}`,
      score: Math.round(t.scorePercentage)
    }));
  }
  // Append current
  chartData.push({ name: 'Now', score: Math.round(parseFloat(scorePercentage)) });

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Header stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatBlock icon={<Target />} label="Accuracy" value={`${accuracy}%`} color="cyan" />
        <StatBlock icon={<CheckCircle2 />} label="Score" value={`${correctAnswers}/${totalQuestions}`} color="emerald" />
        <StatBlock icon={<Clock />} label="Time Taken" value={formatTime(timeSpentSeconds)} color="indigo" />
        <StatBlock icon={<BrainCircuit />} label="Avg Speed" value={`${avgTimePerQuestion}s / Q`} color="amber" />
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {/* Left Column: Breakdowns */}
        <div className="md:col-span-2 space-y-6">
           <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl shadow-sm">
              <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-6 flex items-center gap-2"><BookOpenCheck size={18}/> Subject Performance</h3>
              <div className="space-y-5">
                {Object.entries(subjectStats).map(([sub, stats]) => {
                  const perc = Math.round((stats.correct / stats.total) * 100);
                  return (
                    <div key={sub}>
                      <div className="flex justify-between text-sm font-bold mb-1">
                        <span className="text-slate-700 dark:text-slate-300">{sub}</span>
                        <span className={perc > 70 ? 'text-emerald-600' : perc < 40 ? 'text-rose-600' : 'text-amber-600'}>{perc}% ({stats.correct}/{stats.total})</span>
                      </div>
                      <div className="h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${perc > 70 ? 'bg-emerald-500' : perc < 40 ? 'bg-rose-500' : 'bg-amber-500'}`} style={{ width: `${perc}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
           </div>

           {chartData.length > 1 && (
             <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl shadow-sm">
                <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-6 flex items-center gap-2"><TrendingUp size={18}/> Performance Trend</h3>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData}>
                      <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#888' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 12, fill: '#888' }} axisLine={false} tickLine={false} domain={[0, 100]} />
                      <Tooltip 
                        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                        formatter={(value: any) => [`${value}%`, 'Score']}
                      />
                      <Line type="monotone" dataKey="score" stroke="#06b6d4" strokeWidth={3} dot={{ r: 4, fill: '#06b6d4' }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
             </div>
           )}
        </div>

        {/* Right Column: Insights & Actions */}
        <div className="space-y-6">
           {/* Detailed attempts breakdown */}
           <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl shadow-sm">
              <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-4">Breakdown</h3>
              <div className="space-y-3">
                 <div className="flex justify-between items-center bg-emerald-50 dark:bg-emerald-900/10 p-3 rounded-lg border border-emerald-100 dark:border-emerald-800/30">
                    <span className="text-sm font-bold text-emerald-800 dark:text-emerald-300">Correct</span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{correctAnswers}</span>
                 </div>
                 <div className="flex justify-between items-center bg-rose-50 dark:bg-rose-900/10 p-3 rounded-lg border border-rose-100 dark:border-rose-800/30">
                    <span className="text-sm font-bold text-rose-800 dark:text-rose-300">Incorrect</span>
                    <span className="font-mono font-bold text-rose-600 dark:text-rose-400">{wrongAnswers}</span>
                 </div>
                 <div className="flex justify-between items-center bg-slate-50 dark:bg-slate-800/50 p-3 rounded-lg border border-slate-200 dark:border-slate-700">
                    <span className="text-sm font-bold text-slate-700 dark:text-slate-300">Skipped</span>
                    <span className="font-mono font-bold text-slate-500">{skippedCount}</span>
                 </div>
              </div>

              {wrongAnswers > 0 && handleReview && (
                <button 
                  onClick={handleReview}
                  className="w-full mt-6 bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 font-bold uppercase tracking-widest text-xs py-3 rounded-xl transition-colors flex items-center justify-center gap-2"
                >
                  <AlertTriangle size={16} /> Review Mistakes
                </button>
              )}
           </div>

           {/* AI Insights */}
           <div className="bg-indigo-50 dark:bg-indigo-900/10 border border-indigo-200 dark:border-indigo-800/30 p-6 rounded-2xl shadow-sm">
              <h3 className="text-sm font-bold uppercase tracking-widest text-indigo-700 dark:text-indigo-400 mb-4 flex items-center gap-2">
                 <Lightbulb size={18} /> Quick Insights
              </h3>
              <ul className="space-y-3">
                 {insights.map((ins, i) => (
                    <li key={i} className="text-sm text-indigo-900 dark:text-indigo-200 leading-relaxed flex items-start gap-2">
                       <span className="text-indigo-500 mt-0.5">•</span> {ins}
                    </li>
                 ))}
              </ul>
              {weakTopics.length > 0 && (
                <div className="mt-5 pt-4 border-t border-indigo-200/50 dark:border-indigo-800/50">
                   <div className="text-[10px] font-bold uppercase tracking-widest text-indigo-500 mb-1">Recommended Next Step</div>
                   <div className="text-sm font-bold text-indigo-900 dark:text-indigo-100">Practice: {weakTopics[0]}</div>
                </div>
              )}
           </div>
        </div>
      </div>
    </div>
  );
}

function StatBlock({ icon, label, value, color }: { icon: React.ReactNode, label: string, value: string, color: string }) {
  const colorMap: Record<string, string> = {
    cyan: "text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-900/10 border-cyan-100 dark:border-cyan-800/30",
    emerald: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/10 border-emerald-100 dark:border-emerald-800/30",
    indigo: "text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/10 border-indigo-100 dark:border-indigo-800/30",
    amber: "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/10 border-amber-100 dark:border-amber-800/30",
  };

  return (
    <div className={`p-4 md:p-5 rounded-2xl border flex flex-col justify-between h-full shadow-sm ${colorMap[color]}`}>
      <div className="flex items-center gap-2 mb-3 opacity-80">
        {React.isValidElement(icon) ? React.cloneElement(icon as React.ReactElement<any>, { size: 16 }) : icon}
        <span className="text-[10px] font-bold uppercase tracking-widest">{label}</span>
      </div>
      <div className="text-2xl font-bold font-mono leading-none">{value}</div>
    </div>
  );
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  if (m === 0) return `${s}s`;
  return `${m}m ${s}s`;
}
