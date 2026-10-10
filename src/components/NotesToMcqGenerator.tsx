import React, { useState, useRef, DragEvent, ChangeEvent } from 'react';
import { 
  FileUp, 
  BookOpenCheck, 
  Loader2, 
  AlertTriangle, 
  FileText, 
  Image as ImageIcon, 
  X, 
  Check,
  CheckCircle2, 
  ChevronDown, 
  ChevronLeft, 
  Save, 
  BrainCircuit, 
  Download,
  Globe,
  Plus,
  Sparkles
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ExtractedQuestion } from '../types';
import { processNotesForMCQ } from '../geminiNotes';
import { cn } from '../lib/utils';
import { auth, saveTest, saveTestAttempt } from '../firebase';
import { isOptionCorrect } from '../App';
import { ExamInterface } from './ExamInterface';
import { AnalyticsDashboard } from './AnalyticsDashboard';
import { NotesHero } from './NotesHero';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export function NotesToMcqGenerator() {
  const [files, setFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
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

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isProcessing) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const validateAndAddFiles = (incomingFiles: FileList | File[]) => {
    const list = Array.from(incomingFiles);
    const valid = list.filter(
      (f) => f.type.includes('image/') || f.type === 'application/pdf'
    );
    if (valid.length < list.length) {
      setError("Some files were skipped. Only PDFs and images (PNG, JPG, WebP) under 10MB are supported.");
    }
    setFiles((prev) => {
      const combined = [...prev, ...valid];
      if (combined.length > 5) {
        setError("Maximum of 5 files allowed for Notes to MCQ.");
        return combined.slice(0, 5);
      }
      return combined;
    });
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (isProcessing) return;

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      validateAndAddFiles(e.dataTransfer.files);
    }
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      validateAndAddFiles(e.target.files);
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
          if (typeof data.isExamSubmitted === 'boolean') {
            setIsExamSubmitted(data.isExamSubmitted);
            // Unfinished quiz must never auto-open analytics; analytics appears only after valid completion
            setIsDashboardView(data.isExamSubmitted ? (typeof data.isDashboardView === 'boolean' ? data.isDashboardView : true) : false);
          }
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
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -15 }}
          className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-4"
        >
          {/* Top Hero Section matching referenced design */}
          <NotesHero />

          {/* Error notification banner */}
          {error && (
            <div className="mb-6 p-4 rounded-xl bg-rose-950/80 border border-rose-800/80 text-rose-200 text-xs sm:text-sm flex items-start justify-between gap-3 shadow-lg">
              <div className="flex items-center gap-2.5">
                <AlertTriangle size={18} className="text-rose-400 shrink-0" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => setError(null)}
                className="p-1 hover:bg-rose-900 rounded text-rose-300 hover:text-white transition-colors"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* Main 2-Column Section (~2:1 grid on desktop) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch mb-6">
            {/* Left Column: Expansive Upload Dropzone (8 cols on lg) */}
            <div className="lg:col-span-8 bg-[#0B0A1F] rounded-2xl border border-[#1E1938] p-6 sm:p-8 flex flex-col justify-between shadow-xl relative overflow-hidden group">
              {/* Ambient subtle glow */}
              <div className="absolute top-0 right-0 w-80 h-80 bg-purple-500/5 rounded-full blur-3xl pointer-events-none" />

              {/* Hidden File Input */}
              <input
                type="file"
                multiple
                accept="application/pdf,image/png,image/jpeg,image/webp"
                className="hidden"
                ref={fileInputRef}
                onChange={handleFileInputChange}
              />

              {/* Dropzone Container */}
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`relative rounded-xl border-2 border-dashed transition-all duration-200 cursor-pointer p-8 sm:p-12 flex flex-col items-center justify-center text-center ${
                  isDragging
                    ? 'border-[#A855F7] bg-purple-950/25 shadow-[0_0_25px_rgba(168,85,247,0.25)]'
                    : 'border-[#2D1B54] hover:border-purple-400/70 bg-[#100C2A]/60 hover:bg-[#150F38]/80'
                }`}
              >
                {/* Glowing Upload Icon Box */}
                <div className="w-14 h-14 rounded-xl bg-purple-500/10 border border-purple-400/40 text-[#C084FC] flex items-center justify-center mb-4 shadow-[0_0_20px_rgba(168,85,247,0.25)] group-hover:scale-105 transition-transform">
                  <FileUp size={28} />
                </div>

                {/* Drag & drop prompt */}
                <h3 className="text-base sm:text-lg font-bold text-white mb-1">
                  Drag & drop your study notes here
                </h3>
                <p className="text-xs text-[#94A3B8] mb-5">
                  or click to browse
                </p>

                {/* Gradient Browse Button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    fileInputRef.current?.click();
                  }}
                  className="px-8 py-2.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#4F46E5] hover:from-[#6D28D9] hover:to-[#4338CA] text-white font-bold text-xs uppercase tracking-wider shadow-[0_0_20px_rgba(124,58,237,0.35)] transition-all transform hover:scale-[1.02] active:scale-[0.98] mb-4"
                >
                  Browse Files
                </button>

                {/* Format description */}
                <span className="text-[11px] text-[#64748B] font-mono">
                  Supported: PDF, JPG, PNG (Max 5 files, 10MB)
                </span>
              </div>

              {/* Selected Files List (When files are added) */}
              {files.length > 0 && (
                <div className="mt-5 pt-4 border-t border-[#1E1938]">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-mono font-bold tracking-wider text-[#94A3B8] uppercase">
                      Selected Material ({files.length} {files.length === 1 ? 'file' : 'files'})
                    </span>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-xs text-[#C084FC] hover:underline flex items-center gap-1 font-semibold"
                    >
                      <Plus size={14} /> Add More
                    </button>
                  </div>

                  <div className="max-h-44 overflow-y-auto space-y-2 pr-1">
                    {files.map((file, idx) => (
                      <div
                        key={`${file.name}-${idx}`}
                        className="flex items-center justify-between p-2.5 rounded-lg bg-[#100C2A] border border-[#1E1938] hover:border-[#2D1B54] transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {file.type.includes('pdf') ? (
                            <FileText size={16} className="text-rose-400 shrink-0" />
                          ) : (
                            <ImageIcon size={16} className="text-purple-400 shrink-0" />
                          )}
                          <span className="text-xs text-white truncate font-medium">
                            {file.name}
                          </span>
                          <span className="text-[10px] text-slate-500 font-mono shrink-0">
                            {(file.size / (1024 * 1024)).toFixed(2)} MB
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeFile(idx)}
                          className="p-1 text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 rounded transition-colors ml-2"
                          title="Remove file"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right Column: Feature Checklist Card (4 cols on lg) */}
            <div className="lg:col-span-4 bg-[#0B0A1F] rounded-2xl border border-[#1E1938] p-6 sm:p-8 flex flex-col justify-center shadow-xl">
              <div className="space-y-6">
                {/* Feature 1 */}
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-400/50 text-[#C084FC] flex items-center justify-center shadow-[0_0_15px_rgba(168,85,247,0.25)] shrink-0">
                    <Check size={20} strokeWidth={3} />
                  </div>
                  <div>
                    <h4 className="text-sm sm:text-base font-bold text-white tracking-wide">
                      Analyze Concepts
                    </h4>
                  </div>
                </div>

                {/* Feature 2 */}
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-400/50 text-[#C084FC] flex items-center justify-center shadow-[0_0_15px_rgba(168,85,247,0.25)] shrink-0">
                    <Check size={20} strokeWidth={3} />
                  </div>
                  <div>
                    <h4 className="text-sm sm:text-base font-bold text-white tracking-wide">
                      Auto Detect Topics
                    </h4>
                  </div>
                </div>

                {/* Feature 3 */}
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-400/50 text-[#C084FC] flex items-center justify-center shadow-[0_0_15px_rgba(168,85,247,0.25)] shrink-0">
                    <Check size={20} strokeWidth={3} />
                  </div>
                  <div>
                    <h4 className="text-sm sm:text-base font-bold text-white tracking-wide">
                      Generate MCQs
                    </h4>
                  </div>
                </div>

                {/* Feature 4 */}
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-400/50 text-[#C084FC] flex items-center justify-center shadow-[0_0_15px_rgba(168,85,247,0.25)] shrink-0">
                    <Check size={20} strokeWidth={3} />
                  </div>
                  <div>
                    <h4 className="text-sm sm:text-base font-bold text-white tracking-wide">
                      Smart Explanations
                    </h4>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Control Bar */}
          <div className="bg-[#0B0A1F] rounded-2xl border border-[#1E1938] px-6 py-4 sm:py-5 flex flex-col lg:flex-row items-center justify-between gap-4 shadow-xl">
            {/* Left side: Ground with Web Search & Question Count */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 sm:gap-6 w-full lg:w-auto">
              {/* Ground with Web Search */}
              <label className="flex items-center gap-3 cursor-pointer group select-none">
                <div className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 flex items-center justify-center shrink-0 group-hover:text-slate-300 transition-colors">
                  <Globe size={18} />
                </div>

                <div className="relative flex items-center justify-center shrink-0">
                  <input
                    type="checkbox"
                    checked={useGoogleSearch}
                    onChange={(e) => setUseGoogleSearch(e.target.checked)}
                    className="peer sr-only"
                  />
                  <div className="w-12 h-6 bg-slate-800 border border-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-6 peer-checked:bg-gradient-to-r peer-checked:from-purple-600 peer-checked:to-indigo-600 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all after:shadow-sm" />
                </div>

                <div className="flex flex-col">
                  <span className="text-xs sm:text-sm font-semibold text-white tracking-wide">
                    Ground with Web Search
                  </span>
                  <span className="text-[11px] text-[#94A3B8] font-mono">
                    Enhance accuracy context
                  </span>
                </div>
              </label>

              <div className="hidden sm:block w-px h-8 bg-[#1E1938]" />

              {/* Question Count Selector */}
              <div className="flex items-center justify-between sm:justify-start gap-3">
                <div className="flex flex-col">
                  <span className="text-xs font-semibold text-white tracking-wide">
                    Question Count
                  </span>
                  <span className="text-[11px] text-[#94A3B8] font-mono">
                    Target MCQs
                  </span>
                </div>

                <div className="flex items-center gap-1.5 bg-[#120F2E] p-1 rounded-xl border border-[#2D1B54]">
                  {[5, 10, 15, 20].map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setQuestionCount(count)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-all ${
                        questionCount === count
                          ? 'bg-[#7C3AED] text-white shadow-[0_0_10px_rgba(124,58,237,0.5)]'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {count}
                    </button>
                  ))}
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Math.max(1, Math.min(50, parseInt(e.target.value) || 10)))}
                    className="w-12 h-6 bg-transparent text-center text-xs font-mono font-bold text-white focus:outline-none border-l border-[#2D1B54] pl-1"
                    title="Custom count (1-50)"
                  />
                </div>
              </div>
            </div>

            {/* Right side: Generate Button */}
            <button
              type="button"
              onClick={handleGenerate}
              disabled={files.length === 0 || isProcessing}
              className="w-full lg:w-auto h-12 px-8 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#A855F7] hover:from-[#6D28D9] hover:to-[#9333EA] text-white font-bold text-sm tracking-wider uppercase flex items-center justify-center gap-2.5 shadow-[0_0_25px_rgba(168,85,247,0.35)] disabled:opacity-40 disabled:shadow-none disabled:cursor-not-allowed transition-all transform hover:scale-[1.02] active:scale-[0.98]"
            >
              <Sparkles size={18} className="text-white" />
              <span>Generate MCQs</span>
            </button>
          </div>
        </motion.div>
      )}

      {isProcessing && (
        <div className="w-full max-w-2xl mx-auto py-16 px-4 flex flex-col items-center justify-center">
          <div className="w-full p-8 rounded-2xl bg-[#0B0A1F] border border-[#2D1B54] shadow-[0_0_40px_rgba(168,85,247,0.2)] flex flex-col items-center text-center relative overflow-hidden animate-in fade-in duration-300">
            {/* Ambient subtle glow */}
            <div className="absolute inset-0 bg-gradient-to-b from-purple-500/10 to-transparent pointer-events-none" />

            <div className="relative w-20 h-20 mb-6 flex items-center justify-center">
              <div className="absolute inset-0 border-4 border-purple-500/20 rounded-full animate-pulse" />
              <div className="absolute inset-0 border-4 border-t-[#C084FC] border-r-purple-500 border-b-transparent border-l-transparent rounded-full animate-spin" />
              <BrainCircuit size={32} className="text-[#C084FC] animate-pulse" />
            </div>

            <h3 className="text-xl sm:text-2xl font-bold text-white mb-2 tracking-wide">
              Analyzing Study Material
            </h3>
            <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto mb-6 leading-relaxed">
              Synthesizing core concepts, crafting plausible distractors, and writing step-by-step rationale...
            </p>

            {/* Visual Progress Bar */}
            <div className="w-full max-w-md bg-[#050414] h-2.5 rounded-full overflow-hidden p-0.5 border border-[#2D1B54]">
              <div className="bg-gradient-to-r from-purple-600 via-[#C084FC] to-indigo-500 h-full rounded-full animate-pulse w-3/4 shadow-[0_0_12px_rgba(192,132,252,0.6)]" />
            </div>
            <span className="text-[11px] font-mono text-[#C084FC] mt-3 font-semibold">
              Generating {questionCount} Exam-Style Questions
            </span>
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
            <AnalyticsDashboard
              results={results}
              attempts={attempts}
              timeSpentSeconds={timeSpent}
              testTitle={currentTestTitle || 'Generated Note Quiz'}
              testCategory="Notes to MCQ Quiz"
              candidateName={auth.currentUser?.displayName || (auth.currentUser?.email ? auth.currentUser.email.split('@')[0] : 'Cadet')}
              candidateEmail={auth.currentUser?.email || undefined}
              onBackToExam={() => setIsDashboardView(false)}
              onReviewMistakes={() => setIsDashboardView(false)}
              onReviewAll={() => setIsDashboardView(false)}
            />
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
              candidateName={auth.currentUser?.displayName || (auth.currentUser?.email ? auth.currentUser.email.split('@')[0] : 'Cadet')}
              candidateEmail={auth.currentUser?.email || undefined}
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
