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
  topic?: string;
}

export interface TestAttemptRecord {
  id?: string;
  testId: string;
  userId: string;
  title: string;
  category: string;
  startTime: number;
  endTime: number;
  totalTimeSeconds: number;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  scorePercentage: number;
  subjectScores: Record<string, { correct: number; total: number; timeSpent?: number }>;
  topicScores: Record<string, { correct: number; total: number }>;
  createdAt: any;
}

export interface UserProfile {
  userId: string;
  name: string;
  targetExam?: string;
  totalMockTests: number;
  totalQuestionsSolved: number;
  correctQuestionsTotal: number;
  currentStreak: number;
  lastActiveDate: string; // ISO string date YYYY-MM-DD
  achievements: string[];
}
