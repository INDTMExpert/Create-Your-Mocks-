export type QuestionType =
  | 'MCQ'
  | 'True/False'
  | 'Fill in the blanks'
  | 'Descriptive'
  | 'Numerical'
  | 'Assertion-Reason';

export interface ExtractedQuestion {
  question_number: string;
  question: string;
  question_type: QuestionType;
  options?: {
    A?: string;
    B?: string;
    C?: string;
    D?: string;
  } | null;
  correct_answer: string;
  explanation: string;
  subject: string;
  difficulty: string;
  source_page: string;
  confidence: 'High' | 'Low Confidence Extraction';
  needs_diagram: boolean;
}
