/**
 * Utility functions for Mock Exam evaluation, status calculation, and formatting.
 */

export const isOptionCorrect = (key: string, value: string, correctAnswer: string | undefined | null): boolean => {
  if (!correctAnswer) return false;
  const normalize = (text: string) => String(text).trim().toLowerCase().replace(/\s+/g, ' ');

  const ca = normalize(correctAnswer);
  const k = normalize(key);
  const val = normalize(value);

  // Direct exact matches
  if (ca === k || ca === val) return true;

  // Escape special regex chars for safe RegExp matching
  const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const safeK = escapeRegex(k);

  // Key pattern matching (e.g. "A", "(A)", "A)", "A.", "A:", "Option A", "Option (A)")
  try {
    const keyPattern = new RegExp(`^(option\\s*)?(\\(${safeK}\\)|${safeK}(?=[\\s).:,-]|$))`, 'i');
    if (keyPattern.test(ca)) {
      return true;
    }
  } catch {}

  // Strip prefixes like "(A) ", "A. ", "Option A: ", "(i) ", "1. "
  const cleanText = (text: string) =>
    text.replace(
      /^(\([a-z0-9ivx]+\)|[a-z0-9ivx]+[.):,-]|option\s+(\([a-z0-9ivx]+\)|[a-z0-9ivx]+))\s*/i,
      ''
    ).trim();

  const cleanCa = normalize(cleanText(correctAnswer));
  const cleanVal = normalize(cleanText(value));

  // Compare cleaned values
  if (cleanCa === val || cleanCa === cleanVal) {
    return true;
  }

  // Cross-format option index matching (A/B/C/D <-> 1/2/3/4 <-> i/ii/iii/iv)
  const extractKeyChar = (str: string): string => {
    const match = str.match(/(?:option\s*)?\(?([a-z0-9ivx]+)\)?/i);
    return match ? match[1].toLowerCase() : str.toLowerCase();
  };

  const getOptionIndex = (token: string): number => {
    const cleaned = extractKeyChar(token);
    const letterIdx = ['a', 'b', 'c', 'd', 'e', 'f'].indexOf(cleaned);
    if (letterIdx !== -1) return letterIdx;
    const numIdx = ['1', '2', '3', '4', '5', '6'].indexOf(cleaned);
    if (numIdx !== -1) return numIdx;
    const romanIdx = ['i', 'ii', 'iii', 'iv', 'v', 'vi'].indexOf(cleaned);
    if (romanIdx !== -1) return romanIdx;
    return -1;
  };

  const keyIdx = getOptionIndex(k);
  const caIdx = getOptionIndex(ca);
  if (keyIdx !== -1 && caIdx !== -1 && keyIdx === caIdx) {
    return true;
  }

  // Substring match for substantial option texts
  if (cleanVal.length > 8 && (cleanCa.includes(cleanVal) || cleanVal.includes(cleanCa))) {
    return true;
  }

  return false;
};

export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);

  if (h > 0) {
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

/**
 * Safely parses questions JSON from AI models, stripping code fences
 * and automatically repairing truncated JSON arrays if token limit is hit.
 */
export function safeParseQuestionsJson<T = any>(rawText: string): T[] {
  if (!rawText || !rawText.trim()) return [];

  let cleaned = rawText.trim();

  // Strip markdown code fences if present
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }

  // 1. Try standard JSON.parse first
  try {
    const parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed)) return parsed;
    if (parsed && Array.isArray((parsed as any).questions)) return (parsed as any).questions;
  } catch (err) {
    // Continue to repair strategy
  }

  // 2. Truncated JSON recovery for arrays of objects
  try {
    // Find where the array starts
    const arrayStartIndex = cleaned.indexOf('[');
    if (arrayStartIndex !== -1) {
      let candidate = cleaned.slice(arrayStartIndex);
      // Find the last complete object closing brace '}'
      const lastBraceIndex = candidate.lastIndexOf('}');
      if (lastBraceIndex !== -1) {
        // Cut off partial content after the last complete object and close the array
        const repaired = candidate.slice(0, lastBraceIndex + 1) + ']';
        const parsedRepaired = JSON.parse(repaired);
        if (Array.isArray(parsedRepaired) && parsedRepaired.length > 0) {
          console.warn(`Recovered ${parsedRepaired.length} questions from truncated AI response.`);
          return parsedRepaired;
        }
      }
    }
  } catch (repairErr) {
    console.error('Failed to repair truncated questions JSON:', repairErr);
  }

  throw new Error('Could not parse question structure from document. Please ensure the document is clear and readable.');
}
