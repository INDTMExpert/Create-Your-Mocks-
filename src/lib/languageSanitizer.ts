import { ExtractedQuestion } from '../types';

/**
 * Removes Hindi (Devanagari script) and bilingual Hindi duplicates from text,
 * ensuring all output is in clean, natural English only.
 */
export function removeHindiText(text: string): string {
  if (!text || typeof text !== 'string') return text;

  // Regex detecting Devanagari characters (Hindi script and punctuation)
  const devanagariRegex = /[\u0900-\u097F\uA8E0-\uA8FF\u1CD0-\u1CFF]/;
  if (!devanagariRegex.test(text)) {
    return text.trim();
  }

  // Handle multi-line strings
  const rawLines = text.split('\n');
  const cleanedLines: string[] = [];

  for (let line of rawLines) {
    let current = line;

    // 1. Remove parenthesized Hindi translations, e.g. "Primary Key (प्राथमिक कुंजी)" or "(प्राथमिक कुंजी) Primary Key"
    current = current.replace(/\([\u0900-\u097F\s,.\-—–/:]+\)/g, '').trim();

    // 2. If line has reverse parentheses with English inside, e.g. "प्राथमिक कुंजी (Primary Key)"
    const devanagariWithEnglishInParen = /^[\u0900-\u097F\s,.\-—–/:]+\(([a-zA-Z0-9\s,.\-—–/:_+*#?%&]+)\)/;
    const matchParen = current.match(devanagariWithEnglishInParen);
    if (matchParen && matchParen[1]) {
      current = matchParen[1].trim();
    }

    // 3. Handle bilingual slash / pipe separator (e.g. "English text / हिन्दी टेक्स्ट" or "हिन्दी / English")
    if (current.includes('/') || current.includes('|')) {
      const sep = current.includes('/') ? '/' : '|';
      const segments = current.split(sep).map(s => s.trim()).filter(Boolean);
      
      // Look for a segment that contains Latin characters and no Devanagari
      const pureLatinSegments = segments.filter(
        seg => /[a-zA-Z]/.test(seg) && !devanagariRegex.test(seg)
      );

      if (pureLatinSegments.length > 0) {
        current = pureLatinSegments.join(` ${sep} `).trim();
      } else {
        // If all segments have some Latin, strip Devanagari characters from each segment
        const strippedSegments = segments
          .map(seg => seg.replace(/[\u0900-\u097F\uA8E0-\uA8FF\u1CD0-\u1CFF\u0964\u0965]/g, '').trim())
          .filter(seg => /[a-zA-Z0-9]/.test(seg));

        if (strippedSegments.length > 0) {
          current = strippedSegments.join(` ${sep} `).trim();
        }
      }
    }

    // 4. If current line still has Devanagari characters but also has English/Latin
    if (devanagariRegex.test(current)) {
      if (/[a-zA-Z0-9]/.test(current)) {
        // Strip away Devanagari characters and Hindi punctuation (Purna Viram | danda)
        current = current.replace(/[\u0900-\u097F\uA8E0-\uA8FF\u1CD0-\u1CFF\u0964\u0965]/g, '');
        // Clean up dangling slashes, dashes, or spaces
        current = current.replace(/\s*[/\\|\-—–]\s*$/g, '').replace(/^\s*[/\\|\-—–]\s*/g, '');
        current = current.replace(/\s{2,}/g, ' ').trim();
      } else {
        // Pure Hindi line with no English/Latin content:
        // If there are other lines in the question, we drop this pure Hindi line.
        current = '';
      }
    }

    if (current.length > 0) {
      cleanedLines.push(current);
    }
  }

  const result = cleanedLines.join('\n').trim();

  // If after cleaning everything became empty (e.g. was 100% Devanagari and no English existed),
  // fallback to the original text so data is not completely lost before AI translates it.
  return result.length > 0 ? result : text.trim();
}

/**
 * Sanitizes a single question object to ensure all fields are in English only.
 */
export function sanitizeQuestionEnglishOnly(q: ExtractedQuestion): ExtractedQuestion {
  if (!q) return q;

  const sanitized: ExtractedQuestion = {
    ...q,
    question: removeHindiText(q.question),
    correct_answer: removeHindiText(q.correct_answer),
    explanation: removeHindiText(q.explanation),
    subject: q.subject ? removeHindiText(q.subject) : q.subject,
    difficulty: q.difficulty ? removeHindiText(q.difficulty) : q.difficulty,
  };

  if (q.options && typeof q.options === 'object') {
    const cleanedOptions: Record<string, string> = {};
    for (const [key, val] of Object.entries(q.options)) {
      if (typeof val === 'string') {
        cleanedOptions[key] = removeHindiText(val);
      } else {
        cleanedOptions[key] = val;
      }
    }
    sanitized.options = cleanedOptions;
  }

  return sanitized;
}

/**
 * Sanitizes an array of questions to ensure English language only.
 */
export function sanitizeQuestionsEnglishOnly(questions: ExtractedQuestion[]): ExtractedQuestion[] {
  if (!Array.isArray(questions)) return [];
  return questions.map(sanitizeQuestionEnglishOnly);
}
