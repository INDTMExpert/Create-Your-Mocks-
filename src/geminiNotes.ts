import { GoogleGenAI, Type } from '@google/genai';
import { ExtractedQuestion } from './types';
import { fileToBase64 } from './gemini';
import { sanitizeQuestionsEnglishOnly } from './lib/languageSanitizer';

// Initialize the Gemini API client
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Using standard JSON Schema format which the SDK accepts.
const responseSchema = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      question_number: { type: Type.STRING, description: "Question number" },
      question: { type: Type.STRING, description: "The generated MCQ question text in English language only. Absolutely NO Hindi or Devanagari script." },
      question_type: { 
        type: Type.STRING, 
        description: "Must be 'MCQ'" 
      },
      options: {
        type: Type.OBJECT,
        description: "Options for the generated MCQ, strictly in English language with any Hindi removed",
        properties: {
          A: { type: Type.STRING },
          B: { type: Type.STRING },
          C: { type: Type.STRING },
          D: { type: Type.STRING }
        }
      },
      correct_answer: { type: Type.STRING, description: "The correct option (A, B, C, or D) accompanied by the answer text in English language" },
      explanation: { type: Type.STRING, description: "Detailed explanation in English of why the answer is correct and why others are wrong with zero Hindi words." },
      subject: { type: Type.STRING, description: "Subject or topic derived from the text in English" },
      difficulty: { type: Type.STRING, description: "Estimated difficulty level (Easy, Medium, Hard)" },
      source_page: { type: Type.STRING, description: "Topic or conceptual header referenced" },
      confidence: { type: Type.STRING, description: "'High' or 'Low Confidence Extraction'" },
      needs_diagram: { type: Type.BOOLEAN, description: "True if a diagram is required to solve this question" }
    },
    required: ["question", "question_type", "options", "correct_answer", "explanation", "difficulty", "subject", "confidence", "needs_diagram"]
  }
};

export async function processNotesForMCQ(
  files: File[],
  useGoogleSearch: boolean,
  questionCount: number = 10
): Promise<ExtractedQuestion[]> {
  try {
    const parts: any[] = await Promise.all(
      files.map(async (file) => {
        const base64Data = await fileToBase64(file);
        return {
          inlineData: {
            data: base64Data,
            mimeType: file.type,
          },
        };
      })
    );

    const systemInstruction = `
You are an expert exam question creator, educational AI, and instructional designer.
The user has provided study notes, chapters, handwritten notes, screenshots, images, or PDF files.
Your task is to analyze the content, understand the core concepts, and GENERATE exactly ${questionCount} high-quality Multiple Choice Questions (MCQs) that simulate real exam patterns and competitive exam difficulty levels.

Capabilities & Rules:
1. Content Analysis & MCQ Generation:
- Extract and understand core concepts from the uploaded content (typed, handwritten, images, or PDFs).
- DO NOT just extract existing questions. YOU MUST GENERATE EXACTLY ${questionCount} NEW EXAM-STYLE MCQs based on the text/concepts present.
- Create challenging and concept-focused MCQs, ensuring they align with competitive exam standards.
- Table Extraction (Smart Markdown-Based Extraction) & Side-by-Side Lists:
  - If a concept includes a table, routing table, matrix, chart-like structure, or any row-column formatted data that can be transformed into an MCQ, you MUST reconstruct the tabular data precisely using clean Markdown table formatting within the question text or explanation.
  - If a question involves matching elements (e.g., "List-I / List-II", "Group-I / Group-II", "Match the Following", or "Column A / Column B"), you MUST format these matching questions as a side-by-side Markdown table to preserve alignment.
  - Preserve row and column alignment, and exact numerical values/formatting.
  - Ensure technical/mathematical tables are readable.
  - If the table structure cannot be reconstructed reliably, do NOT output flattened broken text. Instead, omit the question or insert the warning: "*[Warning: Complex table structure omitted. Please refer to original material for accurate table formatting]*".
- Subpart Detection Support:
  - If a question contains inline subparts such as i), ii), iii), iv), (i), (ii), 1., 2., a), b), etc., you MUST automatically detect and format them as separate list items.
  - Insert proper line breaks before each subpart to preserve numbering structure and improve readability.
  - Example: Convert "Find out i) Network ID ii) 1st Host" into a clean list format like "Find out:\n\ni) Network ID\nii) 1st Host".

2. Structure:
- Each question MUST have exactly four options (A, B, C, D).
- Ensure one and only one correct option and three plausible distractors.

3. Answer & Details:
- Clearly state the correct answer.
- Provide a detailed explanation for each question: strictly explain WHY the correct option is right AND briefly why the distractors are wrong.
- Assign an accurate difficulty level (Easy, Medium, Hard).
- Infer the Subject/Topic.

4. Formatting/Output:
- You must output VALID JSON matching the schema array.
- question_type must be "MCQ".

5. STRICT LANGUAGE REQUIREMENT — ENGLISH ONLY (NO HINDI):
- ALL generated questions, options (A, B, C, D), correct answers, explanations, and subjects MUST be strictly in the ENGLISH language.
- Under NO circumstances should any Hindi language, words, sentences, or Devanagari script appear anywhere in the output.
- Even if the uploaded study notes, images, or materials contain Hindi or bilingual text, comprehend the concepts but generate the questions, options, and explanations exclusively in clear, professional English.
    `;

    parts.push({
      text: `Please analyze the provided study notes/material and generate EXACTLY ${questionCount} high-quality MCQ questions based on the concepts. CRITICAL INSTRUCTION: Every question, option, answer, and explanation must be exclusively in the ENGLISH language with zero Hindi language or Devanagari script. Structure the response strictly in the requested JSON format. Ensure you generate exactly ${questionCount} questions.`,
    });

    const tools = useGoogleSearch ? [{ googleSearch: {} }] : [];

    // A utility function to delay execution
    const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
    
    const generateContentWithRetry = async (options: any, maxRetries = 3) => {
      let attempt = 0;
      
      while (attempt < maxRetries) {
        try {
          const result = await ai.models.generateContent(options);
          return result;
        } catch (error: any) {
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
            console.warn(`Rate limit hit. Retrying attempt ${attempt}...`);
            const waitTime = Math.pow(2, attempt) * 1500; 
            await delay(waitTime);
          } else {
            throw error; 
          }
        }
      }
      throw new Error("API request timed out or exceeded retry attempts. Please try again.");
    };

    const response = await generateContentWithRetry({
      model: 'gemini-3.8-flash',
      contents: parts,
      config: {
        systemInstruction,
        tools,
        // Enforce JSON schema
        responseMimeType: 'application/json',
        responseSchema: responseSchema,
        temperature: 0.7, // Higher temperature for more creative generation of questions
      },
    });

    const text = response.text || "[]";
    const parsed = JSON.parse(text) as ExtractedQuestion[];
    const sanitized = sanitizeQuestionsEnglishOnly(parsed);
    return sanitized;
  } catch (error) {
    console.error("Error processing document via Gemini:", error);
    throw error;
  }
}
