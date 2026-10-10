import { GoogleGenAI, Type } from '@google/genai';
import { ExtractedQuestion } from './types';
import { sanitizeQuestionsEnglishOnly } from './lib/languageSanitizer';

// Initialize the Gemini API client
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Using object structure instead of the Type enum if your version is acting up, 
// but sticking to standard JSON Schema format which the SDK accepts.
const responseSchema = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      question_number: { type: Type.STRING, description: "Question number as found in document" },
      question: { type: Type.STRING, description: "The extracted question text in English language only. Absolutely NO Hindi words or Devanagari script." },
      question_type: { 
        type: Type.STRING, 
        description: "Type of the question like MCQ, True/False, Descriptive, etc." 
      },
      options: {
        type: Type.OBJECT,
        description: "Options for the question if it is an MCQ, strictly in English language with any Hindi text removed",
        properties: {
          A: { type: Type.STRING },
          B: { type: Type.STRING },
          C: { type: Type.STRING },
          D: { type: Type.STRING }
        }
      },
      correct_answer: { type: Type.STRING, description: "The correct answer correctly identified or deduced in English only" },
      explanation: { type: Type.STRING, description: "A simple, clean explanation in English of WHY the answer is correct with zero Hindi language." },
      subject: { type: Type.STRING, description: "Subject or topic of the question in English" },
      difficulty: { type: Type.STRING, description: "Estimated difficulty level (e.g., Easy, Medium, Hard)" },
      source_page: { type: Type.STRING, description: "Page number or source identifier" },
      confidence: { type: Type.STRING, description: "'High' or 'Low Confidence Extraction' based on scan quality" },
      needs_diagram: { type: Type.BOOLEAN, description: "True if a diagram is required to solve this question" }
    },
    required: ["question", "question_type", "correct_answer", "explanation", "confidence", "needs_diagram"]
  }
};

// Batch response schema for iterative extraction (up to 25 questions per batch to avoid token truncation)
const batchResponseSchema = {
  type: Type.OBJECT,
  properties: {
    questions: {
      type: Type.ARRAY,
      description: "List of extracted questions in this batch. Maximum 25 questions per batch.",
      items: {
        type: Type.OBJECT,
        properties: {
          question_number: { type: Type.STRING, description: "Question number as found in document" },
          question: { type: Type.STRING, description: "The extracted question text in English language only. Absolutely NO Hindi words or Devanagari script." },
          question_type: { 
            type: Type.STRING, 
            description: "Type of the question like MCQ, True/False, Descriptive, etc." 
          },
          options: {
            type: Type.OBJECT,
            description: "Options for the question if it is an MCQ, strictly in English language with any Hindi text removed",
            properties: {
              A: { type: Type.STRING },
              B: { type: Type.STRING },
              C: { type: Type.STRING },
              D: { type: Type.STRING }
            }
          },
          correct_answer: { type: Type.STRING, description: "The correct answer correctly identified or deduced in English only" },
          explanation: { type: Type.STRING, description: "A simple, clean explanation in English of WHY the answer is correct with zero Hindi language." },
          subject: { type: Type.STRING, description: "Subject or topic of the question in English" },
          difficulty: { type: Type.STRING, description: "Estimated difficulty level (e.g., Easy, Medium, Hard)" },
          source_page: { type: Type.STRING, description: "Page number or source identifier" },
          confidence: { type: Type.STRING, description: "'High' or 'Low Confidence Extraction' based on scan quality" },
          needs_diagram: { type: Type.BOOLEAN, description: "True if a diagram is required to solve this question" }
        },
        required: ["question", "question_type", "correct_answer", "explanation", "confidence", "needs_diagram"]
      }
    },
    has_more: {
      type: Type.BOOLEAN,
      description: "True if there are MORE questions remaining in the provided document that have not been extracted yet. False if this batch reaches the end of the questions in the document."
    },
    last_question_number: {
      type: Type.STRING,
      description: "The identifier or number of the last question extracted in this batch (e.g. '25' or 'Q25')."
    }
  },
  required: ["questions", "has_more"]
};

async function resizeImageIfLarge(file: File): Promise<{ data: string; mimeType: string } | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.URL || !window.Image) {
      return resolve(null);
    }
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const MAX_DIM = 2048; // Crisp resolution for OCR and text extraction
      let width = img.width;
      let height = img.height;
      
      if (width <= MAX_DIM && height <= MAX_DIM && file.size < 2 * 1024 * 1024) {
        return resolve(null);
      }

      if (width > height) {
        if (width > MAX_DIM) {
          height = Math.round((height * MAX_DIM) / width);
          width = MAX_DIM;
        }
      } else {
        if (height > MAX_DIM) {
          width = Math.round((width * MAX_DIM) / height);
          height = MAX_DIM;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(null);

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.88);
      const base64Data = jpegDataUrl.replace(/^data:image\/jpeg;base64,/, '');
      resolve({ data: base64Data, mimeType: 'image/jpeg' });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    img.src = objectUrl;
  });
}

export async function fileToBase64(file: File): Promise<string> {
  if (file.type.startsWith('image/')) {
    try {
      const resized = await resizeImageIfLarge(file);
      if (resized) return resized.data;
    } catch {}
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      let encoded = reader.result?.toString().replace(/^data:(.*,)?/, '');
      if ((encoded!.length % 4) > 0) {
        encoded += '='.repeat(4 - (encoded!.length % 4));
      }
      resolve(encoded!);
    };
    reader.onerror = (error) => reject(error);
  });
}

export async function fileToPart(file: File): Promise<{ inlineData: { data: string; mimeType: string } }> {
  if (file.type.startsWith('image/')) {
    try {
      const resized = await resizeImageIfLarge(file);
      if (resized) {
        return {
          inlineData: {
            data: resized.data,
            mimeType: resized.mimeType,
          },
        };
      }
    } catch {}
  }

  const base64Data = await fileToBase64(file);
  return {
    inlineData: {
      data: base64Data,
      mimeType: file.type || 'application/pdf',
    },
  };
}

export interface ProcessDocumentProgress {
  batchNumber: number;
  questionsCount: number;
  status: string;
  canStopEarly?: boolean;
}

export interface ProcessDocumentOptions {
  onProgress?: (progress: ProcessDocumentProgress) => void;
  signal?: AbortSignal;
}

function parseBatchResult(rawText: string): { questions: ExtractedQuestion[]; hasMore: boolean; lastQuestionNumber?: string } {
  try {
    let clean = rawText.trim();
    if (clean.startsWith('```json')) {
      clean = clean.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    } else if (clean.startsWith('```')) {
      clean = clean.replace(/^```\s*/, '').replace(/\s*```$/, '');
    }
    const parsed = JSON.parse(clean);
    if (Array.isArray(parsed)) {
      return {
        questions: parsed,
        hasMore: parsed.length >= 25,
        lastQuestionNumber: parsed[parsed.length - 1]?.question_number || `${parsed.length}`
      };
    }
    if (parsed && Array.isArray(parsed.questions)) {
      return {
        questions: parsed.questions,
        hasMore: typeof parsed.has_more === 'boolean' ? parsed.has_more : parsed.questions.length >= 25,
        lastQuestionNumber: parsed.last_question_number || parsed.questions[parsed.questions.length - 1]?.question_number || `${parsed.questions.length}`
      };
    }
    return { questions: [], hasMore: false };
  } catch (err) {
    console.error("Failed to parse batch JSON response:", err, rawText);
    return { questions: [], hasMore: false };
  }
}

function deduplicateQuestions(existing: ExtractedQuestion[], incoming: ExtractedQuestion[]): ExtractedQuestion[] {
  const seenTexts = new Set(existing.map(q => q.question.trim().toLowerCase().slice(0, 80)));
  const uniqueNew: ExtractedQuestion[] = [];
  for (const q of incoming) {
    const key = q.question.trim().toLowerCase().slice(0, 80);
    if (!seenTexts.has(key)) {
      seenTexts.add(key);
      uniqueNew.push(q);
    }
  }
  return uniqueNew;
}

export async function processDocument(
  files: File[],
  useGoogleSearch: boolean,
  options?: ProcessDocumentOptions
): Promise<ExtractedQuestion[]> {
  const allExtractedQuestions: ExtractedQuestion[] = [];
  const onProgress = options?.onProgress;
  const signal = options?.signal;

  const systemInstruction = `
You are an advanced AI system designed to extract, understand, and organize questions from images and PDF files (like exam papers, handwritten notes, study material).

Capabilities & Rules:
1. Extract Content:
- Detect and extract all questions accurately using OCR and document understanding.
- Table Extraction (Smart Markdown-Based Extraction) & Side-by-Side Lists:
  - If a question includes a table, routing table, matrix, chart-like structure, or any row-column formatted data, you MUST reconstruct it precisely using clean Markdown table formatting within the question text or explanation.
  - If a question contains "List-I / List-II", "Group-I / Group-II", "Match the Following", or "Column A / Column B", you MUST format these lists as a side-by-side Markdown table to preserve alignment.
  - Preserve row and column alignment, and exact numerical values/formatting.
  - Ensure technical/mathematical tables are readable.
  - If the table structure cannot be reconstructed reliably, do NOT output flattened broken text. Instead, insert the warning: "*[Warning: Complex table structure omitted. Please refer to original PDF for accurate table formatting]*".
- Subpart Detection Support:
  - If a question contains inline subparts such as i), ii), iii), iv), (i), (ii), 1., 2., a), b), etc., you MUST automatically detect and format them as separate list items.
  - Insert proper line breaks before each subpart to preserve numbering structure and improve readability.
  - Example: Convert "Find out i) Network ID ii) 1st Host" into a clean list format like "Find out:\\n\\ni) Network ID\\nii) 1st Host".
- Preserve: question numbering, options (A, B, C, D), mathematical equations, tables, special symbols, and relevant formatting.
- Ignore unnecessary watermarks, page numbers, stamps, or background noise.

2. Identify Question Type:
- Categorize as: MCQ, True/False, Fill in the blanks, Descriptive, Numerical, or Assertion-Reason.
- Detect the subject/topic.

3. Answer Generation & Evaluation:
- If the correct answer exists in the document, extract it accurately.
- If NOT present, analyze the question and generate the most accurate answer using your reasoning knowledge.

4. Explanation Feature:
- For EVERY answer, provide a clean, beginner-friendly explanation of WHY the answer is correct.
- If MCQ, briefly explain why other options are incorrect. Keep it concise.

5. Accuracy & Fallbacks:
- NEVER hallucinate text from unclear scans.
- If confidence in reading/solving is low, set the "confidence" field to "Low Confidence Extraction".
- Note if the question necessitates a diagram to be solved via "needs_diagram".

6. STRICT LANGUAGE REQUIREMENT — ENGLISH ONLY (REMOVE HINDI):
- ALL output MUST be strictly in the ENGLISH language.
- Under NO circumstances should any Hindi words, sentences, or Devanagari script appear in the output.
- BILINGUAL EXAM PAPERS (ENGLISH + HINDI): Extract ONLY the English portion. Strip away all Hindi text, Hindi question translations, and Hindi option translations.
- HINDI-ONLY QUESTIONS: Translate them accurately into professional English so the final output is 100% in English.
- ALL OPTIONS (A, B, C, D) must contain ONLY the clean English choice text without any Hindi translations.
- Explanations and correct answers must be written entirely in clear, grammatically correct English.
`;

  const tools = useGoogleSearch ? [{ googleSearch: {} }] : [];
  const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  const generateContentWithRetry = async (callOptions: any, maxRetries = 3) => {
    let attempt = 0;
    while (attempt < maxRetries) {
      if (signal?.aborted) {
        throw new DOMException('Scan aborted by user', 'AbortError');
      }
      try {
        const result = await ai.models.generateContent(callOptions);
        return result;
      } catch (error: any) {
        if (signal?.aborted) {
          throw new DOMException('Scan aborted by user', 'AbortError');
        }
        const isQuotaError = error.status === 429 || 
          (error.message && (error.message.includes('429') || error.message.includes('quota') || error.message.includes('RESOURCE_EXHAUSTED')));

        if (isQuotaError) {
          attempt++;
          if (attempt >= maxRetries) {
            let friendlyMsg = "Gemini API rate limit or quota exceeded. Please wait a moment before trying again.";
            try {
              if (typeof error.message === 'string') {
                const match = error.message.match(/\{[\s\S]*"message"\s*:\s*"([^"]+)"[\s\S]*\}/);
                if (match && match[1]) {
                  friendlyMsg = match[1];
                } else if (error.message.length < 300) {
                  friendlyMsg = error.message;
                }
              }
            } catch {}
            throw new Error(friendlyMsg);
          }
          // On retry, try 'gemini-flash-latest' if original was throttled
          if (attempt === 1 && callOptions.model === 'gemini-3.8-flash') {
            callOptions.model = 'gemini-flash-latest';
          }
          const waitTime = Math.pow(2, attempt) * 1500;
          await delay(waitTime);
        } else {
          throw error;
        }
      }
    }
    throw new Error("API request timed out or exceeded retry attempts. Please try again.");
  };

  try {
    // If multiple image files are provided, group them to avoid payload size limits
    const fileGroups: File[][] = [];
    if (files.length > 4) {
      const groupSize = 4;
      for (let i = 0; i < files.length; i += groupSize) {
        fileGroups.push(files.slice(i, i + groupSize));
      }
    } else {
      fileGroups.push(files);
    }

    let globalBatchCount = 0;

    for (let groupIdx = 0; groupIdx < fileGroups.length; groupIdx++) {
      if (signal?.aborted) break;

      const currentFiles = fileGroups[groupIdx];
      onProgress?.({
        batchNumber: globalBatchCount + 1,
        questionsCount: allExtractedQuestions.length,
        status: fileGroups.length > 1
          ? `Encoding page group ${groupIdx + 1} of ${fileGroups.length} (${currentFiles.length} files)...`
          : `Preparing documents for high-capacity multi-batch scan...`,
        canStopEarly: allExtractedQuestions.length > 0,
      });

      const fileParts = await Promise.all(currentFiles.map(f => fileToPart(f)));

      const conversationContents: any[] = [];
      let groupHasMore = true;
      let groupTurn = 1;
      let lastExtractedSnippet = '';
      const MAX_TURNS_PER_GROUP = 24; // Supports 300+ to 600 questions per group

      while (groupHasMore && groupTurn <= MAX_TURNS_PER_GROUP) {
        if (signal?.aborted) break;

        // Pacing delay between iterative turns to stay comfortably within API rate limits (15 RPM)
        if (groupTurn > 1) {
          await delay(1200);
        }

        globalBatchCount++;
        onProgress?.({
          batchNumber: globalBatchCount,
          questionsCount: allExtractedQuestions.length,
          status: groupTurn === 1
            ? `Scanning Batch ${globalBatchCount}: Extracting first set of questions (with options & explanations)...`
            : `Scanning Batch ${globalBatchCount}: Extracting next set of questions (collected ${allExtractedQuestions.length} so far)...`,
          canStopEarly: allExtractedQuestions.length > 0,
        });

        if (groupTurn === 1) {
          const firstPrompt = `Please scan the provided document(s) and extract the FIRST batch of up to 25 questions (e.g. Questions 1 to 25).
Rules for this batch:
1. Extract complete question text, options A-D, correct answer, and detailed explanation strictly in English.
2. If there are still MORE questions remaining in the document that will need subsequent batches, set "has_more": true and "last_question_number" to the number of the last question in this batch.
3. If this batch covers all questions to the very end of the document, set "has_more": false.
Format strictly according to the JSON schema.`;

          conversationContents.push({
            role: 'user',
            parts: [...fileParts, { text: firstPrompt }],
          });
        } else {
          const followUpPrompt = `Continue extracting the NEXT batch of up to 25 questions from the document starting immediately AFTER question "${lastExtractedSnippet || allExtractedQuestions.length}".
Rules for this batch:
1. Do NOT duplicate any questions already extracted in previous batches.
2. Provide complete question text, options A-D, correct answer, and detailed explanations strictly in English.
3. If there are still MORE questions remaining after this batch, set "has_more": true and update "last_question_number".
4. If you have reached the end of all questions in the document, set "has_more": false.
Format strictly according to the JSON schema.`;

          conversationContents.push({
            role: 'user',
            parts: [{ text: followUpPrompt }],
          });
        }

        const response = await generateContentWithRetry({
          model: 'gemini-3.8-flash',
          contents: conversationContents,
          config: {
            systemInstruction,
            tools,
            responseMimeType: 'application/json',
            responseSchema: batchResponseSchema,
            temperature: 0.2,
          },
        });

        const rawText = response.text || "{}";
        const parsedResult = parseBatchResult(rawText);

        if (parsedResult.questions.length > 0) {
          const sanitizedBatch = sanitizeQuestionsEnglishOnly(parsedResult.questions);
          const newUniqueQuestions = deduplicateQuestions(allExtractedQuestions, sanitizedBatch);
          allExtractedQuestions.push(...newUniqueQuestions);
          lastExtractedSnippet = parsedResult.lastQuestionNumber || `${allExtractedQuestions.length}`;

          // Keep conversation history for subsequent batches
          conversationContents.push({
            role: 'model',
            parts: [{ text: rawText }],
          });

          onProgress?.({
            batchNumber: globalBatchCount,
            questionsCount: allExtractedQuestions.length,
            status: `Batch ${globalBatchCount} complete: ${allExtractedQuestions.length} total questions captured.`,
            canStopEarly: true,
          });
        }

        // If model signaled no more questions or returned 0 questions, stop this group's loop
        if (!parsedResult.hasMore || parsedResult.questions.length === 0) {
          groupHasMore = false;
        }

        groupTurn++;
      }
    }

    if (signal?.aborted && allExtractedQuestions.length > 0) {
      return allExtractedQuestions;
    }

    return allExtractedQuestions;
  } catch (error: any) {
    if (signal?.aborted && allExtractedQuestions.length > 0) {
      return allExtractedQuestions;
    }
    console.error("Error processing document via Gemini:", error);
    throw error;
  }
}
