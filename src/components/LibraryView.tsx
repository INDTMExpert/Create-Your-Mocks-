import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { User } from 'firebase/auth';
import {
  Folder,
  FolderOpen,
  FolderPlus,
  Play,
  Trash2,
  Edit2,
  Check,
  X,
  Loader2,
  Search,
  MoreVertical,
  Plus,
  FileText,
  Calendar,
  Sparkles,
  BookOpenCheck,
  BrainCircuit,
  FileUp,
  Download,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  MoveRight,
  Layers,
  BarChart2,
  Maximize2,
  Minimize2,
  Network,
  Shuffle,
  Database,
  Cpu
} from 'lucide-react';
import { cn } from '../lib/utils';
import {
  SavedTest,
  getSavedTests,
  deleteTest,
  updateTestTitleAndCategory,
  updateMultipleTestTypes,
  getTestAttempts
} from '../firebase';
import { TestAttemptRecord } from '../types';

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
  onNavigateNotes,
}) => {
  // Real Firestore Data
  const [tests, setTests] = useState<SavedTest[]>([]);
  const [testAttempts, setTestAttempts] = useState<TestAttemptRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [libraryTab, setLibraryTab] = useState<'paper_scanner' | 'notes_to_mcq'>('paper_scanner');
  const [typeDropdownFilter, setTypeDropdownFilter] = useState<'all' | 'paper_scanner' | 'notes_to_mcq'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name' | 'questions' | 'accuracy'>('newest');

  // Pagination (5 items per page, exactly as shown in reference design: "Showing 1-5 of 12 tests")
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 5;

  // Selection for bulk actions
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Active Menu / Action states
  const [actionMenuId, setActionMenuId] = useState<string | null>(null);
  const [showNewTestMenu, setShowNewTestMenu] = useState(false);
  const newTestMenuRef = useRef<HTMLDivElement>(null);

  // Dialog States
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState<boolean>(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);

  const [folderToDelete, setFolderToDelete] = useState<string | null>(null);
  const [isDeletingFolder, setIsDeletingFolder] = useState(false);

  const [isCreateFolderOpen, setIsCreateFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [showSidebar, setShowSidebar] = useState<boolean>(true);

  const [editingTest, setEditingTest] = useState<{ id: string; title: string; category: string } | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [moveConfirmation, setMoveConfirmation] = useState<{
    testIds: string[];
    targetType: 'paper_scanner' | 'notes_to_mcq';
  } | null>(null);
  const [isMoving, setIsMoving] = useState(false);

  // Custom user-created folders kept locally in addition to categories
  const [customFolders, setCustomFolders] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(`cym_custom_folders_${user.uid}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Fetch real saved tests and attempts from Firestore
  useEffect(() => {
    const fetchAllData = async () => {
      setIsLoading(true);
      try {
        const [testsRes, attemptsRes] = await Promise.all([
          getSavedTests(user.uid),
          getTestAttempts(user.uid),
        ]);
        setTests(testsRes);
        setTestAttempts(attemptsRes);
      } catch (err) {
        console.error('Failed to load library data from Firebase:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchAllData();
  }, [user.uid]);

  // Close menus on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (newTestMenuRef.current && !newTestMenuRef.current.contains(e.target as Node)) {
        setShowNewTestMenu(false);
      }
      if (actionMenuId) {
        setActionMenuId(null);
      }
    };
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, [actionMenuId]);

  // Compute categories and attach computedCategory
  const testsWithCategory = useMemo(() => {
    return tests.map((test) => {
      let computedCategory = test.category?.trim() || 'Mixed / General';
      if ((!test.category || test.category.trim() === '') && test.questions) {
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

  // Compute accuracy mapping from real completed test attempts
  const accuracyByTestId = useMemo(() => {
    const map: Record<string, { latestAccuracy: number; count: number }> = {};
    testAttempts.forEach((attempt) => {
      if (attempt.testId) {
        if (map[attempt.testId] === undefined) {
          map[attempt.testId] = {
            latestAccuracy: Math.round(attempt.scorePercentage),
            count: 1,
          };
        } else {
          map[attempt.testId].count++;
        }
      }
    });
    return map;
  }, [testAttempts]);

  // Derive unique subject folders (combining computed categories and custom folders)
  const folders = useMemo(() => {
    const set = new Set<string>();
    testsWithCategory.forEach((t) => {
      if (t.computedCategory) set.add(t.computedCategory);
    });
    customFolders.forEach((f) => set.add(f));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [testsWithCategory, customFolders]);

  // Filter tests according to folder, search, type dropdown, and segmented tabs
  const filteredTests = useMemo(() => {
    let list = testsWithCategory;

    // 1. Folder filter
    if (selectedFolder) {
      list = list.filter((t) => t.computedCategory === selectedFolder);
    }

    // 2. Type Dropdown Filter
    if (typeDropdownFilter === 'paper_scanner') {
      list = list.filter((t) => t.testType === 'paper_scanner' || !t.testType);
    } else if (typeDropdownFilter === 'notes_to_mcq') {
      list = list.filter((t) => t.testType === 'notes_to_mcq');
    } else {
      // 'all': segmented tab governs the active source view
      if (libraryTab === 'paper_scanner') {
        list = list.filter((t) => t.testType === 'paper_scanner' || !t.testType);
      } else {
        list = list.filter((t) => t.testType === 'notes_to_mcq');
      }
    }

    // 3. Search Query Filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.computedCategory.toLowerCase().includes(q) ||
          (t.questions &&
            t.questions.some(
              (ques: any) =>
                ques.subject?.toLowerCase().includes(q) ||
                ques.question?.toLowerCase().includes(q)
            ))
      );
    }

    // 4. Sort logic
    const getTime = (item: any) => {
      if (!item?.createdAt) return 0;
      if (typeof item.createdAt.toMillis === 'function') return item.createdAt.toMillis();
      if (typeof item.createdAt.seconds === 'number') return item.createdAt.seconds * 1000;
      if (item.createdAt instanceof Date) return item.createdAt.getTime();
      return 0;
    };

    return [...list].sort((a, b) => {
      if (sortBy === 'newest') return getTime(b) - getTime(a);
      if (sortBy === 'oldest') return getTime(a) - getTime(b);
      if (sortBy === 'name') return a.title.localeCompare(b.title);
      if (sortBy === 'questions') {
        const qA = a.questions?.length || 0;
        const qB = b.questions?.length || 0;
        return qB - qA;
      }
      if (sortBy === 'accuracy') {
        const accA = accuracyByTestId[a.id]?.latestAccuracy ?? -1;
        const accB = accuracyByTestId[b.id]?.latestAccuracy ?? -1;
        return accB - accA;
      }
      return 0;
    });
  }, [
    testsWithCategory,
    selectedFolder,
    typeDropdownFilter,
    libraryTab,
    searchQuery,
    sortBy,
    accuracyByTestId,
  ]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedFolder, libraryTab, typeDropdownFilter, searchQuery, sortBy]);

  // Pagination calculation
  const totalTests = filteredTests.length;
  const totalPages = Math.max(1, Math.ceil(totalTests / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalTests);
  const paginatedTests = filteredTests.slice(startIndex, endIndex);

  // Checkbox selection on current page
  const allCurrentPageSelected =
    paginatedTests.length > 0 && paginatedTests.every((t) => selectedIds.has(t.id));

  const handleToggleSelectAllCurrentPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allCurrentPageSelected) {
        paginatedTests.forEach((t) => next.delete(t.id));
      } else {
        paginatedTests.forEach((t) => next.add(t.id));
      }
      return next;
    });
  };

  const handleToggleSelectRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Delete Handlers
  const handleConfirmDeleteSingle = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    const targetId = deleteTarget.id;
    setTests((prev) => prev.filter((t) => t.id !== targetId));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(targetId);
      return next;
    });
    setDeleteTarget(null);
    try {
      await deleteTest(targetId, user.uid);
    } catch (err) {
      console.warn('Note: Cloud deletion issue, test deleted locally:', err);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleConfirmBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    setIsBulkDeleting(true);
    const idsToDelete = Array.from(selectedIds);
    setTests((prev) => prev.filter((t) => !selectedIds.has(t.id)));
    setSelectedIds(new Set());
    setBulkDeleteConfirm(false);
    try {
      await Promise.all(idsToDelete.map((id) => deleteTest(id, user.uid)));
    } catch (err) {
      console.warn('Note: Cloud deletion issue, tests deleted locally:', err);
    } finally {
      setIsBulkDeleting(false);
    }
  };

  // Folder Delete Handler
  const handleConfirmDeleteFolder = async () => {
    if (!folderToDelete) return;
    setIsDeletingFolder(true);
    const testsInFolder = testsWithCategory.filter(
      (t) => t.computedCategory === folderToDelete
    );
    const idsInFolder = new Set(testsInFolder.map((t) => t.id));
    setTests((prev) => prev.filter((t) => !idsInFolder.has(t.id)));

    // Remove from custom folders if present
    const nextCustom = customFolders.filter((f) => f !== folderToDelete);
    setCustomFolders(nextCustom);
    localStorage.setItem(`cym_custom_folders_${user.uid}`, JSON.stringify(nextCustom));

    if (selectedFolder === folderToDelete) {
      setSelectedFolder(null);
    }
    const currentFolder = folderToDelete;
    setFolderToDelete(null);

    try {
      await Promise.all(testsInFolder.map((t) => deleteTest(t.id, user.uid)));
    } catch (err) {
      console.warn('Note: Cloud deletion issue for folder ' + currentFolder + ', deleted locally:', err);
    } finally {
      setIsDeletingFolder(false);
    }
  };

  // Create Folder Handler
  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;

    if (!customFolders.includes(trimmed)) {
      const updated = [...customFolders, trimmed];
      setCustomFolders(updated);
      localStorage.setItem(`cym_custom_folders_${user.uid}`, JSON.stringify(updated));
    }

    // If tests are currently selected, assign them to this new folder immediately!
    if (selectedIds.size > 0) {
      const ids = Array.from(selectedIds);
      setTests((prev) =>
        prev.map((t) => (selectedIds.has(t.id) ? { ...t, category: trimmed } : t))
      );
      setSelectedIds(new Set());
      try {
        await Promise.all(
          ids.map((id) => {
            const currentTest = tests.find((t) => t.id === id);
            return updateTestTitleAndCategory(id, currentTest?.title, trimmed, user.uid);
          })
        );
      } catch (err) {
        console.warn('Note: Cloud sync encountered an issue, folder assignments saved locally:', err);
      }
    }

    setSelectedFolder(trimmed);
    setNewFolderName('');
    setIsCreateFolderOpen(false);
  };

  // Edit Test Metadata Handler
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTest || !editingTest.title.trim()) return;
    setIsSavingEdit(true);
    const updatedId = editingTest.id;
    const updatedTitle = editingTest.title.trim();
    const updatedCategory = editingTest.category.trim();

    // Optimistically update test in state & close dialog right away
    setTests((prev) =>
      prev.map((t) =>
        t.id === updatedId
          ? { ...t, title: updatedTitle, category: updatedCategory }
          : t
      )
    );
    setEditingTest(null);

    try {
      await updateTestTitleAndCategory(
        updatedId,
        updatedTitle,
        updatedCategory,
        user.uid
      );
    } catch (err) {
      console.warn('Note: Cloud sync encountered an issue, changes saved locally in browser:', err);
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Move tests between source types (Paper Scanner vs Notes to MCQ)
  const handleExecuteMove = async () => {
    if (!moveConfirmation) return;
    setIsMoving(true);
    const { testIds, targetType } = moveConfirmation;
    setTests((prev) =>
      prev.map((t) =>
        testIds.includes(t.id)
          ? { ...t, testType: targetType }
          : t
      )
    );
    setSelectedIds(new Set());
    setMoveConfirmation(null);
    try {
      await updateMultipleTestTypes(testIds, targetType, user.uid);
    } catch (err) {
      console.warn('Note: Cloud sync encountered an issue, test types saved locally:', err);
    } finally {
      setIsMoving(false);
    }
  };

  // Export JSON of a saved test
  const handleExportJSON = (test: SavedTest) => {
    try {
      const decoded = test.questions || JSON.parse(test.questionsStringified);
      const dataStr =
        'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(decoded, null, 2));
      const downloadAnchorNode = document.createElement('a');
      downloadAnchorNode.setAttribute('href', dataStr);
      downloadAnchorNode.setAttribute(
        'download',
        `${(test.title || 'mock_test').replace(/[^a-zA-Z0-9_-]/g, '_')}.json`
      );
      document.body.appendChild(downloadAnchorNode);
      downloadAnchorNode.click();
      downloadAnchorNode.remove();
    } catch (err) {
      console.error('Failed to export test JSON', err);
    }
  };

  // Category badge styling helper matching reference image
  const getCategoryBadge = (category: string) => {
    const lower = category.toLowerCase();
    if (
      lower.includes('digital') ||
      lower.includes('logic') ||
      lower.includes('ai') ||
      lower.includes('math')
    ) {
      return 'bg-[#231245] border border-[#52258F] text-[#C084FC]';
    }
    if (
      lower.includes('dbms') ||
      lower.includes('data') ||
      lower.includes('sql') ||
      lower.includes('database')
    ) {
      return 'bg-[#382012] border border-[#7C3D18] text-[#FB923C]';
    }
    if (
      lower.includes('network') ||
      lower.includes('cloud') ||
      lower.includes('security')
    ) {
      return 'bg-[#142144] border border-[#273F7A] text-[#818CF8]';
    }
    if (lower.includes('mixed')) {
      return 'bg-[#0B2A33] border border-[#145666] text-[#2DD4BF]';
    }
    return 'bg-[#101F3B] border border-[#1C3663] text-cyan-300';
  };

  // Color-coded test icon badge helper matching reference rows
  const getTestIconBadge = (idx: number, category: string) => {
    const lower = category.toLowerCase();
    if (lower.includes('digital') || lower.includes('logic') || lower.includes('hardware')) {
      return {
        bg: 'bg-[#3B0764]/60 border border-[#7E22CE]/60 text-[#C084FC]',
        icon: <Cpu size={14} />
      };
    }
    if (
      lower.includes('dbms') ||
      lower.includes('database') ||
      lower.includes('sql') ||
      lower.includes('data')
    ) {
      return {
        bg: 'bg-[#431407]/65 border border-[#C2410C]/60 text-[#FB923C]',
        icon: <Database size={14} />
      };
    }
    if (lower.includes('network') || lower.includes('cloud') || lower.includes('security')) {
      return {
        bg: 'bg-[#1E1B4B]/70 border border-[#4338CA]/60 text-[#818CF8]',
        icon: <Network size={14} />
      };
    }
    if (lower.includes('mixed')) {
      return {
        bg: 'bg-[#042F2E]/70 border border-[#0D9488]/60 text-[#2DD4BF]',
        icon: <Shuffle size={14} />
      };
    }
    if (idx % 4 === 0) {
      return {
        bg: 'bg-[#082F49]/60 border border-[#0284C7]/60 text-[#38BDF8]',
        icon: <FileText size={14} />
      };
    }
    if (idx % 4 === 1) {
      return {
        bg: 'bg-[#064E3B]/60 border border-[#059669]/60 text-[#34D399]',
        icon: <BookOpenCheck size={14} />
      };
    }
    if (idx % 4 === 2) {
      return {
        bg: 'bg-[#4C0519]/60 border border-[#E11D48]/60 text-[#FB7185]',
        icon: <BrainCircuit size={14} />
      };
    }
    return {
      bg: 'bg-[#451A03]/60 border border-[#D97706]/60 text-[#FBBF24]',
      icon: <Layers size={14} />
    };
  };

  return (
    <div className="w-full max-w-[1920px] mx-auto px-1 sm:px-3 lg:px-4 py-2 sm:py-3">
      {/* Main Workspace Card with Expanded Horizontal Room */}
      <div className="w-full bg-[#071126] border border-[#142342] rounded-3xl p-3 sm:p-5 lg:p-6 xl:p-7 shadow-[0_0_40px_rgba(2,8,20,0.8)] relative overflow-hidden">
        {/* Subtle Ambient Glow */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-purple-500/5 rounded-full blur-3xl pointer-events-none" />

        {/* Responsive Flex Layout: Compact Sidebar + Expansive Workspace */}
        <div className="flex flex-col lg:flex-row gap-5 xl:gap-6 items-start w-full">
          {/* ============================================================== */}
          {/* LEFT SIDEBAR: "TEST LIBRARY" & Subject Folders                 */}
          {/* ============================================================== */}
          {showSidebar && (
            <aside className="w-full lg:w-56 xl:w-64 2xl:w-72 shrink-0 flex flex-col justify-between h-full lg:min-h-[580px] pr-0 lg:pr-4 border-b lg:border-b-0 lg:border-r border-[#142342] pb-6 lg:pb-0">
              <div>
                {/* Header Title & Real Record Count */}
                <div className="mb-6">
                  <h2 className="text-xl sm:text-2xl font-extrabold text-white uppercase tracking-wider">
                    TEST LIBRARY
                  </h2>
                  <p className="text-xs text-[#7E8B9F] font-medium mt-1">
                    Found {testsWithCategory.length} saved records.
                  </p>
                </div>

              {/* Mobile Subject Folder Carousel / Selector for small screens */}
              <div className="lg:hidden mb-4">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Select Folder
                </label>
                <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
                  <button
                    type="button"
                    onClick={() => setSelectedFolder(null)}
                    className={cn(
                      'px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5',
                      selectedFolder === null
                        ? 'bg-[#0B1A30] border border-[#00D4FF] text-white shadow-[0_0_10px_rgba(0,212,255,0.25)]'
                        : 'bg-[#0A1630] border border-[#142342] text-slate-400'
                    )}
                  >
                    <Folder size={14} className={selectedFolder === null ? 'text-[#00D4FF]' : 'text-slate-400'} />
                    <span>All Tests</span>
                    <span className="ml-1 text-[10px] font-mono font-bold bg-[#0E2744] text-[#00D4FF] px-1.5 py-0.5 rounded-full">
                      {testsWithCategory.length}
                    </span>
                  </button>

                  {folders.map((folder) => {
                    const count = testsWithCategory.filter((t) => t.computedCategory === folder).length;
                    const isSelected = selectedFolder === folder;
                    return (
                      <button
                        key={folder}
                        type="button"
                        onClick={() => setSelectedFolder(folder)}
                        className={cn(
                          'px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5',
                          isSelected
                            ? 'bg-[#0B1A30] border border-[#00D4FF] text-white shadow-[0_0_10px_rgba(0,212,255,0.25)]'
                            : 'bg-[#0A1630] border border-[#142342] text-slate-400'
                        )}
                      >
                        <FolderOpen size={14} className={isSelected ? 'text-[#00D4FF]' : 'text-slate-400'} />
                        <span>{folder}</span>
                        <span className="ml-1 text-[10px] font-mono font-bold bg-[#0E2744] text-slate-300 px-1.5 py-0.5 rounded-full">
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Desktop Subject Folders List */}
              <div className="hidden lg:flex flex-col space-y-2 max-h-[460px] overflow-y-auto pr-1 select-none">
                {/* "All Tests" Folder Button */}
                <button
                  type="button"
                  onClick={() => setSelectedFolder(null)}
                  className={cn(
                    'w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all group border',
                    selectedFolder === null
                      ? 'bg-[#0B1A30] border-[#00D4FF] text-white shadow-[0_0_15px_rgba(0,212,255,0.25)]'
                      : 'border-transparent text-slate-400 hover:text-white hover:bg-[#0A1630]'
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Folder
                      size={16}
                      className={cn(
                        'shrink-0 transition-colors',
                        selectedFolder === null ? 'text-[#00D4FF]' : 'text-slate-400 group-hover:text-cyan-400'
                      )}
                    />
                    <span className="truncate">All Tests</span>
                  </div>
                  <span
                    className={cn(
                      'text-[11px] font-mono font-bold px-2 py-0.5 rounded-full shrink-0 border',
                      selectedFolder === null
                        ? 'bg-[#0E2744] text-[#00D4FF] border-[#1B3A66]'
                        : 'bg-[#08142B] text-slate-400 border-[#142342] group-hover:text-slate-200'
                    )}
                  >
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
                          ? 'bg-[#0B1A30] border-[#00D4FF] text-white shadow-[0_0_15px_rgba(0,212,255,0.25)]'
                          : 'border-transparent text-slate-400 hover:text-white hover:bg-[#0A1630]'
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <FolderOpen
                          size={16}
                          className={cn(
                            'shrink-0 transition-colors',
                            isSelected ? 'text-[#00D4FF]' : 'text-slate-400 group-hover:text-cyan-400'
                          )}
                        />
                        <span className="truncate" title={folder}>
                          {folder}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={cn(
                            'text-[11px] font-mono font-bold px-2 py-0.5 rounded-full border',
                            isSelected
                              ? 'bg-[#0E2744] text-[#00D4FF] border-[#1B3A66]'
                              : 'bg-[#08142B] text-slate-400 border-[#142342] group-hover:text-slate-200'
                          )}
                        >
                          {count}
                        </span>

                        {/* Folder Delete Button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setFolderToDelete(folder);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 hover:text-rose-400 hover:bg-rose-950/40 rounded transition-all ml-1"
                          title="Delete folder and contents"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bottom of Sidebar: "+ Create Folder" Button matching reference design */}
            <div className="pt-4 mt-auto">
              <button
                type="button"
                onClick={() => setIsCreateFolderOpen(true)}
                className="w-full py-2.5 px-4 rounded-xl border border-[#1B3563] bg-[#0A1630] hover:bg-[#0D1F42] hover:border-[#00D4FF]/60 text-slate-300 hover:text-white text-xs font-semibold flex items-center justify-center gap-2 transition-all shadow-sm active:scale-[0.98]"
              >
                <Sparkles size={14} className="text-[#00D4FF]" />
                <span>Create Folder</span>
              </button>
            </div>
          </aside>
          )}

          {/* ============================================================== */}
          {/* RIGHT WORKSPACE: Toolbar, Segmented Tabs, Table & Pagination    */}
          {/* ============================================================== */}
          <main className="flex-1 min-w-0 w-full flex flex-col">
            {/* 1. Top Toolbar: Search Bar, Type Dropdown, and "+ New Test" Button */}
            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 mb-5">
              {/* Search Bar */}
              <div className="relative flex-1 max-w-md">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search tests, subjects or keywords..."
                  className="w-full pl-9 pr-8 py-2.5 bg-[#050C1D] border border-[#142342] focus:border-[#00D4FF] rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              {/* Controls: Type Dropdown & + New Test Button */}
              <div className="flex items-center gap-2.5 justify-end">
                {/* Type Filter Select matching reference "All Types" */}
                <select
                  value={typeDropdownFilter}
                  onChange={(e: any) => setTypeDropdownFilter(e.target.value)}
                  className="bg-[#050C1D] border border-[#142342] focus:border-[#00D4FF] rounded-xl px-3.5 py-2.5 text-xs font-medium text-slate-200 focus:outline-none transition-colors"
                >
                  <option value="all">All Types</option>
                  <option value="paper_scanner">Paper Scanner</option>
                  <option value="notes_to_mcq">Notes to MCQ</option>
                </select>

                {/* Sort Option (Optional compact selector) */}
                <select
                  value={sortBy}
                  onChange={(e: any) => setSortBy(e.target.value)}
                  className="hidden sm:block bg-[#050C1D] border border-[#142342] focus:border-[#00D4FF] rounded-xl px-3 py-2.5 text-xs font-medium text-slate-200 focus:outline-none transition-colors"
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                  <option value="name">Name (A-Z)</option>
                  <option value="questions">Questions Count</option>
                  <option value="accuracy">Accuracy</option>
                </select>

                {/* Maximize / Toggle Sidebar button to expand table width horizontally */}
                <button
                  type="button"
                  onClick={() => setShowSidebar((prev) => !prev)}
                  className={cn(
                    'hidden lg:flex items-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all',
                    !showSidebar
                      ? 'bg-[#00D4FF]/15 border-[#00D4FF] text-[#00D4FF] shadow-[0_0_12px_rgba(0,212,255,0.25)]'
                      : 'bg-[#050C1D] border-[#142342] text-slate-400 hover:text-white hover:border-[#1E3A6B]'
                  )}
                  title={showSidebar ? 'Expand table width (hide sidebar)' : 'Show subject folders sidebar'}
                >
                  {showSidebar ? <Maximize2 size={14} /> : <Minimize2 size={14} />}
                  <span className="hidden xl:inline">{showSidebar ? 'Full Width' : 'Sidebar'}</span>
                </button>

                {/* "+ New Test" Action Button with quick dropdown */}
                <div className="relative" ref={newTestMenuRef}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowNewTestMenu((prev) => !prev);
                    }}
                    className="h-10 px-4 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] hover:from-[#4338CA] hover:to-[#6D28D9] text-white font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-[0_0_15px_rgba(124,58,237,0.35)] transition-all transform hover:scale-[1.02] active:scale-[0.98]"
                  >
                    <Plus size={15} strokeWidth={2.5} />
                    <span>New Test</span>
                  </button>

                  {/* Dropdown Menu for New Test */}
                  {showNewTestMenu && (
                    <div className="absolute right-0 top-full mt-2 w-52 bg-[#081226] border border-[#1B3563] shadow-[0_0_25px_rgba(0,0,0,0.8)] rounded-xl z-50 py-1 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                      <div className="px-3 py-2 border-b border-[#142342]">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Create New Test
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShowNewTestMenu(false);
                          if (onNavigateCreate) onNavigateCreate();
                        }}
                        className="w-full text-left px-3.5 py-2.5 text-xs font-medium text-slate-200 hover:bg-cyan-950/40 hover:text-[#00D4FF] flex items-center gap-2.5 transition-colors"
                      >
                        <FileUp size={15} className="text-[#00D4FF]" />
                        <span>Paper Scanner</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowNewTestMenu(false);
                          if (onNavigateNotes) onNavigateNotes();
                        }}
                        className="w-full text-left px-3.5 py-2.5 text-xs font-medium text-slate-200 hover:bg-purple-950/40 hover:text-[#C084FC] flex items-center gap-2.5 transition-colors"
                      >
                        <BrainCircuit size={15} className="text-[#C084FC]" />
                        <span>Notes to MCQ</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 2. Segmented Test-Type Tabs matching reference design */}
            <div className="mb-4">
              <div className="inline-flex p-1 bg-[#050C1D] rounded-2xl border border-[#142342] shadow-inner">
                {/* Paper Scanner Tab */}
                <button
                  type="button"
                  onClick={() => {
                    setLibraryTab('paper_scanner');
                    setTypeDropdownFilter('all');
                  }}
                  className={cn(
                    'py-2 px-6 rounded-xl text-xs font-bold transition-all flex items-center gap-2',
                    libraryTab === 'paper_scanner'
                      ? 'bg-[#0B1E38] border border-[#00D4FF] text-[#00D4FF] shadow-[0_0_15px_rgba(0,212,255,0.25)]'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  )}
                >
                  <span>Paper Scanner Tests</span>
                </button>

                {/* Notes to MCQ Tab */}
                <button
                  type="button"
                  onClick={() => {
                    setLibraryTab('notes_to_mcq');
                    setTypeDropdownFilter('all');
                  }}
                  className={cn(
                    'py-2 px-6 rounded-xl text-xs font-bold transition-all flex items-center gap-2',
                    libraryTab === 'notes_to_mcq'
                      ? 'bg-[#181138] border border-[#A855F7] text-[#C084FC] shadow-[0_0_15px_rgba(168,85,247,0.25)]'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  )}
                >
                  <span>Notes to MCQ Tests</span>
                </button>
              </div>
            </div>

            {/* Bulk Actions Banner (When items are checked) */}
            {selectedIds.size > 0 && (
              <div className="mb-4 p-2.5 px-4 rounded-xl bg-[#091733] border border-[#1B3A66] flex flex-wrap items-center justify-between gap-3 animate-in fade-in duration-200">
                <div className="text-xs text-[#00D4FF] font-semibold flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#00D4FF] animate-pulse" />
                  <span>{selectedIds.size} test(s) selected</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setMoveConfirmation({
                        testIds: Array.from(selectedIds),
                        targetType: libraryTab === 'paper_scanner' ? 'notes_to_mcq' : 'paper_scanner',
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#0F2347] hover:bg-[#16356B] text-slate-200 text-xs font-semibold flex items-center gap-1.5 border border-[#1E3E73] transition-colors"
                  >
                    <MoveRight size={13} />
                    <span>Move to {libraryTab === 'paper_scanner' ? 'Notes to MCQ' : 'Paper Scanner'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkDeleteConfirm(true)}
                    className="px-3 py-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900/80 text-rose-300 text-xs font-semibold flex items-center gap-1.5 border border-rose-800 transition-colors"
                  >
                    <Trash2 size={13} />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            )}

            {/* 3. Real Saved Tests Table */}
            {isLoading ? (
              <div className="w-full py-24 flex flex-col items-center justify-center bg-[#050C1D] rounded-2xl border border-[#142342]">
                <Loader2 size={32} className="animate-spin text-[#00D4FF] mb-3" />
                <span className="text-xs font-mono uppercase tracking-wider text-slate-400">
                  Loading tests from Firestore...
                </span>
              </div>
            ) : filteredTests.length === 0 ? (
              <div className="w-full py-20 px-4 text-center bg-[#050C1D] rounded-2xl border border-[#142342] flex flex-col items-center justify-center">
                <BookOpenCheck size={40} className="text-slate-600 mb-3" />
                <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-1">
                  No Saved Tests Found
                </h4>
                <p className="text-xs text-slate-400 max-w-sm font-medium mb-6">
                  {searchQuery
                    ? `No tests matching "${searchQuery}".`
                    : selectedFolder
                    ? `Folder "${selectedFolder}" contains no records.`
                    : 'Save tests from Paper Scanner or Notes to MCQ to access them anytime.'}
                </p>
                <div className="flex items-center gap-3">
                  {onNavigateCreate && (
                    <button
                      type="button"
                      onClick={onNavigateCreate}
                      className="px-4 py-2 bg-[#00D4FF] hover:bg-cyan-400 text-[#040914] rounded-xl text-xs font-bold uppercase tracking-wider transition-all shadow-[0_0_12px_rgba(0,212,255,0.3)]"
                    >
                      Scan Paper
                    </button>
                  )}
                  {onNavigateNotes && (
                    <button
                      type="button"
                      onClick={onNavigateNotes}
                      className="px-4 py-2 bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all shadow-[0_0_12px_rgba(168,85,247,0.3)]"
                    >
                      Notes to MCQ
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="w-full overflow-x-auto bg-[#050C1D] rounded-2xl border border-[#142342] shadow-inner scrollbar-thin scrollbar-thumb-cyan-500/20 scrollbar-track-transparent">
                <table className="w-full text-left border-collapse table-auto">
                  {/* Table Header */}
                  <thead>
                    <tr className="border-b border-[#142342] text-[11px] font-semibold text-[#8B98AD] uppercase tracking-wider select-none">
                      {/* Checkbox Header */}
                      <th className="py-3 px-3 w-10 text-center shrink-0">
                        <button
                          type="button"
                          onClick={handleToggleSelectAllCurrentPage}
                          className={cn(
                            'w-4 h-4 rounded-md border flex items-center justify-center transition-colors',
                            allCurrentPageSelected
                              ? 'bg-[#00D4FF] border-[#00D4FF] text-black'
                              : 'bg-[#071329] border-[#1C3663] text-transparent hover:border-cyan-400'
                          )}
                          title="Select all on this page"
                        >
                          {allCurrentPageSelected && <Check size={11} strokeWidth={3.5} />}
                        </button>
                      </th>

                      <th className="py-3 px-3 min-w-[180px]">Test Name</th>
                      <th className="py-3 px-3 whitespace-nowrap shrink-0">Category</th>
                      <th className="py-3 px-3 whitespace-nowrap shrink-0">
                        <div className="flex items-center gap-1.5">
                          <Calendar size={13} className="text-[#00D4FF]" />
                          <span>Date Created</span>
                        </div>
                      </th>
                      <th className="py-3 px-3 text-center whitespace-nowrap shrink-0">Questions</th>
                      <th className="py-3 px-3 whitespace-nowrap shrink-0">Accuracy</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap shrink-0">Actions</th>
                    </tr>
                  </thead>

                  {/* Table Body */}
                  <tbody className="divide-y divide-[#0F1B33]">
                    {paginatedTests.map((test, idx) => {
                      const isSelected = selectedIds.has(test.id);
                      const numQuestions = test.questions?.length || 0;
                      const dateStr = test.createdAt
                        ? new Date(
                            test.createdAt.seconds
                              ? test.createdAt.seconds * 1000
                              : test.createdAt
                          ).toLocaleDateString('en-GB')
                        : 'Recent';

                      const iconBadge = getTestIconBadge(idx, test.computedCategory);
                      const attemptInfo = accuracyByTestId[test.id];
                      const accuracy = attemptInfo !== undefined ? attemptInfo.latestAccuracy : null;

                      return (
                        <tr
                          key={test.id}
                          className={cn(
                            'transition-colors group',
                            isSelected
                              ? 'bg-[#0B1E38]/60 hover:bg-[#0E2648]/70'
                              : 'hover:bg-[#08152E]/70'
                          )}
                        >
                          {/* Row Checkbox */}
                          <td className="py-3 px-3 text-center shrink-0">
                            <button
                              type="button"
                              onClick={() => handleToggleSelectRow(test.id)}
                              className={cn(
                                'w-4 h-4 rounded-md border flex items-center justify-center transition-colors',
                                isSelected
                                  ? 'bg-[#00D4FF] border-[#00D4FF] text-black'
                                  : 'bg-[#071329] border-[#1C3663] text-transparent hover:border-cyan-400'
                              )}
                            >
                              {isSelected && <Check size={11} strokeWidth={3.5} />}
                            </button>
                          </td>

                          {/* Test Name with colored badge */}
                          <td className="py-3 px-3 min-w-[180px]">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className={cn(
                                  'w-7 h-7 rounded-lg flex items-center justify-center shrink-0 shadow-xs',
                                  iconBadge.bg
                                )}
                              >
                                {iconBadge.icon}
                              </div>
                              <span
                                onClick={() => onLoadTest(test)}
                                className="text-xs font-semibold text-white hover:text-[#00D4FF] line-clamp-1 cursor-pointer transition-colors"
                                title={test.title}
                              >
                                {test.title}
                              </span>
                            </div>
                          </td>

                          {/* Category Badge matching reference style */}
                          <td className="py-3 px-3 whitespace-nowrap shrink-0">
                            <span
                              className={cn(
                                'px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider',
                                getCategoryBadge(test.computedCategory)
                              )}
                            >
                              {test.computedCategory}
                            </span>
                          </td>

                          {/* Date Created */}
                          <td className="py-3 px-3 text-xs font-mono text-[#8B98AD] whitespace-nowrap shrink-0">
                            {dateStr}
                          </td>

                          {/* Questions Count */}
                          <td className="py-3 px-3 text-center whitespace-nowrap shrink-0">
                            <span className="text-xs font-bold text-white font-mono">
                              {numQuestions}
                            </span>
                          </td>

                          {/* Accuracy with progress bar or "—" if not attempted */}
                          <td className="py-3 px-3 whitespace-nowrap shrink-0">
                            {accuracy !== null ? (
                              <div className="flex flex-col">
                                <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-[#00D4FF]">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]" />
                                  <span>{accuracy}%</span>
                                </div>
                                <div className="w-20 h-1.5 bg-[#0A1A33] rounded-full overflow-hidden mt-1 border border-[#162D52]">
                                  <div
                                    className="h-full bg-gradient-to-r from-teal-400 to-[#00D4FF] rounded-full shadow-[0_0_8px_rgba(0,212,255,0.6)]"
                                    style={{ width: `${Math.min(100, Math.max(8, accuracy))}%` }}
                                  />
                                </div>
                              </div>
                            ) : (
                              <span className="text-xs font-mono text-slate-500 italic">—</span>
                            )}
                          </td>

                          {/* Actions: Retake, Edit, Delete, More */}
                          <td className="py-3 px-4 text-right whitespace-nowrap shrink-0">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Retake Button matching reference image */}
                              <button
                                type="button"
                                onClick={() => onLoadTest(test)}
                                className="px-3 py-1 rounded-lg border border-[#00D4FF] hover:bg-[#00D4FF]/15 text-[#00D4FF] text-xs font-bold uppercase tracking-wider transition-all shadow-[0_0_10px_rgba(0,212,255,0.15)] active:scale-[0.98]"
                              >
                                Retake
                              </button>

                              {/* Edit Button */}
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingTest({
                                    id: test.id,
                                    title: test.title,
                                    category: test.computedCategory,
                                  })
                                }
                                className="p-1.5 text-slate-400 hover:text-cyan-400 hover:bg-[#0A1630] rounded-lg transition-colors"
                                title="Edit test title & category"
                              >
                                <Edit2 size={13} />
                              </button>

                              {/* Delete Button */}
                              <button
                                type="button"
                                onClick={() => setDeleteTarget({ id: test.id, title: test.title })}
                                className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 rounded-lg transition-colors"
                                title="Delete test"
                              >
                                <Trash2 size={13} />
                              </button>

                              {/* More Menu Dropdown */}
                              <div className="relative">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActionMenuId(actionMenuId === test.id ? null : test.id);
                                  }}
                                  className="p-1.5 text-slate-400 hover:text-white hover:bg-[#0A1630] rounded-lg transition-colors"
                                  title="More options"
                                >
                                  <MoreVertical size={13} />
                                </button>

                                {actionMenuId === test.id && (
                                  <div
                                    onClick={(e) => e.stopPropagation()}
                                    className="absolute right-0 top-full mt-1 w-44 bg-[#081226] border border-[#1B3563] shadow-[0_0_20px_rgba(0,0,0,0.85)] rounded-xl z-50 py-1 overflow-hidden animate-in fade-in duration-150"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActionMenuId(null);
                                        setMoveConfirmation({
                                          testIds: [test.id],
                                          targetType:
                                            test.testType === 'notes_to_mcq'
                                              ? 'paper_scanner'
                                              : 'notes_to_mcq',
                                        });
                                      }}
                                      className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-cyan-950/40 hover:text-[#00D4FF] flex items-center gap-2"
                                    >
                                      <MoveRight size={13} />
                                      <span>
                                        Move to{' '}
                                        {test.testType === 'notes_to_mcq'
                                          ? 'Paper Scanner'
                                          : 'Notes to MCQ'}
                                      </span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActionMenuId(null);
                                        handleExportJSON(test);
                                      }}
                                      className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-[#0B1A30] hover:text-[#00D4FF] flex items-center gap-2"
                                    >
                                      <Download size={13} />
                                      <span>Export JSON</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActionMenuId(null);
                                        setDeleteTarget({ id: test.id, title: test.title });
                                      }}
                                      className="w-full text-left px-3 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-950/40 flex items-center gap-2 border-t border-[#142342]"
                                    >
                                      <Trash2 size={13} />
                                      <span>Delete Test</span>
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

            {/* 4. Pagination Footer matching reference design: "Showing 1-5 of 12 tests" & "< 1 2 3 >" */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-5 pt-3">
              <span className="text-xs text-[#7E8B9F] font-medium">
                {totalTests > 0
                  ? `Showing ${startIndex + 1}-${endIndex} of ${totalTests} tests`
                  : 'Showing 0 tests'}
              </span>

              {totalPages > 1 && (
                <div className="flex items-center gap-1.5 select-none">
                  {/* Previous Button */}
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    title="Previous page"
                  >
                    <ChevronLeft size={16} />
                  </button>

                  {/* Page Numbers */}
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => setCurrentPage(pageNum)}
                      className={cn(
                        'min-w-[28px] h-7 px-2 rounded-lg text-xs font-bold transition-all',
                        currentPage === pageNum
                          ? 'bg-[#00D4FF] text-[#040914] shadow-[0_0_12px_rgba(0,212,255,0.4)]'
                          : 'text-slate-400 hover:text-white hover:bg-[#0A1630]'
                      )}
                    >
                      {pageNum}
                    </button>
                  ))}

                  {/* Next Button */}
                  <button
                    type="button"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    title="Next page"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              )}
            </div>
          </main>
        </div>
      </div>

      {/* ============================================================== */}
      {/* ACCESSIBLE MODALS & DIALOGS                                    */}
      {/* ============================================================== */}

      {/* 1. Delete Single Test Confirmation Dialog */}
      <AnimatePresence>
        {deleteTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[#071126] border border-[#1B3563] rounded-2xl shadow-2xl w-full max-w-sm p-6 text-white"
            >
              <div className="flex items-center gap-3 mb-3 text-rose-400">
                <AlertTriangle size={20} />
                <h3 className="text-base font-bold uppercase tracking-wider">
                  Delete Test
                </h3>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed mb-6">
                Are you sure you want to delete <strong>"{deleteTarget.title}"</strong>? This action is permanent and cannot be undone.
              </p>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  disabled={isDeleting}
                  className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteSingle}
                  disabled={isDeleting}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold uppercase tracking-wider transition-all disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isDeleting && <Loader2 size={13} className="animate-spin" />}
                  <span>Delete</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 2. Bulk Delete Confirmation Dialog */}
      <AnimatePresence>
        {bulkDeleteConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[#071126] border border-[#1B3563] rounded-2xl shadow-2xl w-full max-w-sm p-6 text-white"
            >
              <div className="flex items-center gap-3 mb-3 text-rose-400">
                <AlertTriangle size={20} />
                <h3 className="text-base font-bold uppercase tracking-wider">
                  Delete Multiple Tests
                </h3>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed mb-6">
                Are you sure you want to permanently delete <strong>{selectedIds.size}</strong> selected tests?
              </p>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setBulkDeleteConfirm(false)}
                  disabled={isBulkDeleting}
                  className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmBulkDelete}
                  disabled={isBulkDeleting}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold uppercase tracking-wider transition-all disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isBulkDeleting && <Loader2 size={13} className="animate-spin" />}
                  <span>Delete Selected</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 3. Folder Delete Confirmation Dialog */}
      <AnimatePresence>
        {folderToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[#071126] border border-[#1B3563] rounded-2xl shadow-2xl w-full max-w-sm p-6 text-white"
            >
              <div className="flex items-center gap-3 mb-3 text-rose-400">
                <AlertTriangle size={20} />
                <h3 className="text-base font-bold uppercase tracking-wider">
                  Delete Subject Folder
                </h3>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed mb-6">
                Delete folder <strong>"{folderToDelete}"</strong> and all tests inside it?
              </p>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setFolderToDelete(null)}
                  disabled={isDeletingFolder}
                  className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteFolder}
                  disabled={isDeletingFolder}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold uppercase tracking-wider transition-all disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isDeletingFolder && <Loader2 size={13} className="animate-spin" />}
                  <span>Delete Folder</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 4. Create Folder Dialog */}
      <AnimatePresence>
        {isCreateFolderOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[#071126] border border-[#1B3563] rounded-2xl shadow-2xl w-full max-w-sm p-6 text-white"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2 text-[#00D4FF]">
                  <FolderPlus size={18} />
                  <h3 className="text-base font-bold uppercase tracking-wider">
                    Create Folder
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCreateFolderOpen(false)}
                  className="text-slate-400 hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleCreateFolder}>
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Folder Name
                </label>
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="e.g. Operating Systems"
                  autoFocus
                  required
                  className="w-full px-3.5 py-2.5 bg-[#050C1D] border border-[#142342] focus:border-[#00D4FF] rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none mb-4"
                />

                {selectedIds.size > 0 && (
                  <p className="text-[11px] text-cyan-400 mb-4 bg-cyan-950/40 p-2.5 rounded-xl border border-cyan-800/60">
                    ⚡ {selectedIds.size} currently selected test(s) will be organized into this new folder.
                  </p>
                )}

                <div className="flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setIsCreateFolderOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-white transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-[#00D4FF] text-[#040914] font-bold text-xs uppercase tracking-wider transition-all shadow-[0_0_12px_rgba(0,212,255,0.3)] hover:scale-[1.02]"
                  >
                    Create
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 5. Edit Test Dialog */}
      <AnimatePresence>
        {editingTest && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[#071126] border border-[#1B3563] rounded-2xl shadow-2xl w-full max-w-sm p-6 text-white"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2 text-[#00D4FF]">
                  <Edit2 size={16} />
                  <h3 className="text-base font-bold uppercase tracking-wider">
                    Edit Test Info
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingTest(null)}
                  className="text-slate-400 hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSaveEdit}>
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Test Name
                </label>
                <input
                  type="text"
                  value={editingTest.title}
                  onChange={(e) =>
                    setEditingTest((prev) => (prev ? { ...prev, title: e.target.value } : null))
                  }
                  required
                  className="w-full px-3.5 py-2.5 bg-[#050C1D] border border-[#142342] focus:border-[#00D4FF] rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none mb-3"
                />

                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Category / Subject
                </label>
                <input
                  type="text"
                  value={editingTest.category}
                  onChange={(e) =>
                    setEditingTest((prev) => (prev ? { ...prev, category: e.target.value } : null))
                  }
                  required
                  className="w-full px-3.5 py-2.5 bg-[#050C1D] border border-[#142342] focus:border-[#00D4FF] rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none mb-5"
                />

                <div className="flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setEditingTest(null)}
                    disabled={isSavingEdit}
                    className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-white transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingEdit}
                    className="px-4 py-2 rounded-xl bg-[#00D4FF] hover:bg-cyan-400 text-[#040914] font-bold text-xs uppercase tracking-wider transition-all disabled:opacity-50 flex items-center gap-1.5 shadow-[0_0_12px_rgba(0,212,255,0.3)]"
                  >
                    {isSavingEdit && <Loader2 size={13} className="animate-spin" />}
                    <span>Save Changes</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 6. Move Test Dialog */}
      <AnimatePresence>
        {moveConfirmation && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[#071126] border border-[#1B3563] rounded-2xl shadow-2xl w-full max-w-sm p-6 text-white"
            >
              <h3 className="text-base font-bold uppercase tracking-wider mb-2">
                Move Test Type
              </h3>
              <p className="text-xs text-slate-300 mb-6 leading-relaxed">
                Move <strong>{moveConfirmation.testIds.length}</strong> test(s) to{' '}
                <span className="font-bold text-[#00D4FF]">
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
                  className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleExecuteMove}
                  disabled={isMoving}
                  className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs uppercase tracking-wider transition-all disabled:opacity-50 flex items-center gap-1.5 shadow-[0_0_12px_rgba(0,212,255,0.3)]"
                >
                  {isMoving && <Loader2 size={13} className="animate-spin" />}
                  <span>Confirm Move</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
