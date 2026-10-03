import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { User } from 'firebase/auth';
import {
  Library,
  Folder,
  FolderOpen,
  Play,
  Trash2,
  Edit2,
  Check,
  X,
  Loader2,
  CheckCircle2,
  Search,
  Filter,
  MoveRight,
  MoreHorizontal,
  FileUp,
  BrainCircuit,
  ArrowUpDown,
  BookOpenCheck,
  Layers,
  Sparkles
} from 'lucide-react';
import { cn } from '../lib/utils';
import {
  SavedTest,
  getSavedTests,
  deleteTest,
  updateTestTitleAndCategory,
  updateMultipleTestTypes
} from '../firebase';

export interface LibraryViewProps {
  user: User;
  onLoadTest: (test: SavedTest) => void;
  onNavigateCreate?: () => void;
  onNavigateNotes?: () => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  user,
  onLoadTest,
  onNavigateCreate,
  onNavigateNotes
}) => {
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
  const [moveConfirmation, setMoveConfirmation] = useState<{
    testIds: string[];
    targetType: 'paper_scanner' | 'notes_to_mcq';
  } | null>(null);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name' | 'questions'>('newest');

  useEffect(() => {
    const fetchTests = async () => {
      setIsLoading(true);
      try {
        const results = await getSavedTests(user.uid);
        setTests(results);
      } catch (err) {
        console.error('Failed to fetch tests', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchTests();
  }, [user.uid]);

  const handleDelete = async (testId: string) => {
    setDeletionId(testId);
    try {
      await deleteTest(testId);
      setTests((prev) => prev.filter((t) => t.id !== testId));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(testId);
        return next;
      });
    } catch (error) {
      console.error('Failed to delete test', error);
    } finally {
      setDeletionId(null);
    }
  };

  const testsWithCategory = useMemo(() => {
    return tests.map((test) => {
      let computedCategory = test.category || 'Mixed / General';
      if (!test.category && test.questions) {
        if (test.questions.length > 0 && test.questions[0].subject) {
          const subjects = Array.from(
            new Set(test.questions.map((q: any) => q.subject).filter(Boolean))
          );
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

  const folders = useMemo(() => {
    return Array.from(new Set(testsWithCategory.map((t) => t.computedCategory))).sort();
  }, [testsWithCategory]);

  const totalQuestionsCount = useMemo(() => {
    return testsWithCategory.reduce((acc, t) => acc + (t.questions?.length || 0), 0);
  }, [testsWithCategory]);

  const paperScannerCount = useMemo(() => {
    return testsWithCategory.filter((t) => t.testType === 'paper_scanner' || !t.testType).length;
  }, [testsWithCategory]);

  const notesMcqCount = useMemo(() => {
    return testsWithCategory.filter((t) => t.testType === 'notes_to_mcq').length;
  }, [testsWithCategory]);

  const handleEditInit = (test: SavedTest) => {
    setEditingId(test.id);
    setEditingTitle(test.title);
    const testWithCategory = testsWithCategory.find((t) => t.id === test.id);
    setEditingCategory(testWithCategory?.computedCategory || 'Mixed / General');
  };

  const handleEditSave = async (testId: string) => {
    if (!editingTitle.trim()) return;
    try {
      await updateTestTitleAndCategory(testId, editingTitle, editingCategory);
      setTests((prev) =>
        prev.map((t) =>
          t.id === testId ? { ...t, title: editingTitle, category: editingCategory } : t
        )
      );
    } catch (error) {
      console.error('Failed to update test', error);
    } finally {
      setEditingId(null);
    }
  };

  const handleDeleteFolder = async () => {
    if (!folderToDelete) return;
    setIsDeletingFolder(true);
    try {
      const testsToDelete = testsWithCategory.filter(
        (t) => t.computedCategory === folderToDelete
      );
      await Promise.all(testsToDelete.map((t) => deleteTest(t.id)));

      const idsToDelete = new Set(testsToDelete.map((t) => t.id));
      setTests((prev) => prev.filter((t) => !idsToDelete.has(t.id)));

      if (selectedFolder === folderToDelete) {
        setSelectedFolder(null);
      }
    } catch (error) {
      console.error('Failed to delete folder', error);
    } finally {
      setIsDeletingFolder(false);
      setFolderToDelete(null);
    }
  };

  const handleToggleSelect = (testId: string) => {
    setSelectedIds((prev) => {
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
      setTests((prev) =>
        prev.map((t) => (testIds.includes(t.id) ? { ...t, testType: targetType } : t))
      );
      setSelectedIds(new Set());
      setActionMenuId(null);
      setMoveConfirmation(null);
    } catch (error) {
      console.error('Failed to move test(s)', error);
    } finally {
      setIsMoving(false);
    }
  };

  // Filter & Sort Tests
  const displayTests = useMemo(() => {
    let list = selectedFolder
      ? testsWithCategory.filter((t) => t.computedCategory === selectedFolder)
      : testsWithCategory;

    // Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.computedCategory.toLowerCase().includes(q)
      );
    }

    const getTime = (item: any) => {
      if (!item?.createdAt) return 0;
      if (typeof item.createdAt.toMillis === 'function') return item.createdAt.toMillis();
      if (typeof item.createdAt.seconds === 'number') return item.createdAt.seconds * 1000;
      if (item.createdAt instanceof Date) return item.createdAt.getTime();
      return 0;
    };

    // Sort order
    return [...list].sort((a, b) => {
      if (sortBy === 'newest') {
        return getTime(b) - getTime(a);
      }
      if (sortBy === 'oldest') {
        return getTime(a) - getTime(b);
      }
      if (sortBy === 'name') {
        return a.title.localeCompare(b.title);
      }
      if (sortBy === 'questions') {
        const qA = a.questions?.length || 0;
        const qB = b.questions?.length || 0;
        return qB - qA;
      }
      return 0;
    });
  }, [testsWithCategory, selectedFolder, searchQuery, sortBy]);

  const paperScannerTests = useMemo(
    () => displayTests.filter((t) => t.testType === 'paper_scanner' || !t.testType),
    [displayTests]
  );

  const notesTests = useMemo(
    () => displayTests.filter((t) => t.testType === 'notes_to_mcq'),
    [displayTests]
  );

  const activeTabTests = libraryTab === 'paper_scanner' ? paperScannerTests : notesTests;
  const allSelectedInActiveTab =
    activeTabTests.length > 0 && activeTabTests.every((t) => selectedIds.has(t.id));
  const someSelectedInActiveTab = activeTabTests.some((t) => selectedIds.has(t.id));

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="w-full space-y-6"
    >
      {/* 1. FULL-WIDTH EXECUTIVE HEADER & STATS BAR */}
      <div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 md:p-6 shadow-sm backdrop-blur-md">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5">
          {/* Title & Description */}
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-200 dark:border-cyan-500/20 flex items-center justify-center text-cyan-600 dark:text-cyan-400 shrink-0 shadow-sm">
              <Library size={24} />
            </div>
            <div>
              <h2 className="text-xl md:text-2xl font-extrabold text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-2">
                Test Library
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-cyan-100 dark:bg-cyan-900/40 text-cyan-700 dark:text-cyan-300 font-mono font-bold">
                  {tests.length} Records
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                {selectedFolder ? `Filtered by "${selectedFolder}" • ` : 'All Databanks • '}
                {totalQuestionsCount} questions available for re-attempt & analysis
              </p>
            </div>
          </div>

          {/* Stat Badges Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full xl:w-auto">
            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-xl">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Tests</div>
              <div className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-0.5">
                {tests.length}
              </div>
            </div>

            <div className="p-3 bg-cyan-50/60 dark:bg-cyan-500/10 border border-cyan-200/60 dark:border-cyan-500/20 rounded-xl">
              <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-400">Paper Scanner</div>
              <div className="text-lg font-bold font-mono text-cyan-600 dark:text-cyan-300 mt-0.5">
                {paperScannerCount}
              </div>
            </div>

            <div className="p-3 bg-indigo-50/60 dark:bg-indigo-500/10 border border-indigo-200/60 dark:border-indigo-500/20 rounded-xl">
              <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">Notes to MCQ</div>
              <div className="text-lg font-bold font-mono text-indigo-600 dark:text-indigo-300 mt-0.5">
                {notesMcqCount}
              </div>
            </div>

            <div className="p-3 bg-amber-50/60 dark:bg-amber-500/10 border border-amber-200/60 dark:border-amber-500/20 rounded-xl">
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">Total MCQs</div>
              <div className="text-lg font-bold font-mono text-amber-600 dark:text-amber-300 mt-0.5">
                {totalQuestionsCount}
              </div>
            </div>
          </div>
        </div>

        {/* Search & Sort Controls Bar */}
        <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="relative w-full md:w-96">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tests by name or subject..."
              className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-500 transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto justify-end">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <ArrowUpDown size={14} className="text-slate-400" />
              <span className="hidden sm:inline font-bold uppercase text-[10px] tracking-wider">Sort:</span>
              <select
                value={sortBy}
                onChange={(e: any) => setSortBy(e.target.value)}
                className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:border-cyan-500"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="name">Name (A-Z)</option>
                <option value="questions">Questions Count</option>
              </select>
            </div>

            {selectedFolder && (
              <button
                onClick={() => setSelectedFolder(null)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg text-xs font-bold uppercase tracking-wider flex items-center gap-1 transition-colors"
              >
                <X size={12} />
                <span>Clear Folder Filter</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 2. MAIN WORKSPACE: FOLDERS SIDEBAR + EXPANDED FLUID TABLE */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center p-16 text-cyan-500 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <Loader2 size={36} className="animate-spin mb-4 text-cyan-500" />
          <p className="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
            Loading Test Databanks...
          </p>
        </div>
      ) : tests.length === 0 ? (
        <div className="text-center p-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <Library size={52} className="mx-auto text-slate-300 dark:text-slate-700 mb-4" />
          <h3 className="text-slate-800 dark:text-slate-200 font-bold uppercase tracking-widest text-base mb-2">
            Your Library is Empty
          </h3>
          <p className="text-slate-500 text-xs font-mono max-w-md mx-auto mb-6">
            You haven't saved any tests to your cloud databank yet. Extract a question paper or generate MCQs from your notes and click "Save to Library".
          </p>
          <div className="flex items-center justify-center gap-3">
            {onNavigateCreate && (
              <button
                onClick={onNavigateCreate}
                className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-sm transition-all"
              >
                <FileUp size={15} />
                <span>Scan New Paper</span>
              </button>
            )}
            {onNavigateNotes && (
              <button
                onClick={onNavigateNotes}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-sm transition-all"
              >
                <BrainCircuit size={15} />
                <span>Generate Notes to MCQ</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col lg:flex-row gap-6 items-start w-full">
          {/* LEFT SIDEBAR: SUBJECT FOLDERS (Clean sticky sidebar) */}
          <aside className="w-full lg:w-72 xl:w-80 shrink-0">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-4 sm:p-5 lg:sticky lg:top-20">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 mb-3">
                <h3 className="text-xs font-bold uppercase tracking-widest text-slate-700 dark:text-slate-300 flex items-center gap-2">
                  <Folder size={15} className="text-cyan-500" />
                  Subject Folders
                </h3>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-slate-600 dark:text-slate-400">
                  {folders.length} Folders
                </span>
              </div>

              <div className="space-y-1.5 max-h-[500px] overflow-y-auto pr-1">
                {/* All Tests button */}
                <button
                  type="button"
                  onClick={() => setSelectedFolder(null)}
                  className={cn(
                    'w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all',
                    selectedFolder === null
                      ? 'bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-400 font-bold border border-cyan-200 dark:border-cyan-500/30 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 border border-transparent'
                  )}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Folder size={16} className={selectedFolder === null ? 'text-cyan-500' : 'text-slate-400'} />
                    <span className="truncate">All Tests</span>
                  </span>
                  <span className="text-[11px] font-mono font-bold py-0.5 px-2 bg-slate-100 dark:bg-slate-800 rounded-full shrink-0">
                    {testsWithCategory.length}
                  </span>
                </button>

                {/* Individual Subject Folders */}
                {folders.map((folder) => {
                  const count = testsWithCategory.filter((t) => t.computedCategory === folder).length;
                  const isSelected = selectedFolder === folder;

                  return (
                    <div
                      key={folder}
                      onClick={() => setSelectedFolder(folder)}
                      className={cn(
                        'w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all group cursor-pointer border',
                        isSelected
                          ? 'bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-400 font-bold border-cyan-200 dark:border-cyan-500/30 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 border-transparent'
                      )}
                    >
                      <div className="flex items-center gap-2.5 truncate flex-1 min-w-0">
                        <FolderOpen
                          size={16}
                          className={cn(
                            'shrink-0',
                            isSelected ? 'text-cyan-500' : 'text-slate-400 group-hover:text-cyan-500'
                          )}
                        />
                        <span className="truncate">{folder}</span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-mono font-bold py-0.5 px-2 bg-slate-100 dark:bg-slate-800 rounded-full group-hover:hidden">
                          {count}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setFolderToDelete(folder);
                          }}
                          className="hidden group-hover:flex items-center justify-center text-rose-500 hover:text-rose-700 p-1 rounded-md hover:bg-rose-50 dark:hover:bg-rose-500/20"
                          title="Delete Subject Folder"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* RIGHT MAIN PANEL: TABS & FLUID TEST TABLE */}
          <main className="flex-1 min-w-0 w-full space-y-4">
            {/* Tab Navigation & Bulk Controls Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5 rounded-2xl shadow-sm">
              {/* Segmented Tabs */}
              <div className="flex p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setLibraryTab('paper_scanner')}
                  className={cn(
                    'flex-1 sm:flex-initial py-2 px-5 text-xs font-bold uppercase tracking-wider rounded-lg transition-all flex items-center justify-center gap-2',
                    libraryTab === 'paper_scanner'
                      ? 'bg-white dark:bg-slate-700 text-cyan-600 dark:text-cyan-400 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  )}
                >
                  <FileUp size={14} />
                  <span>Paper Scanner Tests</span>
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-slate-200 dark:bg-slate-600 text-slate-700 dark:text-slate-200">
                    {paperScannerTests.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setLibraryTab('notes_to_mcq')}
                  className={cn(
                    'flex-1 sm:flex-initial py-2 px-5 text-xs font-bold uppercase tracking-wider rounded-lg transition-all flex items-center justify-center gap-2',
                    libraryTab === 'notes_to_mcq'
                      ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  )}
                >
                  <BrainCircuit size={14} />
                  <span>Notes to MCQ</span>
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-slate-200 dark:bg-slate-600 text-slate-700 dark:text-slate-200">
                    {notesTests.length}
                  </span>
                </button>
              </div>

              {/* Bulk Action Controls (When items are checked) */}
              {someSelectedInActiveTab && (
                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/90 p-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 px-2">
                    {activeTabTests.filter((t) => selectedIds.has(t.id)).length} selected
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleMove(
                        activeTabTests.filter((t) => selectedIds.has(t.id)).map((t) => t.id),
                        libraryTab === 'paper_scanner' ? 'notes_to_mcq' : 'paper_scanner'
                      )
                    }
                    disabled={isMoving}
                    className="px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-cyan-400 rounded-lg text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 transition-colors shadow-sm flex items-center gap-1.5"
                  >
                    <MoveRight size={13} />
                    <span>
                      Move to {libraryTab === 'paper_scanner' ? 'Notes to MCQ' : 'Paper Scanner'}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* FLUID FULL-WIDTH TABLE */}
            {activeTabTests.length === 0 ? (
              <div className="text-center p-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
                <BookOpenCheck size={40} className="mx-auto text-slate-300 dark:text-slate-700 mb-3" />
                <p className="text-slate-700 dark:text-slate-300 font-bold text-sm uppercase tracking-wider">
                  No Tests Found
                </p>
                <p className="text-slate-500 text-xs font-mono mt-1">
                  {searchQuery
                    ? `No tests match your search "${searchQuery}".`
                    : selectedFolder
                    ? `No tests found in folder "${selectedFolder}".`
                    : libraryTab === 'paper_scanner'
                    ? 'No paper scanner tests saved yet.'
                    : 'No AI-generated quizzes saved from study notes yet.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40">
                      <th className="p-4 w-12 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleAll(activeTabTests.map((t) => t.id))}
                          className={cn(
                            'w-5 h-5 rounded-md border flex items-center justify-center transition-colors',
                            allSelectedInActiveTab
                              ? 'bg-cyan-500 border-cyan-500 text-white'
                              : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600'
                          )}
                        >
                          {allSelectedInActiveTab && <Check size={13} strokeWidth={3} />}
                        </button>
                      </th>
                      <th className="p-4 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                        Test Name
                      </th>
                      <th className="p-4 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 hidden sm:table-cell">
                        Category / Subject
                      </th>
                      <th className="p-4 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                        Date Created
                      </th>
                      <th className="p-4 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 text-center">
                        Questions
                      </th>
                      <th className="p-4 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 text-right pr-6">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {activeTabTests.map((test) => {
                      const dateStr = test.createdAt
                        ? new Date(test.createdAt.seconds * 1000).toLocaleDateString()
                        : 'Recent';
                      const numQuestions = test.questions ? test.questions.length : 0;
                      const isSelected = selectedIds.has(test.id);

                      return (
                        <tr
                          key={test.id}
                          className={cn(
                            'hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors group',
                            isSelected && 'bg-cyan-50/40 dark:bg-cyan-950/20'
                          )}
                        >
                          {/* Checkbox */}
                          <td className="p-4 text-center">
                            <button
                              type="button"
                              onClick={() => handleToggleSelect(test.id)}
                              className={cn(
                                'w-5 h-5 rounded-md border flex items-center justify-center transition-colors',
                                isSelected
                                  ? 'bg-cyan-500 border-cyan-500 text-white'
                                  : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600'
                              )}
                            >
                              {isSelected && <Check size={13} strokeWidth={3} />}
                            </button>
                          </td>

                          {/* Test Name */}
                          <td className="p-4 min-w-[200px]">
                            {editingId === test.id ? (
                              <div className="flex items-center gap-2">
                                <input
                                  value={editingTitle}
                                  onChange={(e) => setEditingTitle(e.target.value)}
                                  onKeyDown={(e) => e.key === 'Enter' && handleEditSave(test.id)}
                                  className="bg-white dark:bg-slate-800 border border-cyan-400 rounded-lg px-2.5 py-1 text-sm text-slate-900 dark:text-white focus:outline-none w-full max-w-[280px]"
                                  autoFocus
                                  placeholder="Test Name"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleEditSave(test.id)}
                                  className="text-emerald-500 hover:text-emerald-400 p-1"
                                >
                                  <Check size={16} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingId(null)}
                                  className="text-slate-400 hover:text-slate-200 p-1"
                                >
                                  <X size={16} />
                                </button>
                              </div>
                            ) : (
                              <div
                                onClick={() => onLoadTest(test)}
                                className="flex items-center gap-3 cursor-pointer group/title"
                              >
                                <div className="w-8 h-8 rounded-lg bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-200/60 dark:border-cyan-500/20 flex items-center justify-center text-cyan-600 dark:text-cyan-400 shrink-0 group-hover/title:bg-cyan-100 dark:group-hover/title:bg-cyan-500/20 transition-colors">
                                  <BookOpenCheck size={16} />
                                </div>
                                <div className="min-w-0">
                                  <div
                                    className="font-bold text-slate-900 dark:text-white group-hover/title:text-cyan-600 dark:group-hover/title:text-cyan-400 transition-colors text-sm truncate max-w-sm xl:max-w-md"
                                    title={test.title}
                                  >
                                    {test.title}
                                  </div>
                                  <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                                    {numQuestions} QUESTIONS • CLICK TO LAUNCH EXAM
                                  </div>
                                </div>
                              </div>
                            )}
                          </td>

                          {/* Category */}
                          <td className="p-4 hidden sm:table-cell whitespace-nowrap">
                            {editingId === test.id ? (
                              <input
                                value={editingCategory}
                                onChange={(e) => setEditingCategory(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleEditSave(test.id)}
                                className="bg-white dark:bg-slate-800 border border-cyan-400 rounded-lg px-2.5 py-1 text-sm text-slate-900 dark:text-white focus:outline-none w-full max-w-[180px]"
                                placeholder="Category"
                              />
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                                {test.computedCategory}
                              </span>
                            )}
                          </td>

                          {/* Date */}
                          <td className="p-4 text-xs font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {dateStr}
                          </td>

                          {/* Questions Count */}
                          <td className="p-4 text-center">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-200/50 dark:border-cyan-500/20 text-cyan-700 dark:text-cyan-400 text-xs font-mono font-bold">
                              <CheckCircle2 size={13} />
                              {numQuestions}
                            </span>
                          </td>

                          {/* Actions */}
                          <td className="p-4 text-right pr-6">
                            <div className="flex items-center justify-end gap-2">
                              {/* Prominent Retake Button */}
                              <button
                                type="button"
                                onClick={() => onLoadTest(test)}
                                className="px-3.5 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-sm hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap"
                              >
                                <Play size={13} className="fill-white" />
                                <span>Retake</span>
                              </button>

                              {/* Edit Button */}
                              <button
                                type="button"
                                onClick={() => handleEditInit(test)}
                                className="p-1.5 text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400 hover:bg-cyan-50 dark:hover:bg-cyan-500/10 rounded-lg transition-colors"
                                title="Edit Title & Category"
                              >
                                <Edit2 size={14} />
                              </button>

                              {/* Delete Button */}
                              <button
                                type="button"
                                onClick={() => handleDelete(test.id)}
                                disabled={deletionId === test.id}
                                className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-colors"
                                title="Delete Test"
                              >
                                {deletionId === test.id ? (
                                  <Loader2 size={14} className="animate-spin text-rose-500" />
                                ) : (
                                  <Trash2 size={14} />
                                )}
                              </button>

                              {/* More Menu (Move To) */}
                              <div className="relative">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setActionMenuId(actionMenuId === test.id ? null : test.id)
                                  }
                                  className="p-1.5 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                  title="Move to other tab"
                                >
                                  <MoreHorizontal size={14} />
                                </button>
                                {actionMenuId === test.id && (
                                  <div className="absolute right-0 top-full mt-1 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-xl z-30 py-1 overflow-hidden">
                                    <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
                                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                                        <MoveRight size={12} /> Move To
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => handleMove([test.id], 'paper_scanner')}
                                      className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-cyan-50 dark:hover:bg-cyan-900/20 hover:text-cyan-700 dark:hover:text-cyan-400 flex items-center justify-between"
                                    >
                                      Paper Scanner
                                      {(test.testType === 'paper_scanner' || !test.testType) && (
                                        <Check size={12} />
                                      )}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleMove([test.id], 'notes_to_mcq')}
                                      className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 hover:text-indigo-700 dark:hover:text-indigo-400 flex items-center justify-between"
                                    >
                                      Notes to MCQ
                                      {test.testType === 'notes_to_mcq' && <Check size={12} />}
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </main>
        </div>
      )}

      {/* Move Confirmation Modal */}
      {moveConfirmation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden"
          >
            <div className="p-6">
              <h3 className="text-base font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-2">
                Move Tests
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">
                Move <strong>{moveConfirmation.testIds.length}</strong> test(s) to{' '}
                <span className="font-bold text-cyan-600 dark:text-cyan-400">
                  {moveConfirmation.targetType === 'paper_scanner'
                    ? 'Paper Scanner Tests'
                    : 'Notes to MCQ Tests'}
                </span>
                ?
              </p>

              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setMoveConfirmation(null)}
                  disabled={isMoving}
                  className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={executeMove}
                  disabled={isMoving}
                  className="flex items-center gap-2 px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors disabled:opacity-50"
                >
                  {isMoving ? <Loader2 size={14} className="animate-spin" /> : null}
                  Confirm Move
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Folder Delete Confirmation Modal */}
      {folderToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden"
          >
            <div className="p-6">
              <h3 className="text-base font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-2 text-rose-600">
                Delete Subject Folder
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">
                Are you sure you want to delete folder <strong>"{folderToDelete}"</strong> and all tests stored inside it? This action cannot be undone.
              </p>

              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setFolderToDelete(null)}
                  disabled={isDeletingFolder}
                  className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDeleteFolder}
                  disabled={isDeletingFolder}
                  className="flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors disabled:opacity-50"
                >
                  {isDeletingFolder ? <Loader2 size={14} className="animate-spin" /> : null}
                  Delete Folder
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
};
