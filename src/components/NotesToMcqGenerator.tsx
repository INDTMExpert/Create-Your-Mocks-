import React, { useState, useRef } from 'react';
import { FileUp, BookOpenCheck, Loader2, AlertTriangle, FileText, Image as ImageIcon, X, CheckCircle2, ChevronDown, ChevronLeft, Save, BrainCircuit, Download } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ExtractedQuestion } from '../types';
import { processNotesForMCQ } from '../geminiNotes';
import { cn } from '../lib/utils';
import { auth, saveTest, saveTestAttempt } from '../firebase';
import { isOptionCorrect } from '../App';
import { ExamInterface } from './ExamInterface';
import { AnalyticsDashboard } from './AnalyticsDashboard';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export function NotesToMcqGenerator() {
  const [files, setFiles] = useState<File[]>([]);
  const [useGoogleSearch, setUseGoogleSearch] = useState<boolean>(true);
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [results, setResults] = useState<ExtractedQuestion[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [currentTestTitle, setCurrentTestTitle] = useState('Generated Note Quiz');
  const [currentTestId, setCurrentTestId] = useState<string | null>(null);

  const [attempts, setAttempts] = useState<Record<number, { selected: string; isCorrect: boolean }>>({});
  const [isExamSubmitted, setIsExamSubmitted] = useState<boolean>(false);
  const [isDashboardView, setIsDashboardView] = useState<boolean>(false);
  const [timeSpent, setTimeSpent] = useState<number>(0);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAnswer = (index: number, optionKey: string, isCorrect: boolean) => {
    setAttempts(prev => ({
      ...prev,
      [index]: { selected: optionKey, isCorrect }
    }));
  };

  const handleClearAnswer = (index: number) => {
    setAttempts(prev => {
      const next = { ...prev };
      delete next[index];
      return next;
    });
  };

  const handleSubmitExam = async (spentSeconds: number) => {
    setIsExamSubmitted(true);
    setTimeSpent(spentSeconds);
    const user = auth.currentUser;
    if (!user || !results) return;

    const correctCount = Object.values(attempts).filter(a => a.isCorrect).length;
    const incorrectCount = Object.keys(attempts).length - correctCount;
    const skippedCount = results.length - Object.keys(attempts).length;
    const scorePercentage = (correctCount / results.length) * 100;
    
    const subjectScores: Record<string, { correct: number, total: number }> = {};
    const topicScores: Record<string, { correct: number, total: number }> = {};
    
    results.forEach((q, idx) => {
       const sub = q.subject || 'General';
       const topic = q.topic || sub;
       if (!subjectScores[sub]) subjectScores[sub] = { correct: 0, total: 0 };
       if (!topicScores[topic]) topicScores[topic] = { correct: 0, total: 0 };
       subjectScores[sub].total++;
       topicScores[topic].total++;
       if (attempts[idx]?.isCorrect) {
          subjectScores[sub].correct++;
          topicScores[topic].correct++;
       }
    });

    try {
      await saveTestAttempt(user.uid, {
        testId: currentTestId || 'notes_quiz',
        title: currentTestTitle || 'Generated Note Quiz',
        category: results[0]?.subject || 'Notes Quiz',
        startTime: Date.now() - spentSeconds * 1000,
        endTime: Date.now(),
        totalTimeSeconds: spentSeconds,
        totalQuestions: results.length,
        correctCount,
        incorrectCount,
        skippedCount,
        scorePercentage,
        subjectScores,
        topicScores
      });
    } catch (err) {
      console.error("Failed to save notes attempt", err);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const newFiles = Array.from(e.target.files);
      const validFiles = newFiles.filter(f => f.type.startsWith('image/') || f.type === 'application/pdf');
      
      let errorMsg: string | null = null;
      if (validFiles.length !== newFiles.length) {
        errorMsg = 'Only PDF and Image files are currently supported.';
      }
      
      setFiles(prev => {
        const combined = [...prev, ...validFiles];
        if (combined.length > 5) {
           errorMsg = errorMsg ? `${errorMsg} Maximum of 5 files allowed; extra files were ignored.` : 'Maximum of 5 files allowed; extra files were ignored.';
        }
        return combined.slice(0, 5);
      });
      
      setError(errorMsg);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleGenerate = async () => {
    if (files.length === 0) return;
    
    setIsProcessing(true);
    setError(null);
    setResults(null);
    setSaveSuccess(false);
    setCurrentTestId(null);
    
    try {
      const questions = await processNotesForMCQ(files, useGoogleSearch, questionCount);
      setResults(questions);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Failed to generate questions from notes.");
    } finally {
      setIsProcessing(false);
    }
  };

  const NOTES_TEST_STORAGE_KEY = 'cym_notes_test_session';

  // Restore active notes quiz session on load
  React.useEffect(() => {
    try {
      const saved = localStorage.getItem(NOTES_TEST_STORAGE_KEY);
      if (saved) {
        const data = JSON.parse(saved);
        if (Array.isArray(data.results) && data.results.length > 0) {
          setResults(data.results);
          if (data.currentTestTitle) setCurrentTestTitle(data.currentTestTitle);
          if (data.currentTestId) setCurrentTestId(data.currentTestId);
          if (data.attempts) setAttempts(data.attempts);
          if (typeof data.isExamSubmitted === 'boolean') setIsExamSubmitted(data.isExamSubmitted);
          if (typeof data.isDashboardView === 'boolean') setIsDashboardView(data.isDashboardView);
          if (typeof data.timeSpent === 'number') setTimeSpent(data.timeSpent);
        }
      }
    } catch (e) {
      console.warn("Failed to restore notes test session", e);
    }
  }, []);

  // Save notes quiz session on updates
  React.useEffect(() => {
    try {
      if (results && results.length > 0) {
        localStorage.setItem(NOTES_TEST_STORAGE_KEY, JSON.stringify({
          results,
          currentTestTitle,
          currentTestId,
          attempts,
          isExamSubmitted,
          isDashboardView,
          timeSpent
        }));
      } else {
        localStorage.removeItem(NOTES_TEST_STORAGE_KEY);
      }
    } catch (e) {
      console.warn("Failed to persist notes test session", e);
    }
  }, [results, currentTestTitle, currentTestId, attempts, isExamSubmitted, isDashboardView, timeSpent]);

  const resetAll = () => {
    try {
      localStorage.removeItem(NOTES_TEST_STORAGE_KEY);
    } catch {}
    setFiles([]);
    setResults(null);
    setError(null);
    setSaveSuccess(false);
    setCurrentTestTitle('Generated Note Quiz');
    setCurrentTestId(null);
    setAttempts({});
    setIsExamSubmitted(false);
    setIsDashboardView(false);
    setTimeSpent(0);
  };

  const handleSaveTest = async () => {
    if (!results || results.length === 0) return;
    
    const user = auth.currentUser;
    if (!user) {
      setError("Please sign in to save your tests to the library.");
      return;
    }

    setIsSaving(true);
    try {
      const id = await saveTest(
        user.uid,
        currentTestTitle || "Generated Note Quiz",
        results[0]?.subject || "General",
        results,
        'notes_to_mcq'
      );
      if (id) {
        setSaveSuccess(true);
        setCurrentTestId(id);
      }
    } catch (err: any) {
      console.error("Save error:", err);
      setError("Failed to save test to library: " + (err.message || "Unknown error"));
    } finally {
      setIsSaving(false);
    }
  };

  const exportJSON = () => {
    if (!results) return;
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(results, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `${(currentTestTitle || "note_quiz").replace(/\s+/g, '_')}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  return (
    <div className="w-full flex flex-col gap-6" key="notes-view">
      {!results && !isProcessing && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          className="max-w-3xl mx-auto w-full"
        >
          <div className="text-center mb-8">
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-white mb-2 uppercase flex justify-center items-center gap-3">
              <BrainCircuit className="text-indigo-500 w-8 h-8" />
              Notes to MCQ Generator
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 uppercase tracking-widest max-w-xl mx-auto">
              Upload your study notes, chapters, or handwritten notes and generate exam-style MCQs
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900/50 rounded-xl border border-slate-200 dark:border-slate-800 p-6 md:p-8 shadow-sm relative overflow-hidden group">
            <div
              className="border border-dashed border-indigo-300 dark:border-indigo-700/50 bg-indigo-50/50 dark:bg-slate-950 rounded-xl p-8 text-center hover:bg-indigo-50 dark:hover:bg-slate-800/80 hover:border-indigo-400 dark:hover:border-indigo-500/50 transition-colors cursor-pointer group/drop relative z-10"
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="w-16 h-16 bg-indigo-100 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/20 text-indigo-600 dark:text-indigo-400 rounded-lg flex items-center justify-center mx-auto mb-4 group-hover/drop:scale-105 transition-transform group-hover/drop:shadow-[0_0_15px_rgba(99,102,241,0.3)]">
                <FileUp size={28} />
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1 uppercase tracking-widest">Select Study Material</h3>
              <p className="text-[10px] text-slate-500 mb-4 font-mono">SUPPORTED: PDF, JPG, PNG (Max 5 files)</p>
              <input
                type="file"
                multiple
                accept="application/pdf,image/*"
                className="hidden"
                ref={fileInputRef}
                onChange={handleFileChange}
              />
              <button className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-widest hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-sm">
                Browse Files
              </button>
            </div>

            {files.length > 0 && (
              <div className="mt-8 relative z-10">
                <div className="flex items-center justify-between mb-3 border-b border-slate-200 dark:border-slate-800 pb-2">
                  <h4 className="text-[10px] font-bold text-slate-500 tracking-widest uppercase">Target Material</h4>
                  <span className="text-[10px] font-mono text-indigo-600 dark:text-indigo-400">{files.length} ITEMS</span>
                </div>
                <ul className="space-y-2">
                  {files.map((file, idx) => (
                    <li key={idx} className="flex items-center justify-between bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3 shadow-sm">
                      <div className="flex items-center gap-3 overflow-hidden">
                        {file.type.includes('pdf') ? <FileText size={16} className="text-rose-500 shrink-0" /> : <ImageIcon size={16} className="text-indigo-500 shrink-0" />}
                        <span className="text-xs font-mono text-slate-700 dark:text-slate-300 truncate">{file.name}</span>
                        <span className="text-[10px] text-slate-500 shrink-0">{(file.size / 1024 / 1024).toFixed(2)} MB</span>
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); removeFile(idx); }}
                        className="p-1.5 text-slate-400 hover:text-rose-500 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <X size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {error && (
              <div className="mt-6 flex items-start gap-3 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 p-4 rounded-lg border border-rose-200 dark:border-rose-900/50 text-xs font-mono relative z-10">
                <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                <div>{error}</div>
              </div>
            )}

            <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-6 relative z-10">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 w-full sm:w-auto">
                <label className="flex items-center gap-3 cursor-pointer group">
                  <div className="relative flex items-center justify-center shrink-0">
                    <input
                      type="checkbox"
                      checked={useGoogleSearch}
                      onChange={(e) => setUseGoogleSearch(e.target.checked)}
                      className="peer sr-only"
                    />
                    <div className="w-10 h-6 bg-slate-200 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:bg-indigo-600 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-700 dark:text-slate-300">Ground with Web Search</span>
                    <span className="text-[10px] font-mono text-slate-500 hidden sm:block">Enhance accuracy context via Google</span>
                  </div>
                </label>
                
                <div className="hidden sm:block w-px h-8 bg-slate-200 dark:bg-slate-800"></div>

                <div className="flex items-center gap-3">
                  <div className="flex flex-col">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-700 dark:text-slate-300">Question Count</span>
                    <span className="text-[10px] font-mono text-slate-500 hidden sm:block">Number of generated MCQs</span>
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={questionCount}
                    onChange={(e) => setQuestionCount(parseInt(e.target.value) || 10)}
                    className="w-16 h-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-sm font-mono text-center focus:outline-none focus:border-indigo-500 text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <button
                onClick={handleGenerate}
                disabled={files.length === 0}
                className="w-full sm:w-auto h-10 px-6 bg-indigo-600/90 hover:bg-indigo-500 rounded-lg flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest text-white shadow-[0_0_20px_rgba(99,102,241,0.3)] disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed transition-all"
              >
                <BrainCircuit size={16} /> Generate MCQs
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {isProcessing && (
        <div className="w-full h-[60vh] flex flex-col items-center justify-center gap-6">
          <div className="relative w-24 h-24 flex items-center justify-center">
            <div className="absolute inset-0 border-4 border-indigo-500/20 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
            <BrainCircuit size={32} className="text-indigo-500 animate-pulse" />
          </div>
          <div className="text-center">
             <h3 className="text-lg font-bold text-slate-900 dark:text-white uppercase tracking-widest mb-2">Analyzing Study Material</h3>
             <p className="text-xs text-slate-500 font-mono">Generating challenging MCQs...</p>
          </div>
        </div>
      )}

      {results && !isProcessing && (
        <motion.div
           initial={{ opacity: 0 }}
           animate={{ opacity: 1 }}
           className="w-full"
        >
          {isDashboardView ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm">
                <button
                  onClick={() => setIsDashboardView(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold uppercase tracking-wider text-xs rounded-lg transition-colors flex items-center gap-2"
                >
                  <ChevronLeft size={16} />
                  Back to Exam / Question Review
                </button>
                <span className="text-xs font-mono font-bold text-slate-500 uppercase">
                  {currentTestTitle || 'Generated Note Quiz'}
                </span>
              </div>

              <AnalyticsDashboard
                results={results}
                attempts={attempts}
                timeSpentSeconds={timeSpent}
                onReviewMistakes={() => setIsDashboardView(false)}
                onReviewMiskakes={() => setIsDashboardView(false)}
              />
            </div>
          ) : (
            <ExamInterface
              questions={results}
              testTitle={currentTestTitle || 'Generated Note Quiz'}
              testId={currentTestId}
              onUpdateTitle={setCurrentTestTitle}
              attempts={attempts}
              onAnswer={handleAnswer}
              onClearAnswer={handleClearAnswer}
              onSubmitTest={handleSubmitExam}
              isSubmitted={isExamSubmitted}
              onViewAnalytics={() => setIsDashboardView(true)}
              onSaveToLibrary={handleSaveTest}
              isSaving={isSaving}
              isSaved={!!currentTestId || saveSuccess}
              onExportJSON={exportJSON}
              onReset={resetAll}
              userLoggedIn={!!auth.currentUser}
            />
          )}
        </motion.div>
      )}
    </div>
  );
}

const GeneratedQuestionCard = React.memo(({ question, index }: { question: ExtractedQuestion, index: number }) => {
  const [showExplanation, setShowExplanation] = useState(false);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);

  const handleOptionClick = (key: string) => {
    if (selectedOption || showExplanation) return;
    const value = question.options?.[key as keyof typeof question.options];
    setSelectedOption(key);
    setShowExplanation(true);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm rounded-xl p-5 md:p-8 flex flex-col transition-colors">
       <div className="flex flex-wrap items-center justify-between mb-6 gap-4">
          <div className="flex items-center gap-3">
             <span className="px-3 py-1 bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 text-xs font-bold rounded-full border border-indigo-100 dark:border-indigo-500/30">
                Q{index + 1}
             </span>
             {question.subject && (
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest hidden sm:inline">
                   {question.subject}
                </span>
             )}
          </div>
          <div className="flex items-center gap-2">
             {question.difficulty && (
                <span className={cn(
                  "px-2 py-1 text-[10px] font-bold rounded uppercase tracking-widest",
                  question.difficulty?.toLowerCase() === 'hard' ? "text-rose-600 bg-rose-50 border border-rose-200 dark:text-rose-400 dark:bg-rose-500/10 dark:border-rose-500/30" :
                  question.difficulty?.toLowerCase() === 'medium' ? "text-amber-600 bg-amber-50 border border-amber-200 dark:text-amber-400 dark:bg-amber-500/10 dark:border-amber-500/30" :
                  "text-emerald-600 bg-emerald-50 border border-emerald-200 dark:text-emerald-400 dark:bg-emerald-500/10 dark:border-emerald-500/30"
                )}>
                  {question.difficulty}
                </span>
             )}
          </div>
       </div>

       <div className="text-lg md:text-xl font-semibold text-slate-900 dark:text-white leading-relaxed mb-6 prose dark:prose-invert max-w-none">
         <Markdown remarkPlugins={[remarkGfm]}>{question.question || '*Empty Question*'}</Markdown>
       </div>

       {question.options && Object.keys(question.options).length > 0 && (
         <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
           {Object.entries(question.options).map(([key, val]) => {
              if (!val) return null;
              
              const isCorrect = isOptionCorrect(key, String(val), question.correct_answer);
              const isSelected = selectedOption === key;

              let optionClasses = "bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/50 hover:bg-slate-100 dark:hover:bg-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500/50 text-slate-700 dark:text-slate-300 cursor-pointer";
              if (selectedOption || showExplanation) {
                if (isCorrect) {
                  optionClasses = "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-500/60 dark:border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.1)] text-emerald-900 dark:text-emerald-100 cursor-default ring-1 ring-emerald-500/20";
                } else if (isSelected) {
                  optionClasses = "bg-rose-50 dark:bg-rose-500/10 border-rose-500/60 dark:border-rose-500/50 shadow-[0_0_15px_rgba(244,63,94,0.1)] text-rose-900 dark:text-rose-100 cursor-default";
                } else {
                  optionClasses = "bg-slate-50 dark:bg-slate-800/30 border-slate-200 dark:border-slate-800/50 text-slate-400 dark:text-slate-600 opacity-60 cursor-default";
                }
              }

              return (
                 <div 
                    key={key} 
                    onClick={() => handleOptionClick(key)}
                    className={cn(
                      "flex items-start p-4 rounded-lg border transition-all duration-200 relative group/option",
                      optionClasses
                    )}
                 >
                    <span className={cn(
                      "font-mono text-sm font-bold mr-4 mt-0.5",
                      (isCorrect && (selectedOption || showExplanation)) ? "text-emerald-600 dark:text-emerald-400" :
                      (isSelected && !isCorrect) ? "text-rose-600 dark:text-rose-400" :
                      "text-indigo-600 dark:text-indigo-500"
                    )}>
                       {key})
                    </span>
                    <span className="flex-1 text-[15px] font-medium leading-snug">{String(val)}</span>
                    
                    {(selectedOption || showExplanation) && isCorrect && (
                      <CheckCircle2 size={16} className="text-emerald-500 absolute right-4 top-1/2 -translate-y-1/2" />
                    )}
                    {(selectedOption || showExplanation) && isSelected && !isCorrect && (
                      <X size={16} className="text-rose-500 absolute right-4 top-1/2 -translate-y-1/2" />
                    )}
                 </div>
              );
           })}
         </div>
       )}

       <div className="mt-4 pt-6 border-t border-slate-200 dark:border-slate-800">
         <button
           onClick={() => setShowExplanation(!showExplanation)}
           className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
         >
           <ChevronDown size={14} className={cn("transition-transform", showExplanation && "rotate-180")} />
           {showExplanation ? 'Hide Answer & Explanation' : 'View Answer & Explanation'}
         </button>

         <AnimatePresence>
            {showExplanation && (
              <motion.div
                 initial={{ height: 0, opacity: 0 }}
                 animate={{ height: 'auto', opacity: 1 }}
                 exit={{ height: 0, opacity: 0 }}
                 className="overflow-hidden mt-6"
              >
                 <div className="p-6 bg-indigo-50 dark:bg-indigo-900/20 border-l-4 border-indigo-500 dark:border-indigo-400 rounded-r-xl rounded-bl-xl shadow-sm">
                    <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-4 mb-4 pb-4 border-b border-indigo-200 dark:border-indigo-800/50">
                       <span className="text-xs font-bold uppercase tracking-widest text-indigo-700 dark:text-indigo-300">Correct Answer</span>
                       <div className="text-sm font-semibold text-slate-900 dark:text-white bg-white dark:bg-indigo-950/50 px-3 py-1.5 rounded-md border border-indigo-100 dark:border-indigo-500/20 shadow-sm">
                         {question.correct_answer}
                       </div>
                    </div>
                    <div className="text-[15px] text-slate-800 dark:text-indigo-100/90 leading-relaxed font-medium prose dark:prose-invert max-w-none">
                       <Markdown remarkPlugins={[remarkGfm]}>{question.explanation || '*No explanation provided*'}</Markdown>
                    </div>
                 </div>
              </motion.div>
            )}
         </AnimatePresence>
       </div>
    </div>
  );
});
