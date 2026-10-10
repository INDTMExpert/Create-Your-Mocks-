import React, { useState, useRef, ChangeEvent, useEffect, Suspense, lazy } from 'react';
import { FileUp, BookOpenCheck, Settings, Search, CheckCircle2, AlertTriangle, FileText, Download, X, SearchCheck, ChevronDown, ChevronLeft, Check, Loader2, Image as ImageIcon, BarChart2, Target, LogIn, LogOut, Save, Library, Trash2, Edit2, Play, BrainCircuit, Folder, FolderOpen, MoreHorizontal, MoveRight, CheckSquare, User as UserIcon, Sparkles, Home } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { processDocument } from './gemini';
import { ExtractedQuestion, TestAttemptRecord } from './types';
import { cn } from './lib/utils';
import { sanitizeQuestionsEnglishOnly } from './lib/languageSanitizer';
import { auth, signInWithGoogle, logoutUser, saveTest, getSavedTests, deleteTest, updateTestTitleAndCategory, updateTestType, updateMultipleTestTypes, SavedTest } from './firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

import { HomePage } from './components/HomePage';
import { SAMPLE_TESTS, SampleTestConfig } from './lib/sampleTests';
import { PaperScannerView } from './components/PaperScannerView';
import { LibraryView } from './components/LibraryView';

const NotesToMcqGenerator = lazy(() => import('./components/NotesToMcqGenerator').then(module => ({ default: module.NotesToMcqGenerator })));

import { ProfileView } from './components/ProfileView';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { ExamInterface } from './components/ExamInterface';
import { isOptionCorrect } from './lib/examUtils';
export { isOptionCorrect };
import { saveTestAttempt } from './firebase';

import { getTestAttempts } from './firebase';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [appView, setAppView] = useState<'home' | 'create' | 'library' | 'notes' | 'profile'>('home');
  
  const [files, setFiles] = useState<File[]>([]);
  const [useGoogleSearch, setUseGoogleSearch] = useState<boolean>(true);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [results, setResults] = useState<ExtractedQuestion[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempts, setAttempts] = useState<Record<number, { selected: string, isCorrect: boolean }>>({});
  const [isDashboardView, setIsDashboardView] = useState<boolean>(false);
  const [isExamSubmitted, setIsExamSubmitted] = useState<boolean>(false);
  const [reviewFilterMode, setReviewFilterMode] = useState<'all' | 'mistakes' | 'correct' | 'skipped'>('all');
  const [targetQuestionIndex, setTargetQuestionIndex] = useState<number>(0);
  const [hasAutoTransitioned, setHasAutoTransitioned] = useState<boolean>(false);
  
  const [startTime, setStartTime] = useState<number | null>(null);
  const [timeSpent, setTimeSpent] = useState<number>(0);
  const [testHistory, setTestHistory] = useState<TestAttemptRecord[]>([]);
  
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [currentTestTitle, setCurrentTestTitle] = useState('');
  const [currentTestId, setCurrentTestId] = useState<string | null>(null);

  const [scanProgress, setScanProgress] = useState<{
    batch: number;
    questionsCount: number;
    status: string;
    canStopEarly?: boolean;
  } | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selectedFiles = Array.from(e.target.files);
      const validFiles = selectedFiles.filter((f: File) => f.type.includes('image/') || f.type === 'application/pdf');
      if (validFiles.length < selectedFiles.length) {
        setError('Some files were rejected. Only images and PDFs are supported.');
      } else {
        setError(null);
      }
      setFiles(prev => [...prev, ...validFiles]);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  const startExtraction = async () => {
    if (files.length === 0) return;
    setIsProcessing(true);
    setError(null);
    setSaveSuccess(false);
    setCurrentTestId(null);
    setAttempts({});
    setIsDashboardView(false);
    setHasAutoTransitioned(false);

    const abortController = new AbortController();
    abortControllerRef.current = abortController;
    setScanProgress({
      batch: 1,
      questionsCount: 0,
      status: 'Initializing high-capacity scanner and analyzing document structure...',
      canStopEarly: false,
    });

    try {
      const extracted = await processDocument(files, useGoogleSearch, {
        onProgress: (info) => {
          setScanProgress({
            batch: info.batchNumber,
            questionsCount: info.questionsCount,
            status: info.status,
            canStopEarly: info.canStopEarly,
          });
        },
        signal: abortController.signal,
      });

      if (extracted.length === 0) {
        setError("No questions could be extracted from the document. Please ensure the scan is clear.");
        return;
      }

      setResults(extracted);
      if (files.length > 0) {
        let title = files[0].name;
        if (files.length > 1) title += ` and ${files.length - 1} more`;
        title = title.replace(/\.[^/.]+$/, ""); // Remove extension
        setCurrentTestTitle(title);
      }
    } catch (err: any) {
      if (err.name === 'AbortError') {
        // Stopped by user
      } else {
        console.error(err);
        setError(err?.message || "Failed to extract data. Please try again or reduce file size.");
      }
    } finally {
      setIsProcessing(false);
      setScanProgress(null);
      abortControllerRef.current = null;
    }
  };

  const handleStopScanningEarly = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  };

  const handleSaveTest = async () => {
    if (!user || !results || results.length === 0) return;
    setIsSaving(true);
    let category = 'Mixed / General';
    try {
      const subjects = Array.from(new Set(results.map((q: any) => q.subject).filter(Boolean)));
      if (subjects.length === 1) {
        category = subjects[0] as string;
      } else if (subjects.length > 1) {
        category = `Mixed (${subjects.length} subjects)`;
      }
    } catch (err) {}

    try {
      const id = await saveTest(user.uid, currentTestTitle || 'Untitled Test', category, results);
      if (id) setCurrentTestId(id);
      setSaveSuccess(true);
    } catch (err: any) {
      setError("Failed to save test to library: " + (err.message || 'Unknown Error'));
    } finally {
      setIsSaving(false);
    }
  };

  const loadTest = (test: SavedTest) => {
    try {
      const decodedQuestions = test.questions || JSON.parse(test.questionsStringified);
      const englishQuestions = sanitizeQuestionsEnglishOnly(decodedQuestions);
      setResults(englishQuestions);
      setCurrentTestTitle(test.title);
      setCurrentTestId(test.id);
      setFiles([]); // No files associated anymore
      setAttempts({});
      setIsDashboardView(false);
      setIsExamSubmitted(false);
      setReviewFilterMode('all');
      setHasAutoTransitioned(false);
      setAppView('create');
      setSaveSuccess(true);
      setError(null);
    } catch (err) {
      console.error("Failed to load test questions", err);
    }
  };

  const ACTIVE_TEST_STORAGE_KEY = 'cym_active_test_session';

  // Restore active session on load so in-progress or paused tests never disappear
  useEffect(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_TEST_STORAGE_KEY);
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
          if (data.startTime) setStartTime(data.startTime);
          if (data.reviewFilterMode) setReviewFilterMode(data.reviewFilterMode);
        }
      }
    } catch (e) {
      console.warn("Failed to restore test session from storage", e);
    }
  }, []);

  // Synchronize changes to localStorage
  useEffect(() => {
    try {
      if (results && results.length > 0) {
        localStorage.setItem(ACTIVE_TEST_STORAGE_KEY, JSON.stringify({
          results,
          currentTestTitle,
          currentTestId,
          attempts,
          isExamSubmitted,
          isDashboardView,
          timeSpent,
          startTime,
          reviewFilterMode
        }));
      } else {
        localStorage.removeItem(ACTIVE_TEST_STORAGE_KEY);
      }
    } catch (e) {
      console.warn("Failed to persist test session", e);
    }
  }, [results, currentTestTitle, currentTestId, attempts, isExamSubmitted, isDashboardView, timeSpent, startTime, reviewFilterMode]);

  const resetAll = () => {
    try {
      localStorage.removeItem(ACTIVE_TEST_STORAGE_KEY);
    } catch {}
    setFiles([]);
    setResults(null);
    setError(null);
    setAttempts({});
    setIsDashboardView(false);
    setIsExamSubmitted(false);
    setReviewFilterMode('all');
    setHasAutoTransitioned(false);
    setSaveSuccess(false);
    setCurrentTestTitle('');
    setCurrentTestId(null);
    setStartTime(null);
    setTimeSpent(0);
    setAppView('home');
  };

  const handleStartSampleTest = (sample: SampleTestConfig) => {
    setResults(sample.questions);
    setCurrentTestTitle(sample.title);
    setCurrentTestId(sample.id);
    setFiles([]);
    setAttempts({});
    setIsDashboardView(false);
    setIsExamSubmitted(false);
    setReviewFilterMode('all');
    setTimeSpent(0);
    setStartTime(Date.now());
    setTargetQuestionIndex(0);
    setHasAutoTransitioned(false);
    setAppView('create');
    setSaveSuccess(true);
    setError(null);
  };

  const activeTestSession = results && results.length > 0 ? {
    title: currentTestTitle || 'In-Progress CBT Mock Test',
    questionCount: results.length,
    completedCount: Object.keys(attempts).length,
    isSubmitted: isExamSubmitted,
  } : null;

  const handleAnswer = React.useCallback((index: number, optionKey: string, isCorrect: boolean) => {
    setAttempts(prev => ({
      ...prev,
      [index]: { selected: optionKey, isCorrect }
    }));
  }, []);

  const handleClearAnswer = React.useCallback((index: number) => {
    setAttempts(prev => {
      const next = { ...prev };
      delete next[index];
      return next;
    });
  }, []);

  const handleSubmitExam = React.useCallback((spentSeconds: number) => {
    setIsExamSubmitted(true);
    setTimeSpent(spentSeconds);
    if (user && results) {
      saveCurrentAttempt(spentSeconds, attempts);
    }
  }, [user, results, attempts, currentTestId, currentTestTitle, startTime]);

  const handleRetakeExam = React.useCallback(() => {
    setAttempts({});
    setIsExamSubmitted(false);
    setIsDashboardView(false);
    setReviewFilterMode('all');
    setTargetQuestionIndex(0);
    setTimeSpent(0);
    setStartTime(Date.now());
  }, []);

  useEffect(() => {
    if (results && results.length > 0 && !isDashboardView && startTime === null) {
      setStartTime(Date.now());
    }
  }, [results, isDashboardView, startTime]);
  
  const saveCurrentAttempt = async (spentSeconds: number, currentAttempts: Record<number, { selected: string, isCorrect: boolean }> = attempts) => {
    if (!user || !results) return;
    const correctCount = Object.values(currentAttempts).filter(a => a.isCorrect).length;
    const incorrectCount = Object.keys(currentAttempts).length - correctCount;
    const skippedCount = results.length - Object.keys(currentAttempts).length;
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
       if (currentAttempts[idx]?.isCorrect) {
          subjectScores[sub].correct++;
          topicScores[topic].correct++;
       }
    });

    try {
      await saveTestAttempt(user.uid, {
        testId: currentTestId || 'unknown',
        title: currentTestTitle || 'Quiz',
        category: 'Mixed',
        startTime: startTime || Date.now(),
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
    } catch (error) {
      console.error("Failed to save attempt analytics", error);
    }
  };
  
  useEffect(() => {
    if (isDashboardView && user) {
      getTestAttempts(user.uid).then(attemptsData => {
         setTestHistory(attemptsData);
      }).catch(console.error);
    }
  }, [isDashboardView, user]);

  const handleViewAnalytics = () => {
    setIsDashboardView(true);
    if (startTime && timeSpent === 0) {
      const finalTimeSpent = Math.floor((Date.now() - startTime) / 1000);
      setTimeSpent(finalTimeSpent);
      if (user && currentTestId && !hasAutoTransitioned) {
         saveCurrentAttempt(finalTimeSpent);
      }
    }
  };

  const exportJSON = () => {
    if (!results) return;
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(results, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", "extracted_questions.json");
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  return (
    <div className="min-h-[100dvh] bg-[#030816] text-[#F8FAFC] font-sans flex flex-col selection:bg-cyan-500/30 selection:text-white transition-colors duration-300">
      <header className="bg-[#050C1F]/90 backdrop-blur-md border-b border-[#16233B] sticky top-0 z-40 w-full shrink-0">
        <div className={cn("mx-auto h-16 flex items-center justify-between transition-all px-4 sm:px-6 lg:px-8", results && appView === 'create' ? "w-full" : "max-w-7xl")}>
          {/* Logo brand matching reference */}
          <div className="flex items-center gap-3 cursor-pointer select-none" onClick={() => setAppView('home')}>
            <div className="w-10 h-10 bg-cyan-500/15 rounded-xl flex items-center justify-center border border-cyan-400/60 shadow-[0_0_15px_rgba(0,212,255,0.35)]">
              <BookOpenCheck size={20} className="text-[#00D4FF]" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-white uppercase flex items-center gap-1.5">
                <span>CREATE YOUR</span>
                <span className="text-[#00D4FF] drop-shadow-[0_0_12px_rgba(0,212,255,0.4)]">MOCK</span>
              </h1>
              <p className="text-[9px] text-[#94A3B8] uppercase tracking-widest font-semibold hidden sm:block">
                Your Questions/Notes to Our Mocks
              </p>
            </div>
          </div>
          
          {/* Centered navigation tabs matching reference image */}
          <nav className="flex items-center gap-1 sm:gap-2">
            <button
              onClick={() => setAppView('home')}
              className={cn(
                "flex items-center gap-2 px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold transition-all",
                appView === 'home'
                  ? "bg-[#0B152A] border border-cyan-400 text-white shadow-[0_0_15px_rgba(0,212,255,0.25)]"
                  : "text-slate-400 hover:text-white hover:bg-slate-900/60"
              )}
            >
              <Home size={15} className={appView === 'home' ? "text-[#00D4FF]" : ""} />
              <span>Home</span>
            </button>

            <button
              onClick={() => setAppView('create')}
              className={cn(
                "flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all",
                appView === 'create'
                  ? "bg-[#0B152A] border border-cyan-400 text-white shadow-[0_0_15px_rgba(0,212,255,0.25)]"
                  : "text-slate-400 hover:text-white hover:bg-slate-900/60"
              )}
            >
              <FileUp size={15} className={appView === 'create' ? "text-[#00D4FF]" : ""} />
              <span className="hidden sm:inline">Paper Scanner</span>
            </button>

            <button
              onClick={() => setAppView('notes')}
              className={cn(
                "flex items-center gap-2 px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold transition-all",
                appView === 'notes'
                  ? "bg-[#0B152A] border border-[#A855F7] text-white shadow-[0_0_15px_rgba(168,85,247,0.35)]"
                  : "text-slate-400 hover:text-white hover:bg-slate-900/60"
              )}
            >
              <BrainCircuit size={15} className={appView === 'notes' ? "text-[#C084FC]" : ""} />
              <span className="hidden sm:inline">Notes to MCQ</span>
            </button>

            <button
              onClick={() => setAppView(appView === 'library' ? 'home' : 'library')}
              className={cn(
                "flex items-center gap-2 px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold transition-all",
                appView === 'library'
                  ? "bg-[#0B152A] border border-cyan-400 text-white shadow-[0_0_15px_rgba(0,212,255,0.25)]"
                  : "text-slate-400 hover:text-white hover:bg-slate-900/60"
              )}
            >
              <Library size={15} className={appView === 'library' ? "text-[#00D4FF]" : ""} />
              <span className="hidden md:inline">My Tests</span>
            </button>

            <button
              onClick={() => setAppView(appView === 'profile' ? 'home' : 'profile')}
              className={cn(
                "flex items-center gap-2 px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold transition-all",
                appView === 'profile'
                  ? "bg-[#0B152A] border border-cyan-400 text-white shadow-[0_0_15px_rgba(0,212,255,0.25)]"
                  : "text-slate-400 hover:text-white hover:bg-slate-900/60"
              )}
            >
              <UserIcon size={15} className={appView === 'profile' ? "text-[#00D4FF]" : ""} />
              <span className="hidden md:inline">Profile</span>
            </button>
          </nav>

          {/* User Profile Avatar / Sign In */}
          <div className="flex items-center gap-3">
            {user ? (
              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => setAppView(appView === 'profile' ? 'create' : 'profile')}
                  className="relative w-9 h-9 rounded-full ring-2 ring-cyan-500/60 shadow-[0_0_12px_rgba(0,212,255,0.35)] overflow-hidden transition-transform hover:scale-105"
                  title={user.displayName || user.email || 'Profile'}
                >
                  {user.photoURL ? (
                    <img src={user.photoURL} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-cyan-900/60 text-cyan-300 font-bold flex items-center justify-center text-xs">
                      {user.displayName?.charAt(0) || 'U'}
                    </div>
                  )}
                </button>
                <button
                  onClick={logoutUser}
                  className="hidden sm:flex p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-rose-400 hover:border-rose-900 transition-colors"
                  title="Sign Out"
                >
                  <LogOut size={15} />
                </button>
              </div>
            ) : (
              <button
                onClick={async () => {
                  try {
                    await signInWithGoogle();
                  } catch (err: any) {
                    setError(err.message || 'Login failed');
                  }
                }}
                className="px-3.5 py-1.5 rounded-xl bg-cyan-500/10 border border-cyan-400/40 text-[#00D4FF] hover:bg-cyan-500/20 font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-[0_0_12px_rgba(0,212,255,0.2)] transition-all"
              >
                <LogIn size={13} />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className={cn(
        "flex-1 w-full mx-auto transition-all",
        results && appView === 'create'
          ? "max-w-none px-2 sm:px-4 lg:px-6 py-2 sm:py-4 pb-20 sm:pb-8"
          : appView === 'library'
          ? "w-full max-w-[1920px] px-2 sm:px-4 lg:px-6 xl:px-8 py-3 md:py-5 pb-20"
          : "max-w-7xl px-4 sm:px-6 lg:px-8 py-6 md:py-8 pb-20"
      )}>
        <AnimatePresence mode="wait">
          {appView === 'profile' && user ? (
             <ProfileView
               key="profile"
               user={user}
               onNavigateTests={() => setAppView('library')}
               onNavigateScanner={() => setAppView('create')}
               onNavigateNotes={() => setAppView('notes')}
             />
          ) : appView === 'library' ? (
             <LibraryView
               key="library"
               user={user as User}
               onLoadTest={loadTest}
               onNavigateCreate={() => setAppView('create')}
               onNavigateNotes={() => setAppView('notes')}
             />
          ) : appView === 'notes' ? (
             <Suspense fallback={
               <div className="w-full h-[60vh] flex flex-col items-center justify-center -mt-10">
                 <Loader2 size={32} className="animate-spin text-indigo-500 mb-4" />
                 <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Loading AI Generator...</p>
               </div>
             }>
               <NotesToMcqGenerator key="notes" />
             </Suspense>
          ) : appView === 'create' && results ? (
            <motion.div
              key="results"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col gap-6"
            >
              {isDashboardView ? (
                <AnalyticsDashboard
                  results={results}
                  attempts={attempts}
                  timeSpentSeconds={timeSpent}
                  testHistory={testHistory}
                  testTitle={currentTestTitle || 'Competitive Mock Test'}
                  testCategory="Paper Scanner Mock"
                  candidateName={user?.displayName || (user?.email ? user.email.split('@')[0] : 'Cadet')}
                  candidateEmail={user?.email || undefined}
                  onBackToExam={() => setIsDashboardView(false)}
                  onReviewMistakes={() => {
                    setReviewFilterMode('mistakes');
                    setIsDashboardView(false);
                  }}
                  onReviewAll={() => {
                    setReviewFilterMode('all');
                    setIsDashboardView(false);
                  }}
                  onSelectQuestion={(idx) => {
                    setTargetQuestionIndex(idx);
                    setReviewFilterMode('all');
                    setIsDashboardView(false);
                  }}
                  onRetakeTest={handleRetakeExam}
                />
              ) : (
                <ExamInterface
                  questions={results}
                  testTitle={currentTestTitle || 'Competitive Mock Test'}
                  testId={currentTestId}
                  onUpdateTitle={setCurrentTestTitle}
                  attempts={attempts}
                  onAnswer={handleAnswer}
                  onClearAnswer={handleClearAnswer}
                  onSubmitTest={handleSubmitExam}
                  isSubmitted={isExamSubmitted}
                  initialReviewFilter={reviewFilterMode}
                  initialQuestionIndex={targetQuestionIndex}
                  onViewAnalytics={() => setIsDashboardView(true)}
                  onSaveToLibrary={user ? handleSaveTest : undefined}
                  isSaving={isSaving}
                  isSaved={!!currentTestId || saveSuccess}
                  onExportJSON={exportJSON}
                  onReset={resetAll}
                  userLoggedIn={!!user}
                  candidateName={user?.displayName || (user?.email ? user.email.split('@')[0] : 'Cadet')}
                  candidateEmail={user?.email || undefined}
                />
              )}
            </motion.div>
          ) : appView === 'create' && !results ? (
            <motion.div
              key="upload"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="w-full"
            >
              <PaperScannerView
                files={files}
                onFilesChange={setFiles}
                useGoogleSearch={useGoogleSearch}
                onToggleSearch={setUseGoogleSearch}
                isProcessing={isProcessing}
                onStartExtraction={startExtraction}
                scanProgress={scanProgress}
                onStopEarly={handleStopScanningEarly}
                error={error}
                onClearError={() => setError(null)}
              />
            </motion.div>
          ) : (
            <motion.div
              key="home"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="w-full"
            >
              <HomePage
                user={user}
                onNavigateScanner={() => setAppView('create')}
                onNavigateNotes={() => setAppView('notes')}
                onNavigateLibrary={() => setAppView('library')}
                onNavigateProfile={() => setAppView('profile')}
                onStartSampleTest={handleStartSampleTest}
                onLoadSavedTest={loadTest}
                activeTestSession={activeTestSession}
                onResumeActiveTest={() => {
                  setAppView('create');
                  setIsDashboardView(false);
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="sm:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#050C1F]/95 backdrop-blur-md border-t border-[#16233B] py-1.5 px-3 flex items-center justify-around shadow-lg">
        <button
          onClick={() => setAppView('home')}
          className={cn(
            "flex flex-col items-center gap-1 py-1 px-3 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors",
            appView === 'home' ? "text-cyan-400 font-extrabold" : "text-slate-400 hover:text-white"
          )}
        >
          <Home size={18} />
          <span>Home</span>
        </button>
        <button
          onClick={() => setAppView('create')}
          className={cn(
            "flex flex-col items-center gap-1 py-1 px-3 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors",
            appView === 'create' ? "text-cyan-400 font-extrabold" : "text-slate-400 hover:text-white"
          )}
        >
          <FileUp size={18} />
          <span>Scanner</span>
        </button>
        <button
          onClick={() => setAppView('notes')}
          className={cn(
            "flex flex-col items-center gap-1 py-1 px-3 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors",
            appView === 'notes' ? "text-[#C084FC] font-extrabold" : "text-slate-400 hover:text-white"
          )}
        >
          <BrainCircuit size={18} />
          <span>Notes AI</span>
        </button>
        {user ? (
          <>
            <button
              onClick={() => setAppView('library')}
              className={cn(
                "flex flex-col items-center gap-1 py-1 px-3 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors",
                appView === 'library' ? "text-cyan-400 font-extrabold" : "text-slate-400 hover:text-white"
              )}
            >
              <Library size={18} />
              <span>Library</span>
            </button>
            <button
              onClick={() => setAppView('profile')}
              className={cn(
                "flex flex-col items-center gap-1 py-1 px-3 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors",
                appView === 'profile' ? "text-cyan-400 font-extrabold" : "text-slate-400 hover:text-white"
              )}
            >
              <div className="w-4 h-4 bg-cyan-900/40 border border-cyan-400/50 rounded-full flex items-center justify-center text-cyan-300 text-[8px] font-bold uppercase overflow-hidden shrink-0">
                {user.photoURL ? <img src={user.photoURL} alt="Avatar" className="w-full h-full object-cover" /> : user.displayName?.charAt(0) || 'U'}
              </div>
              <span>Profile</span>
            </button>
          </>
        ) : (
          <button
            onClick={async () => {
              try {
                await signInWithGoogle();
              } catch (err: any) {
                setError(err.message || 'Login failed');
              }
            }}
            className="flex flex-col items-center gap-1 py-1 px-3 rounded-lg text-[10px] font-bold uppercase tracking-wider text-cyan-400 hover:text-cyan-300"
          >
            <LogIn size={18} />
            <span>Sign In</span>
          </button>
        )}
      </nav>
    </div>
  );
}


const QuestionCard = React.memo<{
  question: ExtractedQuestion;
  index: number;
  attempt?: { selected: string; isCorrect: boolean };
  onAnswer: (index: number, option: string, isCorrect: boolean) => void;
}>(({
  question,
  index,
  attempt,
  onAnswer
}) => {
  const [showExplanation, setShowExplanation] = useState(false);
  const selectedOption = attempt?.selected || null;
  const hasOptions = question.options && Object.keys(question.options).length > 0;

  const handleOptionClick = (key: string) => {
    if (selectedOption || showExplanation) return; // Prevent changing answer
    const val = question.options?.[key as keyof typeof question.options] as string | undefined;
    const isCorrect = isOptionCorrect(key, val || '', question.correct_answer);
    onAnswer(index, key, isCorrect);
    setShowExplanation(true); // Auto show explanation when they guess
  };

  const handleSelfReport = (isCorrect: boolean) => {
    if (selectedOption || attempt) return;
    onAnswer(index, isCorrect ? 'SELF_CORRECT' : 'SELF_INCORRECT', isCorrect);
    setShowExplanation(true);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm rounded-xl p-5 md:p-8 flex flex-col relative transition-colors">
      <div className="flex flex-wrap items-center justify-between mb-6 gap-4">
        <div className="flex items-center gap-3">
          <span className="px-3 py-1 bg-cyan-50 dark:bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 text-xs font-bold rounded-full border border-cyan-100 dark:border-cyan-500/30">
            QUESTION {question.question_number || (index + 1)}
          </span>
          {question.subject && (
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest hidden sm:inline">
              Subject: {question.subject}
            </span>
          )}
        </div>
        
        <div className="flex items-center gap-3">
          {question.confidence === 'Low Confidence Extraction' && (
             <span className="px-2 py-1 bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 text-[10px] font-bold rounded border border-amber-200 dark:border-amber-500/30 flex items-center gap-1">
               <AlertTriangle size={12} /> LOW CONFIDENCE
             </span>
          )}
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest hidden sm:inline">{question.question_type}</span>
          </div>
        </div>
      </div>

      <div className="space-y-6 flex-1">
        {/* Question Text */}
        <div className="text-lg md:text-xl font-semibold text-slate-900 dark:text-white leading-relaxed prose dark:prose-invert max-w-none">
          <Markdown remarkPlugins={[remarkGfm]}>{question.question || '*Empty Question*'}</Markdown>
        </div>

        {/* Options */}
        {question.options && Object.keys(question.options).length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6 mt-4">
            {Object.entries(question.options).map(([key, value]) => {
              if (!value) return null;
              const isCorrect = isOptionCorrect(key, value as string, question.correct_answer);
              const isSelected = selectedOption === key;

              let optionClasses = "bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/50 hover:bg-slate-100 dark:hover:bg-slate-800 hover:border-cyan-400 dark:hover:border-cyan-500/50 text-slate-700 dark:text-slate-300 cursor-pointer";
              if (selectedOption) {
                if (isCorrect) {
                  optionClasses = "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-500/60 dark:border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.1)] text-emerald-900 dark:text-emerald-100 cursor-default ring-1 ring-emerald-500/20";
                } else if (isSelected) {
                  optionClasses = "bg-rose-50 dark:bg-rose-500/10 border-rose-500/60 dark:border-rose-500/50 shadow-[0_0_15px_rgba(244,63,94,0.1)] text-rose-900 dark:text-rose-100 cursor-default";
                } else {
                  optionClasses = "bg-slate-50 dark:bg-slate-800/30 border-slate-200 dark:border-slate-800/50 text-slate-400 dark:text-slate-600 opacity-60 cursor-default";
                }
              } else if (isCorrect && showExplanation) {
                optionClasses = "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-500/60 dark:border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.1)] text-emerald-900 dark:text-emerald-100 cursor-default ring-1 ring-emerald-500/20";
              }

              return (
                <button
                  key={key}
                  disabled={!!selectedOption || showExplanation}
                  onClick={() => handleOptionClick(key)}
                  className={cn(
                    "flex items-start p-4 rounded-lg border transition-all text-left group",
                    optionClasses
                  )}
                >
                  <span className={cn(
                    "font-mono text-sm font-bold mr-4 mt-0.5",
                    (selectedOption || showExplanation) && isCorrect ? "text-emerald-600 dark:text-emerald-400" : selectedOption && isSelected ? "text-rose-600 dark:text-rose-400" : "text-cyan-600 dark:text-cyan-500 group-hover:text-cyan-700 dark:group-hover:text-cyan-400"
                  )}>
                    {key})
                  </span>
                  <span className="flex-1 text-[15px] font-medium leading-snug">{value}</span>
                  {(selectedOption || showExplanation) && isCorrect && (
                    <Check size={18} className="text-emerald-600 dark:text-emerald-400 ml-2 shrink-0 mt-0.5" />
                  )}
                  {selectedOption && isSelected && !isCorrect && (
                    <X size={18} className="text-rose-600 dark:text-rose-400 ml-2 shrink-0 mt-0.5" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Needs Diagram Notice */}
        {question.needs_diagram && (
          <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-500 uppercase tracking-widest bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 p-3 rounded mb-6">
            <ImageIcon size={16} />
            Visual Analysis Required
          </div>
        )}

        {/* Answer without options flow */}
        {!hasOptions && !attempt && (
           <div className="mt-6 p-5 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 rounded-xl flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Rate your answer</span>
              <div className="flex gap-2">
                 <button onClick={() => handleSelfReport(true)} className="px-4 py-2 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30 text-xs font-bold tracking-widest uppercase rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-500/20 transition-colors">Correct</button>
                 <button onClick={() => handleSelfReport(false)} className="px-4 py-2 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 text-xs font-bold tracking-widest uppercase rounded-lg hover:bg-rose-100 dark:hover:bg-rose-500/20 transition-colors">Incorrect</button>
              </div>
           </div>
        )}
        {!hasOptions && attempt && (
           <div className="mt-6 p-4 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 rounded-xl flex items-center gap-3">
             {attempt.isCorrect ? <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400" /> : <X size={18} className="text-rose-600 dark:text-rose-400" />}
             <span className="text-xs font-bold uppercase tracking-widest text-slate-700 dark:text-slate-300">
               {attempt.isCorrect ? 'Marked Correct' : 'Marked Incorrect'}
             </span>
           </div>
        )}
      </div>

      {/* Answer & Explanation Section */}
      <div className="mt-8">
        {!showExplanation && (selectedOption || attempt) && (
          <button
            onClick={() => setShowExplanation(true)}
            className="text-xs font-bold uppercase tracking-widest text-cyan-600 dark:text-cyan-400 hover:text-cyan-700 dark:hover:text-cyan-300 transition-colors flex items-center gap-1"
          >
            Show Explanation
          </button>
        )}
        
        <AnimatePresence>
          {showExplanation && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="p-6 bg-indigo-50 dark:bg-indigo-900/20 border-l-4 border-indigo-500 dark:border-indigo-400 rounded-r-xl rounded-bl-xl shadow-sm">
                 <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-4 mb-4 pb-4 border-b border-indigo-200 dark:border-indigo-800/50">
                    <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-300">
                      <BookOpenCheck className="w-5 h-5 shrink-0" />
                      <span className="text-xs font-bold uppercase tracking-widest">Verified Answer</span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white bg-white dark:bg-indigo-950/50 px-3 py-1.5 rounded-md border border-indigo-100 dark:border-indigo-500/20 shadow-sm">
                      {question.correct_answer}
                    </div>
                 </div>
                 
                 <div className="space-y-4 prose dark:prose-invert max-w-none text-[15px] text-slate-800 dark:text-indigo-100/90 leading-relaxed font-medium">
                   <Markdown remarkPlugins={[remarkGfm]}>{question.explanation || '*No explanation provided*'}</Markdown>
                 </div>
                 
                 <div className="flex flex-wrap gap-2 mt-6 pt-4 border-t border-indigo-100 dark:border-indigo-800/30">
                   {question.difficulty && (
                      <span className="px-2.5 py-1 bg-white/60 dark:bg-slate-900/50 border border-indigo-200/50 dark:border-indigo-500/20 text-indigo-800 dark:text-indigo-300 text-[10px] font-bold rounded-md uppercase tracking-widest shadow-sm">
                        Diff: {question.difficulty}
                      </span>
                   )}
                   {question.source_page && (
                      <span className="px-2.5 py-1 bg-white/60 dark:bg-slate-900/50 border border-indigo-200/50 dark:border-indigo-500/20 text-indigo-800 dark:text-indigo-300 text-[10px] font-mono rounded-md shadow-sm truncate max-w-[200px] sm:max-w-none">
                        SRC: {question.source_page}
                      </span>
                   )}
                 </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
});

