import fs from 'fs';

let content = fs.readFileSync('src/App.tsx', 'utf-8');

const replacements = [
  // Typography and readability - text colors
  ["text-white", "text-slate-900 dark:text-white"],
  ["text-slate-300", "text-slate-700 dark:text-slate-300"],
  ["text-slate-400", "text-slate-600 dark:text-slate-400"],
  ["text-slate-500", "text-slate-500 dark:text-slate-400"],
  
  // Backgrounds
  ["bg-[#020408]", "bg-slate-50 dark:bg-[#020408]"],
  ["bg-slate-900/50", "bg-white dark:bg-slate-900/50"],
  ["bg-[#0A0B0E]", "bg-white dark:bg-[#0A0B0E]"],
  ["bg-slate-900", "bg-slate-50 dark:bg-slate-900"],
  ["bg-slate-800", "bg-slate-100 dark:bg-slate-800"],
  ["bg-transparent", "bg-transparent"], // keep as is
  ["bg-slate-800/50", "bg-slate-50 dark:bg-slate-800/50"],
  ["bg-slate-800/80", "bg-slate-100 dark:bg-slate-800/80"],
  
  // Hover Backgrounds
  ["hover:bg-slate-800", "hover:bg-slate-100 dark:hover:bg-slate-800"],
  ["hover:bg-slate-700", "hover:bg-slate-200 dark:hover:bg-slate-700"],
  ["hover:bg-slate-800/20", "hover:bg-slate-50 dark:hover:bg-slate-800/20"],
  ["hover:bg-slate-800/80", "hover:bg-slate-100 dark:hover:bg-slate-800/80"],

  // Borders
  ["border-slate-800", "border-slate-200 dark:border-slate-800"],
  ["border-slate-700", "border-slate-300 dark:border-slate-700"],
  
  // Fixes for over-replaced strings that became duplicate e.g., "text-slate-900 dark:text-slate-900 dark:text-white"
  // (We'll be careful or run replacements sequentially taking care of word boundaries)
];

// Perform regex replacements
replacements.forEach(([search, replace]) => {
  // Use regex with negative lookbehind/lookahead to prevent duplicate replacement
  const regex = new RegExp(`(?<!dark:)${search.replace(/\[/g, '\\[').replace(/\]/g, '\\]').replace(/\//g, '\\/')}(?!\\/)`, 'g');
  // Wait, the order matters. If we replace bg-slate-800, we might mess up bg-slate-800/50 if not careful.
});

// A slightly safer manual function for App.tsx replacement
