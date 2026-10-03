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

export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);

  if (h > 0) {
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}
