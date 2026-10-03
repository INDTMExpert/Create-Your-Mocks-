import React, { useState, useRef, ChangeEvent, useEffect, Suspense, lazy } from 'react';
import { FileUp, BookOpenCheck, Settings, Search, CheckCircle2, AlertTriangle, FileText, Download, X, SearchCheck, ChevronDown, Check, Loader2, Image as ImageIcon, BarChart2, Target, LogIn, LogOut, Save, Library, Trash2, Edit2, Play, BrainCircuit, Folder, FolderOpen, MoreHorizontal, MoveRight, CheckSquare } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { processDocument } from './gemini';
import { ExtractedQuestion, TestAttemptRecord } from './types';
import { cn } from './lib/utils';
import { sanitizeQuestionsEnglishOnly } from './lib/languageSanitizer';
import { auth, signInWithGoogle, logoutUser, saveTest, getSavedTests, deleteTest, updateTestTitleAndCategory, updateTestType, updateMultipleTestTypes, SavedTest } from './firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const NotesToMcqGenerator = lazy(() => import('./components/NotesToMcqGenerator').then(module => ({ default: module.NotesToMcqGenerator })));

import { ProfileView } from './components/ProfileView';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { saveTestAttempt } from './firebase';

import { getTestAttempts } from './firebase';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [appView, setAppView] = useState<'create' | 'library' | 'notes' | 'profile'>('create');
  
  const [files, setFiles] = useState<File[]>([]);
  const [useGoogleSearch, setUseGoogleSearch] = useState<boolean>(true);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [results, setResults] = useState<ExtractedQuestion[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempts, setAttempts] = useState<Record<number, { selected: string, isCorrect: boolean }>>({});
  const [isDashboardView, setIsDashboardView] = useState<boolean>(false);
  const [hasAutoTransitioned, setHasAutoTransitioned] = useState<boolean>(false);
  
  const [startTime, setStartTime] = useState<number | null>(null);
  const [timeSpent, setTimeSpent] = useState<number>(0);
  const [testHistory, setTestHistory] = useState<TestAttemptRecord[]>([]);
  
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [currentTestTitle, setCurrentTestTitle] = useState('');
  const [currentTestId, setCurrentTestId] = useState<string | null>(null);
  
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
    try {
      const extracted = await processDocument(files, useGoogleSearch);
      setResults(extracted);
      if (files.length > 0) {
        let title = files[0].name;
        if (files.length > 1) title += ` and ${files.length - 1} more`;
        title = title.replace(/\.[^/.]+$/, ""); // Remove extension
        setCurrentTestTitle(title);
      }
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Failed to extract data. Please try again or reduce file size.");
    } finally {
      setIsProcessing(false);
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
      setHasAutoTransitioned(false);
      setAppView('create');
      setSaveSuccess(true);
      setError(null);
    } catch (err) {
      console.error("Failed to load test questions", err);
    }
  };

  const resetAll = () => {
    setFiles([]);
    setResults(null);
    setError(null);
    setAttempts({});
    setIsDashboardView(false);
    setHasAutoTransitioned(false);
    setSaveSuccess(false);
    setCurrentTestTitle('');
    setCurrentTestId(null);
    setStartTime(null);
    setTimeSpent(0);
  };

  const handleAnswer = React.useCallback((index: number, optionKey: string, isCorrect: boolean) => {
    setAttempts(prev => ({
      ...prev,
      [index]: { selected: optionKey, isCorrect }
    }));
  }, []);

  useEffect(() => {
    if (results && results.length > 0 && !isDashboardView && startTime === null) {
      setStartTime(Date.now());
    }
  }, [results, isDashboardView, startTime]);

  useEffect(() => {
    if (results && results.length > 0 && Object.keys(attempts).length === results.length && !isDashboardView && !hasAutoTransitioned) {
      const timer = setTimeout(() => {
        setIsDashboardView(true);
        setHasAutoTransitioned(true);
        
        let finalTimeSpent = 0;
        if (startTime) {
          finalTimeSpent = Math.floor((Date.now() - startTime) / 1000);
          setTimeSpent(finalTimeSpent);
        }
        
        // Save Attempt to Firestore
        if (user && currentTestId) {
          saveCurrentAttempt(finalTimeSpent);
        }

      }, 800); // 800ms gives just enough time to see the check/X before sliding to stats
      return () => clearTimeout(timer);
    }
  }, [attempts, results, isDashboardView, hasAutoTransitioned, startTime, user, currentTestId]);
  
  const saveCurrentAttempt = async (spentSeconds: number) => {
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
    <div className="min-h-[100dvh] bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-200 font-sans flex flex-col transition-colors duration-300">
      <header className="bg-white/80 dark:bg-slate-950/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 sticky top-0 z-40 w-full shrink-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => setAppView('create')}>
            <div className="w-10 h-10 bg-cyan-500/20 rounded-lg flex items-center justify-center border border-cyan-500/50 shadow-[0_0_15px_rgba(6,182,212,0.3)]">
              <BookOpenCheck size={20} className="text-cyan-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white uppercase">Create Your <span className="text-cyan-600 dark:text-cyan-500">Mock</span></h1>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-widest font-semibold hidden sm:block">Your Questions/Notes to Our Mocks</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="hidden md:flex items-center gap-2 mr-2">
              <button
                onClick={() => setAppView('create')}
                className={cn(
                  "flex items-center gap-2 px-3 py-1.5 border rounded text-[10px] font-bold uppercase tracking-widest transition-colors",
                  appView === 'create' ? "bg-cyan-50 dark:bg-cyan-500/10 border-cyan-200 dark:border-cyan-500/30 text-cyan-700 dark:text-cyan-400" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                )}
              >
                <FileUp size={14} />
                Paper Scanner
              </button>
              <button
                onClick={() => setAppView('notes')}
                className={cn(
                  "flex items-center gap-2 px-3 py-1.5 border rounded text-[10px] font-bold uppercase tracking-widest transition-colors",
                  appView === 'notes' ? "bg-indigo-50 dark:bg-indigo-500/10 border-indigo-200 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-400" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                )}
              >
                <BrainCircuit size={14} />
                Notes to MCQ
              </button>
            </div>
            {user ? (
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setAppView(appView === 'library' ? 'create' : 'library')}
                  className={cn(
                    "hidden sm:flex items-center gap-2 px-3 py-1.5 border rounded text-[10px] font-bold uppercase tracking-widest transition-colors",
                    appView === 'library' ? "bg-cyan-500/10 border-cyan-500/30 text-cyan-700 dark:text-cyan-400" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  )}
                >
                  <Library size={14} />
                  My Tests
                </button>
                <button
                  onClick={() => setAppView(appView === 'profile' ? 'create' : 'profile')}
                  className={cn(
                    "hidden sm:flex items-center gap-2 px-3 py-1.5 border rounded text-[10px] font-bold uppercase tracking-widest transition-colors",
                    appView === 'profile' ? "bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-400" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  )}
                >
                  <div className="w-4 h-4 bg-cyan-100 dark:bg-cyan-900/30 rounded-full flex items-center justify-center text-cyan-600 dark:text-cyan-400 text-[8px] font-bold uppercase overflow-hidden shrink-0">
                    {user.photoURL ? <img src={user.photoURL} alt="Avatar" className="w-full h-full object-cover" /> : user.displayName?.charAt(0) || 'U'}
                  </div>
                  Profile
                </button>
                <button
                  onClick={logoutUser}
                  className="px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest hover:text-slate-900 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-500 transition-colors flex items-center gap-2"
                >
                  <LogOut size={14} />
                  <span className="hidden sm:inline">Sign Out</span>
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
                  className="px-3 py-1.5 bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-200 dark:border-cyan-500/30 text-cyan-700 dark:text-cyan-400 rounded text-[10px] font-bold uppercase tracking-widest hover:bg-cyan-100 dark:hover:bg-cyan-500/20 transition-colors flex items-center gap-2"
                >
                  <LogIn size={14} />
                  <span className="hidden sm:inline">Sign in to Save</span>
                </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 pb-24 sm:pb-12">
        {error && (
          <div className="mb-6 flex items-start gap-3 bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 p-4 rounded-lg border border-red-200 dark:border-red-900/50 text-xs font-mono relative z-10">
            <AlertTriangle size={16} className="shrink-0 mt-0.5" />
            <div>{error}</div>
            <button onClick={() => setError(null)} className="ml-auto text-red-500 hover:text-red-700">
              <X size={16} />
            </button>
          </div>
        )}
        <AnimatePresence mode="wait">
          {appView === 'profile' && user ? (
             <ProfileView key="profile" user={user} />
          ) : appView === 'library' ? (
             <LibraryView key="library" user={user as User} onLoadTest={loadTest} />
          ) : appView === 'notes' ? (
             <Suspense fallback={
               <div className="w-full h-[60vh] flex flex-col items-center justify-center -mt-10">
                 <Loader2 size={32} className="animate-spin text-indigo-500 mb-4" />
                 <p className="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Loading AI Generator...</p>
               </div>
             }>
               <NotesToMcqGenerator key="notes" />
             </Suspense>
          ) : !results ? (
            <motion.div
              key="upload"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="max-w-3xl mx-auto"
            >
              <div className="text-center mb-8">
                <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-white mb-2 uppercase">
                  Paper Scanner
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 uppercase tracking-widest max-w-xl mx-auto">
                  Upload and convert question papers or test series into interactive mock tests.
                </p>
              </div>

              <div className="bg-white dark:bg-slate-900/50 rounded-xl border border-slate-200 dark:border-slate-800 p-6 md:p-8 backdrop-blur-sm relative overflow-hidden group shadow-sm">
                {/* Simulated scan line visual */}
                <div 
                  className="absolute inset-0 bg-transparent h-40 w-full animate-pulse opacity-40 pointer-events-none" 
                  style={{ backgroundImage: 'linear-gradient(to bottom, transparent, rgba(6,182,212,0.05), transparent)' }}
                ></div>

                <div
                  className="border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-xl p-8 text-center hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:border-cyan-400 dark:hover:border-cyan-500/50 transition-colors cursor-pointer group/drop relative z-10"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <div className="w-16 h-16 bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-100 dark:border-cyan-500/20 text-cyan-600 dark:text-cyan-400 rounded-lg flex items-center justify-center mx-auto mb-4 group-hover/drop:scale-105 transition-transform group-hover/drop:shadow-[0_0_15px_rgba(6,182,212,0.3)]">
                    <FileUp size={28} />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1 uppercase tracking-widest">Select Source Data</h3>
                  <p className="text-[10px] text-slate-500 mb-4 font-mono">SUPPORTED: PDF, JPG, PNG (MAX_SIZE ~10MB)</p>
                  <input
                    type="file"
                    multiple
                    accept="application/pdf,image/png,image/jpeg,image/webp"
                    className="hidden"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                  />
                  <button className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-widest hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white transition-colors shadow-sm">
                    Browse Files
                  </button>
                </div>

                {files.length > 0 && (
                  <div className="mt-8 relative z-10">
                    <div className="flex items-center justify-between mb-3 border-b border-slate-200 dark:border-slate-800 pb-2">
                      <h4 className="text-[10px] font-bold text-slate-500 tracking-widest uppercase">Target Payload</h4>
                      <span className="text-[10px] font-mono text-cyan-600 dark:text-cyan-400">{files.length} ITEMS</span>
                    </div>
                    <ul className="space-y-2">
                       {files.map((file, idx) => (
                        <li key={idx} className="flex items-center justify-between bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                          <div className="flex items-center gap-3 overflow-hidden">
                            {file.type.includes('pdf') ? <FileText size={16} className="text-rose-500 shrink-0" /> : <ImageIcon size={16} className="text-cyan-500 shrink-0" />}
                            <span className="text-xs font-mono text-slate-700 dark:text-slate-300 truncate">{file.name}</span>
                            <span className="text-[10px] text-slate-500 shrink-0">{(file.size / 1024 / 1024).toFixed(2)} MB</span>
                          </div>
                          <button
                            onClick={(e) => { e.stopPropagation(); removeFile(idx); }}
                            className="p-1.5 text-slate-400 hover:text-rose-500 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
                          >
                            <X size={14} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-6 relative z-10">
                  <label className="flex items-center gap-3 cursor-pointer group w-full sm:w-auto">
                    <div className="relative flex items-center justify-center shrink-0">
                      <input
                        type="checkbox"
                        checked={useGoogleSearch}
                        onChange={(e) => setUseGoogleSearch(e.target.checked)}
                        className="peer sr-only"
                      />
                      <div className="w-10 h-6 bg-slate-300 dark:bg-slate-700 border border-slate-400 dark:border-slate-600 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:bg-cyan-600 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-slate-700 dark:text-slate-300">Ground with Web Search</span>
                      <span className="text-[10px] font-mono text-slate-500 hidden sm:block">Enhances logic parameters</span>
                    </div>
                  </label>

                  <button
                    onClick={startExtraction}
                    disabled={files.length === 0 || isProcessing}
                    className="w-full sm:w-auto h-10 px-6 bg-cyan-600/90 hover:bg-cyan-500 rounded-lg flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest text-white shadow-[0_0_20px_rgba(6,182,212,0.3)] disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed transition-all"
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        Analyzing...
                      </>
                    ) : (
                      <>
                        <SearchCheck size={16} />
                        Execute Scan
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="results"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col gap-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 mb-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm">
                <div className="flex items-center gap-3">
                  <button
                    onClick={resetAll}
                    className="p-2 border border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500 hover:text-slate-900 dark:hover:text-white text-slate-500 dark:text-slate-400 rounded-lg transition-colors mr-2 hidden sm:flex bg-slate-50 dark:bg-slate-800/50"
                    title="Start Over"
                  >
                    <X size={16} />
                  </button>
                  <div className="w-8 h-8 bg-emerald-50 dark:bg-emerald-500/10 rounded-lg flex items-center justify-center border border-emerald-200 dark:border-emerald-500/20 shrink-0">
                    <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div>
                    <input 
                       value={currentTestTitle}
                       onChange={(e) => setCurrentTestTitle(e.target.value)}
                       className="bg-transparent text-sm font-bold tracking-widest text-slate-900 dark:text-white uppercase border-b border-transparent hover:border-slate-300 dark:hover:border-slate-700 focus:border-cyan-500 focus:outline-none w-full max-w-[200px] truncate"
                    />
                    <p className="text-[10px] text-slate-500 font-mono mt-0.5">YIELD: {results.length} QUESTIONS</p>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row flex-wrap items-center gap-2 w-full sm:w-auto">
                  {user && (
                    <button
                      onClick={handleSaveTest}
                      disabled={isSaving || !!currentTestId || saveSuccess}
                      className={cn(
                        "w-full sm:w-auto px-4 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all flex items-center gap-2 justify-center border",
                        (currentTestId || saveSuccess) 
                          ? "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-400 opacity-70 cursor-not-allowed" 
                          : isSaving ? "bg-cyan-50 dark:bg-cyan-500/10 border-cyan-200 dark:border-cyan-500/20 text-cyan-600 dark:text-cyan-400 opacity-50" 
                          : "bg-cyan-50 dark:bg-cyan-500/10 border-cyan-200 dark:border-cyan-500/30 text-cyan-700 dark:text-cyan-400 hover:bg-cyan-100 dark:hover:bg-cyan-500/20 shadow-sm"
                      )}
                    >
                      {(currentTestId || saveSuccess) ? <Check size={14} /> : isSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                      {(currentTestId || saveSuccess) ? 'Already Saved' : isSaving ? 'Saving...' : 'Save to Library'}
                    </button>
                  )}
                  <button
                    onClick={() => isDashboardView ? setIsDashboardView(false) : handleViewAnalytics()}
                    className="w-full sm:w-auto bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-400 px-4 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider hover:bg-indigo-100 dark:hover:bg-indigo-500/20 transition-all flex items-center gap-2 justify-center shadow-sm"
                  >
                    <BarChart2 size={14} />
                    {isDashboardView ? 'Review Mistakes' : 'View Analytics'}
                  </button>
                  <button
                    onClick={exportJSON}
                    className="w-full sm:w-auto bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 px-4 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider hover:bg-slate-50 dark:hover:bg-slate-700 transition-all flex items-center gap-2 justify-center shadow-sm"
                  >
                    <Download size={14} />
                    Export JSON
                  </button>
                </div>
              </div>

              {isDashboardView ? (
                <AnalyticsDashboard results={results} attempts={attempts} timeSpentSeconds={timeSpent} testHistory={testHistory} onReviewMiskakes={() => setIsDashboardView(false)} />
              ) : (
                <div className="grid grid-cols-1 gap-6">
                  {results.map((q, idx) => (
                    <QuestionCard key={idx} question={q} index={idx} attempt={attempts[idx]} onAnswer={handleAnswer} />
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="sm:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 py-1.5 px-3 flex items-center justify-around shadow-lg">
        <button
          onClick={() => setAppView('create')}
          className={cn(
            "flex flex-col items-center gap-1 py-1 px-3 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors",
            appView === 'create' ? "text-cyan-600 dark:text-cyan-400 font-extrabold" : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
          )}
        >
          <FileUp size={18} />
          <span>Scanner</span>
        </button>
        <button
          onClick={() => setAppView('notes')}
          className={cn(
            "flex flex-col items-center gap-1 py-1 px-3 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors",
            appView === 'notes' ? "text-indigo-600 dark:text-indigo-400 font-extrabold" : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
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
                appView === 'library' ? "text-cyan-600 dark:text-cyan-400 font-extrabold" : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
              )}
            >
              <Library size={18} />
              <span>Library</span>
            </button>
            <button
              onClick={() => setAppView('profile')}
              className={cn(
                "flex flex-col items-center gap-1 py-1 px-3 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors",
                appView === 'profile' ? "text-amber-600 dark:text-amber-400 font-extrabold" : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
              )}
            >
              <div className="w-4 h-4 bg-cyan-100 dark:bg-cyan-900/30 rounded-full flex items-center justify-center text-cyan-600 dark:text-cyan-400 text-[8px] font-bold uppercase overflow-hidden shrink-0">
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
            className="flex flex-col items-center gap-1 py-1 px-3 rounded-lg text-[10px] font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400"
          >
            <LogIn size={18} />
            <span>Sign In</span>
          </button>
        )}
      </nav>
    </div>
  );
}

const LibraryView: React.FC<{ user: User, onLoadTest: (test: SavedTest) => void }> = ({ user, onLoadTest }) => {
  const [tests, setTests] = useState<SavedTest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [deletionId, setDeletionId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [editingCategory, setEditingCategory] = useState('');
  const [libraryTab, setLibraryTab] = useState<'paper_scanner' | 'notes_to_mcq'>('paper_scanner');
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [folderToDelete, setFolderToDelete] = useState<string | null>(null);
  const [isDeletingFolder, setIsDeletingFolder] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [actionMenuId, setActionMenuId] = useState<string | null>(null);
  const [isMoving, setIsMoving] = useState(false);
  const [moveConfirmation, setMoveConfirmation] = useState<{ testIds: string[], targetType: 'paper_scanner' | 'notes_to_mcq' } | null>(null);

  useEffect(() => {
    const fetchTests = async () => {
      setIsLoading(true);
      const results = await getSavedTests(user.uid);
      setTests(results);
      setIsLoading(false);
    };
    fetchTests();
  }, [user.uid]);

  const handleDelete = async (testId: string) => {
    setDeletionId(testId);
    try {
      await deleteTest(testId);
      setTests(prev => prev.filter(t => t.id !== testId));
    } catch (error) {
      console.error("Failed to delete test", error);
    } finally {
      setDeletionId(null);
    }
  };

  const testsWithCategory = React.useMemo(() => {
    return tests.map(test => {
      let computedCategory = test.category || 'Mixed / General';
      if (!test.category && test.questions) {
        if (test.questions.length > 0 && test.questions[0].subject) {
          const subjects = Array.from(new Set(test.questions.map((q: any) => q.subject).filter(Boolean)));
          if (subjects.length === 1) {
            computedCategory = subjects[0] as string;
          } else if (subjects.length > 1) {
            computedCategory = `Mixed (${subjects.length} subjects)`;
          }
        }
      }
      return { ...test, computedCategory };
    });
  }, [tests]);

  const folders = React.useMemo(() => {
    return Array.from(new Set(testsWithCategory.map(t => t.computedCategory))).sort();
  }, [testsWithCategory]);

  const handleEditInit = (test: SavedTest) => {
    setEditingId(test.id);
    setEditingTitle(test.title);
    const testWithCategory = testsWithCategory.find(t => t.id === test.id);
    setEditingCategory(testWithCategory?.computedCategory || 'Mixed / General');
  };

  const handleEditSave = async (testId: string) => {
    if (!editingTitle.trim()) return;
    try {
      await updateTestTitleAndCategory(testId, editingTitle, editingCategory);
      setTests(prev => prev.map(t => (t.id === testId ? { ...t, title: editingTitle, category: editingCategory } : t)));
    } catch (error) {
      console.error("Failed to update test", error);
    } finally {
      setEditingId(null);
    }
  };

  const handleDeleteFolder = async () => {
    if (!folderToDelete) return;
    setIsDeletingFolder(true);
    try {
      const testsToDelete = testsWithCategory.filter(t => t.computedCategory === folderToDelete);
      await Promise.all(testsToDelete.map(t => deleteTest(t.id)));
      
      const idsToDelete = new Set(testsToDelete.map(t => t.id));
      setTests(prev => prev.filter(t => !idsToDelete.has(t.id)));
      
      if (selectedFolder === folderToDelete) {
        setSelectedFolder(null);
      }
    } catch (error) {
      console.error("Failed to delete folder", error);
    } finally {
      setIsDeletingFolder(false);
      setFolderToDelete(null);
    }
  };

  const handleToggleSelect = (testId: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(testId)) next.delete(testId);
      else next.add(testId);
      return next;
    });
  };

  const handleToggleAll = (testIds: string[]) => {
    if (selectedIds.size === testIds.length && testIds.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(testIds));
    }
  };

  const handleMove = (testIds: string[], targetType: 'paper_scanner' | 'notes_to_mcq') => {
    setMoveConfirmation({ testIds, targetType });
  };

  const executeMove = async () => {
    if (!moveConfirmation) return;
    const { testIds, targetType } = moveConfirmation;
    setIsMoving(true);
    try {
      await updateMultipleTestTypes(testIds, targetType);
      setTests(prev => prev.map(t => testIds.includes(t.id) ? { ...t, testType: targetType } : t));
      setSelectedIds(new Set());
      setActionMenuId(null);
      setMoveConfirmation(null);
    } catch (error) {
      console.error("Failed to move test(s)", error);
    } finally {
      setIsMoving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="max-w-6xl mx-auto"
    >
      <div className="mb-8 p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm backdrop-blur-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-white uppercase tracking-tight">Test Library</h2>
          <p className="text-xs font-mono text-slate-500 mt-1">Found {tests.length} saved records.</p>
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center p-12 text-cyan-500">
          <Loader2 size={32} className="animate-spin mb-4" />
          <p className="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Loading Databanks...</p>
        </div>
      ) : tests.length === 0 ? (
        <div className="text-center p-12 bg-white dark:bg-[#0A0B0E] border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm">
          <Library size={48} className="mx-auto text-slate-400 dark:text-slate-700 mb-4" />
          <h3 className="text-slate-700 dark:text-slate-300 font-bold uppercase tracking-widest text-sm mb-2">Library is Empty</h3>
          <p className="text-slate-500 text-xs font-mono">You haven't saved any tests yet. Generate a test and click "Save to Library".</p>
        </div>
      ) : (
        <div className="flex flex-col lg:flex-row gap-6 lg:gap-8">
          {/* Folders Sidebar */}
          <div className="w-full lg:w-72 shrink-0">
            <div className="bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm p-4 lg:sticky lg:top-6">
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-3 ml-2">Subject Folders</h3>
              <div className="space-y-1">
                <button 
                  onClick={() => setSelectedFolder(null)}
                  className={cn(
                    "w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors",
                    selectedFolder === null 
                      ? "bg-cyan-50 dark:bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 font-bold" 
                      : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                  )}
                >
                  <span className="flex items-center gap-2"><Folder size={16} /> All Tests</span>
                  <span className="text-xs py-0.5 px-2 bg-slate-100 dark:bg-slate-800 rounded-full">{testsWithCategory.length}</span>
                </button>
                {folders.map(folder => {
                  const count = testsWithCategory.filter(t => t.computedCategory === folder).length;
                  return (
                    <div 
                      key={folder}
                      className={cn(
                        "w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors group cursor-pointer",
                        selectedFolder === folder
                          ? "bg-cyan-50 dark:bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 font-bold" 
                          : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                      )}
                      onClick={() => setSelectedFolder(folder)}
                    >
                      <div className="flex items-center gap-2 truncate max-w-[150px] flex-1">
                        <FolderOpen size={16} className="shrink-0" /> <span className="truncate">{folder}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={cn("text-xs py-0.5 px-2 bg-slate-100 dark:bg-slate-800 rounded-full shrink-0", "group-hover:hidden")}>{count}</span>
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            setFolderToDelete(folder);
                          }}
                          className="hidden group-hover:flex items-center justify-center text-rose-500 hover:text-rose-700 p-1 rounded-md hover:bg-rose-50 dark:hover:bg-rose-500/10"
                          title="Delete Subject Folder"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="flex-1 space-y-12">
            {(() => {
               const renderTable = (tableTests: (SavedTest & { computedCategory: string })[], title: string, emptyMessage: string) => {
                const allSelected = tableTests.length > 0 && tableTests.every(t => selectedIds.has(t.id));
                const someSelected = tableTests.some(t => selectedIds.has(t.id));
                
                return (
                 <div className="space-y-4">
                   <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                     <h3 className="text-lg md:text-xl font-bold text-slate-800 dark:text-slate-200 uppercase tracking-tight flex items-center gap-2">
                       {title}
                       {someSelected && (
                         <span className="text-xs px-2 py-0.5 bg-cyan-100 dark:bg-cyan-900/40 text-cyan-700 dark:text-cyan-400 rounded-full">
                           {tableTests.filter(t => selectedIds.has(t.id)).length} selected
                         </span>
                       )}
                     </h3>
                     
                     {someSelected && (
                       <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 p-1.5 rounded-lg border border-slate-200 dark:border-slate-700">
                         <span className="text-xs font-bold uppercase tracking-widest text-slate-500 px-2">Bulk Move:</span>
                         <button
                           onClick={() => handleMove(tableTests.filter(t => selectedIds.has(t.id)).map(t => t.id), 'paper_scanner')}
                           disabled={isMoving}
                           className="px-3 py-1.5 bg-white dark:bg-slate-900 shadow-sm border border-slate-200 dark:border-slate-700 hover:border-cyan-300 dark:hover:border-cyan-600 rounded text-xs font-bold uppercase tracking-widest text-slate-600 dark:text-slate-300 transition-colors"
                         >
                           To Paper Scanner
                         </button>
                         <button
                           onClick={() => handleMove(tableTests.filter(t => selectedIds.has(t.id)).map(t => t.id), 'notes_to_mcq')}
                           disabled={isMoving}
                           className="px-3 py-1.5 bg-white dark:bg-slate-900 shadow-sm border border-slate-200 dark:border-slate-700 hover:border-cyan-300 dark:hover:border-cyan-600 rounded text-xs font-bold uppercase tracking-widest text-slate-600 dark:text-slate-300 transition-colors"
                         >
                           To Notes to MCQ
                         </button>
                       </div>
                     )}
                   </div>

                   {tableTests.length === 0 ? (
                     <div className="text-center p-8 bg-white dark:bg-[#0A0B0E] border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm">
                       <p className="text-slate-500 text-sm font-mono">{emptyMessage}</p>
                     </div>
                   ) : (
                     <div className="overflow-x-auto bg-white dark:bg-[#0A0B0E] border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm">
                       <table className="w-full text-left border-collapse">
                         <thead>
                           <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
                             <th className="p-4 w-12 text-center">
                               <button 
                                 onClick={() => handleToggleAll(tableTests.map(t => t.id))}
                                 className={cn(
                                   "w-5 h-5 rounded border flex items-center justify-center transition-colors",
                                   allSelected 
                                     ? "bg-cyan-500 border-cyan-500 text-white" 
                                     : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600"
                                 )}
                               >
                                 {allSelected && <Check size={14} strokeWidth={3} />}
                               </button>
                             </th>
                             <th className="p-4 text-xs font-bold uppercase tracking-widest text-slate-600 dark:text-slate-400">Test Name</th>
                             <th className="p-4 text-xs font-bold uppercase tracking-widest text-slate-600 dark:text-slate-400 hidden sm:table-cell">Category</th>
                             <th className="p-4 text-xs font-bold uppercase tracking-widest text-slate-600 dark:text-slate-400">Date Created</th>
                             <th className="p-4 text-xs font-bold uppercase tracking-widest text-slate-600 dark:text-slate-400 text-center">Questions</th>
                             <th className="p-4 text-xs font-bold uppercase tracking-widest text-slate-600 dark:text-slate-400 text-right">Actions</th>
                           </tr>
                         </thead>
                         <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
                          {tableTests.map(test => {
                            const dateStr = test.createdAt ? new Date(test.createdAt.seconds * 1000).toLocaleDateString() : 'Unknown';
                            const numQuestions = test.questions ? test.questions.length : 0;

                            return (
                              <tr key={test.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/20 transition-colors group">
                                <td className="p-4 text-center">
                                  <button
                                    onClick={() => handleToggleSelect(test.id)}
                                    className={cn(
                                      "w-5 h-5 rounded border flex items-center justify-center transition-colors",
                                      selectedIds.has(test.id)
                                        ? "bg-cyan-500 border-cyan-500 text-white" 
                                        : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600"
                                    )}
                                  >
                                    {selectedIds.has(test.id) && <Check size={14} strokeWidth={3} />}
                                  </button>
                                </td>
                                <td className="p-4">
                                  {editingId === test.id ? (
                                    <div className="flex items-center gap-2">
                                      <input 
                                        value={editingTitle}
                                        onChange={(e) => setEditingTitle(e.target.value)}
                                        onKeyDown={(e) => e.key === 'Enter' && handleEditSave(test.id)}
                                        className="bg-white dark:bg-slate-900 border border-cyan-300 dark:border-cyan-500/50 rounded-md px-2 py-1 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500 w-full max-w-[150px] sm:max-w-[200px]"
                                        autoFocus
                                        placeholder="Test Name"
                                      />
                                      <button onClick={() => handleEditSave(test.id)} className="text-emerald-500 hover:text-emerald-400 shrink-0"><Check size={16} /></button>
                                      <button onClick={() => setEditingId(null)} className="text-slate-400 hover:text-slate-500 dark:hover:text-slate-300 shrink-0"><X size={16} /></button>
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-2">
                                      <BookOpenCheck size={16} className="text-cyan-600 dark:text-cyan-500 hidden sm:block shrink-0" />
                                      <span className="font-semibold text-slate-900 dark:text-white truncate max-w-[150px] sm:max-w-[250px]" title={test.title}>
                                        {test.title}
                                      </span>
                                    </div>
                                  )}
                                </td>
                                <td className="p-4 hidden sm:table-cell">
                                  {editingId === test.id ? (
                                    <input 
                                      value={editingCategory}
                                      onChange={(e) => setEditingCategory(e.target.value)}
                                      onKeyDown={(e) => e.key === 'Enter' && handleEditSave(test.id)}
                                      className="bg-white dark:bg-slate-900 border border-cyan-300 dark:border-cyan-500/50 rounded-md px-2 py-1 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500 w-full max-w-[150px]"
                                      placeholder="Category"
                                    />
                                  ) : (
                                    <span className="inline-flex items-center px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-widest whitespace-nowrap">
                                      {test.computedCategory}
                                    </span>
                                  )}
                                </td>
                                <td className="p-4 text-xs font-mono text-slate-500 whitespace-nowrap">
                                  {dateStr}
                                </td>
                                <td className="p-4 indent-4">
                                  <div className="flex items-center gap-2 justify-center">
                                     <div className="w-5 h-5 bg-cyan-50 dark:bg-cyan-500/10 rounded flex items-center justify-center border border-cyan-100 dark:border-cyan-500/20">
                                       <CheckCircle2 size={10} className="text-cyan-600 dark:text-cyan-400" />
                                     </div>
                                     <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{numQuestions}</span>
                                  </div>
                                </td>
                                <td className="p-4 flex items-center justify-end gap-2">
                                  <button
                                    onClick={() => onLoadTest(test)}
                                    className="px-3 py-1.5 bg-cyan-50 dark:bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 hover:bg-cyan-100 dark:hover:bg-cyan-500/20 hover:text-cyan-800 dark:hover:text-cyan-300 rounded border border-cyan-200 dark:border-cyan-500/20 text-[10px] font-bold uppercase tracking-widest transition-colors flex items-center gap-1.5 whitespace-nowrap"
                                  >
                                    <Play size={12} /> <span className="hidden sm:inline">Retake</span>
                                  </button>
                                  <button
                                    onClick={() => handleEditInit(test)}
                                    className="p-1.5 text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400 hover:bg-cyan-50 dark:hover:bg-cyan-500/10 rounded transition-colors"
                                    title="Edit Name"
                                  >
                                     <Edit2 size={14} />
                                  </button>
                                  <button 
                                    onClick={() => handleDelete(test.id)}
                                    disabled={deletionId === test.id}
                                    className="p-1.5 text-slate-400 hover:text-rose-500 dark:hover:text-red-400 hover:bg-rose-50 dark:hover:bg-red-500/10 rounded transition-colors"
                                    title="Delete Test"
                                  >
                                    {deletionId === test.id ? <Loader2 size={14} className="animate-spin text-rose-500" /> : <Trash2 size={14} />}
                                  </button>
                                  <div className="relative">
                                    <button
                                      onClick={() => setActionMenuId(actionMenuId === test.id ? null : test.id)}
                                      className="p-1.5 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors ml-1"
                                      title="More actions"
                                    >
                                      <MoreHorizontal size={14} />
                                    </button>
                                    {actionMenuId === test.id && (
                                      <div className="absolute right-0 top-full mt-1 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl rounded-xl z-20 py-1">
                                        <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
                                          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1"><MoveRight size={12} /> Move To</p>
                                        </div>
                                        <button
                                          onClick={() => { handleMove([test.id], 'paper_scanner'); }}
                                          className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-cyan-50 dark:hover:bg-cyan-900/20 hover:text-cyan-700 dark:hover:text-cyan-400 flex items-center justify-between"
                                        >
                                          Paper Scanner
                                          {(test.testType === 'paper_scanner' || !test.testType) && <Check size={12} />}
                                        </button>
                                        <button
                                          onClick={() => { handleMove([test.id], 'notes_to_mcq'); }}
                                          className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 hover:text-indigo-700 dark:hover:text-indigo-400 flex items-center justify-between"
                                        >
                                          Notes to MCQ
                                          {test.testType === 'notes_to_mcq' && <Check size={12} />}
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
             };

             const displayTests = selectedFolder 
               ? testsWithCategory.filter(t => t.computedCategory === selectedFolder)
               : testsWithCategory;

             const paperScannerTests = displayTests.filter(t => t.testType === 'paper_scanner' || !t.testType);
             const notesTests = displayTests.filter(t => t.testType === 'notes_to_mcq');

             return (
               <div className="space-y-6">
                 {/* Tabs */}
                 <div className="flex p-1 bg-slate-100 dark:bg-slate-800/50 rounded-lg w-full max-w-md mx-auto sm:mx-0">
                   <button
                     onClick={() => setLibraryTab('paper_scanner')}
                     className={cn(
                       "flex-1 py-2 px-4 text-sm font-bold uppercase tracking-widest rounded-md transition-colors",
                       libraryTab === 'paper_scanner'
                         ? "bg-white dark:bg-slate-700 text-cyan-600 dark:text-cyan-400 shadow-sm"
                         : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800"
                     )}
                   >
                     Paper Scanner
                   </button>
                   <button
                     onClick={() => setLibraryTab('notes_to_mcq')}
                     className={cn(
                       "flex-1 py-2 px-4 text-sm font-bold uppercase tracking-widest rounded-md transition-colors",
                       libraryTab === 'notes_to_mcq'
                         ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm"
                         : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800"
                     )}
                   >
                     Notes to MCQ
                   </button>
                 </div>

                 {/* Content */}
                 <div>
                   {libraryTab === 'paper_scanner' && renderTable(paperScannerTests, "Paper Scanner Tests", selectedFolder ? `No paper scanner tests found in ${selectedFolder}.` : "No tests created from uploaded question papers yet.")}
                   {libraryTab === 'notes_to_mcq' && renderTable(notesTests, "Notes to MCQ Tests", selectedFolder ? `No notes to MCQ tests found in ${selectedFolder}.` : "No AI-generated quizzes created from study notes yet.")}
                 </div>
               </div>
             );
          })()}
          </div>
        </div>
      )}

      {/* Move Confirmation Modal */}
      {moveConfirmation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl w-full max-w-sm overflow-hidden"
          >
            <div className="p-6">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Move Tests</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
                Are you sure you want to move {moveConfirmation.testIds.length} test(s) to 
                <span className="font-bold text-slate-800 dark:text-slate-200 ml-1">
                  {moveConfirmation.targetType === 'paper_scanner' ? 'Paper Scanner Tests' : 'Notes to MCQ Tests'}
                </span>?
              </p>
              
              <div className="flex items-center justify-end gap-3">
                <button
                  onClick={() => setMoveConfirmation(null)}
                  disabled={isMoving}
                  className="px-4 py-2 text-sm font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={executeMove}
                  disabled={isMoving}
                  className="flex items-center gap-2 px-4 py-2 bg-cyan-500 hover:bg-cyan-600 text-white text-sm font-bold rounded-lg transition-colors disabled:opacity-50"
                >
                  {isMoving ? <Loader2 size={16} className="animate-spin" /> : null}
                  Confirm
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Folder Delete Confirmation Modal */}
      {folderToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl w-full max-w-sm overflow-hidden"
          >
            <div className="p-6">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Delete Subject Folder</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
                Are you sure you want to delete this subject folder? This action cannot be undone.
              </p>
              
              <div className="flex items-center justify-end gap-3">
                <button
                  onClick={() => setFolderToDelete(null)}
                  disabled={isDeletingFolder}
                  className="px-4 py-2 text-sm font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteFolder}
                  disabled={isDeletingFolder}
                  className="flex items-center gap-2 px-4 py-2 bg-rose-500 hover:bg-rose-600 text-white text-sm font-bold rounded-lg transition-colors disabled:opacity-50"
                >
                  {isDeletingFolder ? <Loader2 size={16} className="animate-spin" /> : null}
                  Delete
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
}

export const isOptionCorrect = (key: string, value: string, correctAnswer: string | undefined | null): boolean => {
  if (!correctAnswer) return false;
  const normalize = (text: string) => String(text).trim().toLowerCase().replace(/\s+/g, ' ');

  const ca = normalize(correctAnswer);
  const k = normalize(key);
  const val = normalize(value);

  // Direct exact matches
  if (ca === k || ca === val) return true;

  // Key pattern matching (e.g. "A", "(A)", "A)", "A.", "A:", "Option A", "Option (A)")
  const keyPattern = new RegExp(`^(option\\s*)?(\\(${k}\\)|${k}(?=[\\s).:,-]|$))`, 'i');
  if (keyPattern.test(ca)) {
    return true;
  }

  // Remove option prefix from both
  const cleanText = (text: string) =>
    text.replace(
      /^(\([a-z]\)|[a-z][.):,-]|option\s+(\([a-z]\)|[a-z]))\s*/i,
      ''
    ).trim();

  const cleanCa = normalize(cleanText(correctAnswer));
  const cleanVal = normalize(cleanText(value));

  // Compare cleaned values
  if (cleanCa === val || cleanCa === cleanVal) {
    return true;
  }

  // Substring match for substantial option texts
  if (cleanVal.length > 8 && (cleanCa.includes(cleanVal) || cleanVal.includes(cleanCa))) {
    return true;
  }

  return false;
};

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

