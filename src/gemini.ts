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

export async function fileToBase64(file: File): Promise<string> {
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

export async function processDocument(
  files: File[],
  useGoogleSearch: boolean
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
  - Example: Convert "Find out i) Network ID ii) 1st Host" into a clean list format like "Find out:\n\ni) Network ID\nii) 1st Host".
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
- Under NO circumstances should any Hindi words, sentences, or Devanagari script (e.g., हिन्दी, प्रश्न, उत्तर, आदि) appear in the output.
- BILINGUAL EXAM PAPERS (ENGLISH + HINDI): Many exam papers and test series print questions in both English and Hindi (e.g., English text accompanied or preceded by Hindi translation, separated by slashes '/', dashes '-', brackets '()', or separate bilingual blocks). You MUST EXTRACT ONLY THE ENGLISH PORTION. Strip away, filter out, and completely remove all Hindi text, Hindi question translations, and Hindi option translations.
- HINDI-ONLY QUESTIONS: If any question or options in the uploaded material are written only in Hindi, you MUST translate them accurately into professional English so the final output is 100% in English.
- ALL OPTIONS (A, B, C, D) must contain ONLY the clean English choice text without any Hindi translations.
- Explanations and correct answers must be written entirely in clear, grammatically correct English.
    `;

    parts.push({
      text: "Please extract all questions from the provided documents following the instructions. CRITICAL INSTRUCTION: Every question, option, correct answer, explanation, and subject MUST be provided exclusively in the ENGLISH language. Completely remove and omit all Hindi language and Devanagari script. Structure the response strictly in the JSON format requested.",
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
          if (error.status === 429 || (error.message && error.message.includes('429'))) {
            attempt++;
            if (attempt >= maxRetries) {
              throw error;
            }
            console.warn(`Rate limit hit. Retrying attempt ${attempt}...`);
            
            // Wait longer after each failed attempt (e.g., 2s, 4s, 8s)
            const waitTime = Math.pow(2, attempt) * 1000; 
            await delay(waitTime);
          } else {
            // If it's a different error (like 401 Unauthorized), throw it immediately
            throw error; 
          }
        }
      }
      throw new Error("Max retries reached. Please check your API quota.");
    };

    const response = await generateContentWithRetry({
      model: 'gemini-3.1-pro-preview',
      contents: parts,
      config: {
        systemInstruction,
        tools,
        // Enforce JSON schema
        responseMimeType: 'application/json',
        responseSchema: responseSchema,
        temperature: 0.2, // Low temperature for high precision extraction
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
