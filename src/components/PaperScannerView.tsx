import React, { useRef, useState, DragEvent, ChangeEvent } from 'react';
import { 
  FileUp, 
  FileText, 
  Image as ImageIcon, 
  X, 
  Check, 
  Globe, 
  Sparkles, 
  Loader2, 
  AlertTriangle,
  Plus
} from 'lucide-react';
import { ScannerHero } from './ScannerHero';

interface PaperScannerViewProps {
  files: File[];
  onFilesChange: (files: File[]) => void;
  useGoogleSearch: boolean;
  onToggleSearch: (val: boolean) => void;
  isProcessing: boolean;
  onStartExtraction: () => void;
  scanProgress: {
    batch: number;
    questionsCount: number;
    status: string;
    canStopEarly?: boolean;
  } | null;
  onStopEarly?: () => void;
  error: string | null;
  onClearError: () => void;
}

export const PaperScannerView: React.FC<PaperScannerViewProps> = ({
  files,
  onFilesChange,
  useGoogleSearch,
  onToggleSearch,
  isProcessing,
  onStartExtraction,
  scanProgress,
  onStopEarly,
  error,
  onClearError,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
      // Some were invalid
      alert("Some files were skipped. Only PDFs and images (PNG, JPG) under 10MB are supported.");
    }
    // Append to existing
    onFilesChange([...files, ...valid]);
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
    onFilesChange(files.filter((_, i) => i !== index));
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-4">
      {/* Top Hero Section */}
      <ScannerHero />

      {/* Error notification banner */}
      {error && (
        <div className="mb-6 p-4 rounded-xl bg-rose-950/80 border border-rose-800/80 text-rose-200 text-xs sm:text-sm flex items-start justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-2.5">
            <AlertTriangle size={18} className="text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={onClearError}
            className="p-1 hover:bg-rose-900 rounded text-rose-300 hover:text-white transition-colors"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Main 2-Column Section (~2:1 grid on desktop, stacked on mobile) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch mb-6">
        {/* Left Column: Expansive Upload Dropzone (8 cols on lg) */}
        <div className="lg:col-span-8 bg-[#071026] rounded-2xl border border-[#16233B] p-6 sm:p-8 flex flex-col justify-between shadow-xl relative overflow-hidden group">
          {/* Subtle background gradient shimmer */}
          <div className="absolute top-0 right-0 w-80 h-80 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />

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
                ? 'border-[#00D4FF] bg-cyan-950/20 shadow-[0_0_25px_rgba(0,212,255,0.2)]'
                : 'border-[#1E3A66] hover:border-cyan-400/70 bg-[#0A1428]/60 hover:bg-[#0C1933]/80'
            }`}
          >
            {/* Glowing Upload Icon Box */}
            <div className="w-14 h-14 rounded-xl bg-cyan-500/10 border border-cyan-400/40 text-[#00D4FF] flex items-center justify-center mb-4 shadow-[0_0_20px_rgba(0,212,255,0.25)] group-hover:scale-105 transition-transform">
              <FileUp size={28} />
            </div>

            {/* Drag & drop prompt */}
            <h3 className="text-base sm:text-lg font-bold text-white mb-1">
              Drag & drop your files here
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
              className="px-8 py-2.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#4F46E5] hover:from-[#1D4ED8] hover:to-[#4338CA] text-white font-bold text-xs uppercase tracking-wider shadow-[0_0_20px_rgba(37,99,235,0.35)] transition-all transform hover:scale-[1.02] active:scale-[0.98] mb-4"
            >
              Browse Files
            </button>

            {/* Format description */}
            <span className="text-[11px] text-[#64748B] font-mono">
              Supported: PDF, JPG, PNG (Max 10MB)
            </span>
          </div>

          {/* Selected Files List (When files are added) */}
          {files.length > 0 && (
            <div className="mt-5 pt-4 border-t border-[#16233B]">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-mono font-bold tracking-wider text-[#94A3B8] uppercase">
                  Selected Payload ({files.length} {files.length === 1 ? 'file' : 'files'})
                </span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs text-[#00D4FF] hover:underline flex items-center gap-1 font-semibold"
                >
                  <Plus size={14} /> Add More
                </button>
              </div>

              <div className="max-h-44 overflow-y-auto space-y-2 pr-1">
                {files.map((file, idx) => (
                  <div
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-[#0A1428] border border-[#16233B] hover:border-[#1E3A66] transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {file.type.includes('pdf') ? (
                        <FileText size={16} className="text-rose-400 shrink-0" />
                      ) : (
                        <ImageIcon size={16} className="text-cyan-400 shrink-0" />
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
        <div className="lg:col-span-4 bg-[#071026] rounded-2xl border border-[#16233B] p-6 sm:p-8 flex flex-col justify-center shadow-xl">
          <div className="space-y-6">
            {/* Feature 1: Extract Questions */}
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-400/50 text-[#00D4FF] flex items-center justify-center shadow-[0_0_15px_rgba(0,212,255,0.25)] shrink-0">
                <Check size={20} strokeWidth={3} />
              </div>
              <div>
                <h4 className="text-sm sm:text-base font-bold text-white tracking-wide">
                  Extract Questions
                </h4>
              </div>
            </div>

            {/* Feature 2: Auto Detect Subjects */}
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-400/50 text-[#00D4FF] flex items-center justify-center shadow-[0_0_15px_rgba(0,212,255,0.25)] shrink-0">
                <Check size={20} strokeWidth={3} />
              </div>
              <div>
                <h4 className="text-sm sm:text-base font-bold text-white tracking-wide">
                  Auto Detect Subjects
                </h4>
              </div>
            </div>

            {/* Feature 3: Generate MCQs */}
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-400/50 text-[#00D4FF] flex items-center justify-center shadow-[0_0_15px_rgba(0,212,255,0.25)] shrink-0">
                <Check size={20} strokeWidth={3} />
              </div>
              <div>
                <h4 className="text-sm sm:text-base font-bold text-white tracking-wide">
                  Generate MCQs
                </h4>
              </div>
            </div>

            {/* Feature 4: Smart Explanations */}
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-400/50 text-[#00D4FF] flex items-center justify-center shadow-[0_0_15px_rgba(0,212,255,0.25)] shrink-0">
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

      {/* Live Multi-Batch Scanning Monitor (when isProcessing is true) */}
      {isProcessing && scanProgress && (
        <div className="mb-6 p-5 rounded-2xl bg-[#091530] border border-cyan-500/50 shadow-[0_0_30px_rgba(0,212,255,0.15)] relative overflow-hidden animate-in fade-in duration-300">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-400/60 flex items-center justify-center text-[#00D4FF] shrink-0 mt-0.5">
                <Loader2 size={18} className="animate-spin" />
              </div>
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#00D4FF]">
                    Batch #{scanProgress.batch}
                  </span>
                  <span className="text-[11px] bg-cyan-950/80 text-cyan-300 border border-cyan-500/50 px-2.5 py-0.5 rounded-full font-mono font-bold shadow-xs">
                    ⚡ {scanProgress.questionsCount} Questions Captured
                  </span>
                </div>
                <p className="text-xs text-slate-300 font-mono mt-1 leading-relaxed">
                  {scanProgress.status}
                </p>
              </div>
            </div>

            {scanProgress.questionsCount > 0 && onStopEarly && (
              <button
                type="button"
                onClick={onStopEarly}
                className="px-4 py-2 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider shrink-0 transition-all shadow-[0_0_15px_rgba(244,63,94,0.3)] self-start sm:self-center"
                title="Stop scanning and immediately use all questions extracted so far"
              >
                Finish & Use ({scanProgress.questionsCount} Qs)
              </button>
            )}
          </div>

          {/* Animated visual progress bar */}
          <div className="w-full bg-[#050C1D] h-2 rounded-full overflow-hidden p-0.5 border border-cyan-950">
            <div
              className="bg-gradient-to-r from-cyan-500 via-[#00D4FF] to-blue-500 h-full rounded-full transition-all duration-300 relative shadow-[0_0_10px_rgba(0,212,255,0.5)]"
              style={{
                width:
                  scanProgress.questionsCount > 0
                    ? `${Math.min(100, Math.max(12, (scanProgress.questionsCount / 300) * 100))}%`
                    : '20%',
              }}
            >
              <div className="absolute inset-0 bg-white/30 animate-pulse" />
            </div>
          </div>
        </div>
      )}

      {/* Bottom Control Bar */}
      <div className="bg-[#071026] rounded-2xl border border-[#16233B] px-6 py-4 sm:py-5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl">
        {/* Left: Ground with Web Search Toggle */}
        <label className="flex items-center gap-3.5 cursor-pointer group w-full sm:w-auto select-none">
          {/* Globe icon container */}
          <div className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 flex items-center justify-center shrink-0 group-hover:text-slate-300 transition-colors">
            <Globe size={18} />
          </div>

          {/* Modern Toggle Switch matching reference image */}
          <div className="relative flex items-center justify-center shrink-0">
            <input
              type="checkbox"
              checked={useGoogleSearch}
              onChange={(e) => onToggleSearch(e.target.checked)}
              className="peer sr-only"
            />
            <div className="w-12 h-6 bg-slate-800 border border-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-6 peer-checked:bg-gradient-to-r peer-checked:from-purple-600 peer-checked:to-indigo-600 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all after:shadow-sm"></div>
          </div>

          <div className="flex flex-col">
            <span className="text-xs sm:text-sm font-semibold text-white tracking-wide">
              Ground with Web Search
            </span>
            <span className="text-[11px] text-[#94A3B8] font-mono">
              Enhances logic parameters
            </span>
          </div>
        </label>

        {/* Right: Execute Scan Button */}
        <button
          type="button"
          onClick={onStartExtraction}
          disabled={files.length === 0 || isProcessing}
          className="w-full sm:w-auto h-12 px-8 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#00D4FF] hover:from-[#1D4ED8] hover:to-[#06B6D4] text-white font-bold text-sm tracking-wider uppercase flex items-center justify-center gap-2.5 shadow-[0_0_25px_rgba(0,212,255,0.35)] disabled:opacity-40 disabled:shadow-none disabled:cursor-not-allowed transition-all transform hover:scale-[1.02] active:scale-[0.98]"
        >
          {isProcessing ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              <span>Scanning in Batches...</span>
            </>
          ) : (
            <>
              <Sparkles size={18} className="text-white" />
              <span>Execute Scan</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
