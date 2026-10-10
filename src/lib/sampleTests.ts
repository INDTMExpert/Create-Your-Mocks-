import { ExtractedQuestion } from '../types';

export interface SampleTestConfig {
  id: string;
  title: string;
  category: string;
  examPattern: string;
  durationMinutes: number;
  questionCount: number;
  markingScheme: {
    correct: number;
    incorrect: number;
  };
  questions: ExtractedQuestion[];
}

export const SAMPLE_TESTS: SampleTestConfig[] = [
  {
    id: 'sample-ssc-cgl',
    title: 'SSC CGL Tier-I General Intelligence & Awareness Sprint',
    category: 'SSC CGL',
    examPattern: 'SSC CGL (+2 / -0.50)',
    durationMinutes: 15,
    questionCount: 6,
    markingScheme: { correct: 2, incorrect: -0.5 },
    questions: [
      {
        question_number: '1',
        question: 'Which of the following Articles of the Indian Constitution deals with the Right to Equality before Law?',
        question_type: 'MCQ',
        options: {
          A: 'Article 14',
          B: 'Article 19',
          C: 'Article 21',
          D: 'Article 32'
        },
        correct_answer: 'A',
        explanation: 'Article 14 of the Constitution guarantees equality before the law and equal protection of the laws within the territory of India to all individuals, citizens, and non-citizens alike.',
        subject: 'General Awareness',
        topic: 'Indian Polity',
        difficulty: 'Easy',
        source_page: 'Page 1',
        confidence: 'High',
        needs_diagram: false
      },
      {
        question_number: '2',
        question: 'In a certain code language, if "ORANGE" is coded as "PSBOHF", how will "MANGO" be coded in the same language?',
        question_type: 'MCQ',
        options: {
          A: 'NBOHP',
          B: 'NCPHP',
          C: 'NCOIP',
          D: 'MBOIP'
        },
        correct_answer: 'A',
        explanation: 'Each letter is shifted by +1 in alphabetical order: M(+1) -> N, A(+1) -> B, N(+1) -> O, G(+1) -> H, O(+1) -> P. Hence, MANGO becomes NBOHP.',
        subject: 'General Intelligence',
        topic: 'Coding-Decoding',
        difficulty: 'Easy',
        source_page: 'Page 1',
        confidence: 'High',
        needs_diagram: false
      },
      {
        question_number: '3',
        question: 'Which river is known as the "Sorrow of Bihar" due to its frequent shifting and devastating floods?',
        question_type: 'MCQ',
        options: {
          A: 'Gandak',
          B: 'Kosi',
          C: 'Son',
          D: 'Ghaghara'
        },
        correct_answer: 'B',
        explanation: 'The Kosi River is known as the "Sorrow of Bihar" because it carries heavy silt from the Himalayas and frequently shifts its course, causing severe floods.',
        subject: 'General Awareness',
        topic: 'Geography',
        difficulty: 'Medium',
        source_page: 'Page 2',
        confidence: 'High',
        needs_diagram: false
      },
      {
        question_number: '4',
        question: 'If 15 men can complete a project in 20 days, how many days will 25 men take to complete the same work at the same rate of efficiency?',
        question_type: 'MCQ',
        options: {
          A: '10 days',
          B: '12 days',
          C: '14 days',
          D: '16 days'
        },
        correct_answer: 'B',
        explanation: 'Using the work formula M1 * D1 = M2 * D2: 15 * 20 = 25 * D2 => 300 = 25 * D2 => D2 = 12 days.',
        subject: 'Quantitative Aptitude',
        topic: 'Time & Work',
        difficulty: 'Easy',
        source_page: 'Page 2',
        confidence: 'High',
        needs_diagram: false
      },
      {
        question_number: '5',
        question: 'The Rowlatt Act was passed by the Imperial Legislative Council in which year?',
        question_type: 'MCQ',
        options: {
          A: '1917',
          B: '1919',
          C: '1921',
          D: '1923'
        },
        correct_answer: 'B',
        explanation: 'The Anarchical and Revolutionary Crimes Act of 1919, popularly known as the Rowlatt Act, was passed in March 1919, indefinitely extending emergency measures of preventive detention.',
        subject: 'General Awareness',
        topic: 'Modern History',
        difficulty: 'Medium',
        source_page: 'Page 3',
        confidence: 'High',
        needs_diagram: false
      },
      {
        question_number: '6',
        question: 'Find the odd one out: 64, 125, 216, 343, 512, 729, 1000, 1331, 1728, 2048.',
        question_type: 'MCQ',
        options: {
          A: '216',
          B: '343',
          C: '1728',
          D: '2048'
        },
        correct_answer: 'D',
        explanation: 'All other numbers are perfect cubes: 4^3=64, 5^3=125, 6^3=216, 7^3=343, 8^3=512, 9^3=729, 10^3=1000, 11^3=1331, 12^3=1728. However, 2048 is not a cube (12^3=1728, 13^3=2197).',
        subject: 'General Intelligence',
        topic: 'Number Series',
        difficulty: 'Medium',
        source_page: 'Page 3',
        confidence: 'High',
        needs_diagram: false
      }
    ]
  },
  {
    id: 'sample-jee-stem',
    title: 'JEE / NEET Physics & Chemistry Core Principles Sprint',
    category: 'STEM / Engineering',
    examPattern: 'JEE Main (+4 / -1.0)',
    durationMinutes: 20,
    questionCount: 5,
    markingScheme: { correct: 4, incorrect: -1 },
    questions: [
      {
        question_number: '1',
        question: 'An object is dropped from a height h above the ground. If air resistance is negligible, what is its velocity just before hitting the ground?',
        question_type: 'MCQ',
        options: {
          A: 'v = gh',
          B: 'v = √(2gh)',
          C: 'v = 2gh',
          D: 'v = √(gh / 2)'
        },
        correct_answer: 'B',
        explanation: 'By conservation of mechanical energy: mgh = (1/2)mv^2 => v^2 = 2gh => v = √(2gh).',
        subject: 'Physics',
        topic: 'Kinematics & Energy',
        difficulty: 'Easy',
        source_page: 'Page 1',
        confidence: 'High',
        needs_diagram: false
      },
      {
        question_number: '2',
        question: 'Which of the following compounds exhibits optical isomerism due to the presence of a chiral carbon center?',
        question_type: 'MCQ',
        options: {
          A: '1-Chlorobutane',
          B: '2-Chlorobutane',
          C: '2-Chloropropane',
          D: 'Methanol'
        },
        correct_answer: 'B',
        explanation: 'In 2-chlorobutane, carbon-2 is bonded to four different groups: -H, -CH3, -Cl, and -CH2CH3, making it an asymmetric (chiral) carbon capable of enantiomerism.',
        subject: 'Chemistry',
        topic: 'Stereochemistry',
        difficulty: 'Medium',
        source_page: 'Page 1',
        confidence: 'High',
        needs_diagram: false
      },
      {
        question_number: '3',
        question: 'According to Faraday\'s law of electromagnetic induction, the magnitude of induced electromotive force (EMF) is proportional to:',
        question_type: 'MCQ',
        options: {
          A: 'The magnetic flux linked with the circuit',
          B: 'The rate of change of magnetic flux linked with the circuit',
          C: 'The total area of the loop',
          D: 'The resistance of the coil wire'
        },
        correct_answer: 'B',
        explanation: 'Faraday\'s law states that the induced EMF is directly proportional to the time rate of change of magnetic flux through the loop: ε = -dΦ/dt.',
        subject: 'Physics',
        topic: 'Electromagnetism',
        difficulty: 'Easy',
        source_page: 'Page 2',
        confidence: 'High',
        needs_diagram: false
      },
      {
        question_number: '4',
        question: 'What is the pH of a 0.001 M solution of Hydrochloric Acid (HCl) assuming complete dissociation at 25°C?',
        question_type: 'MCQ',
        options: {
          A: '1',
          B: '2',
          C: '3',
          D: '4'
        },
        correct_answer: 'C',
        explanation: 'HCl is a strong monoprotic acid, so [H+] = 0.001 M = 10^-3 M. pH = -log[H+] = -log(10^-3) = 3.',
        subject: 'Chemistry',
        topic: 'Ionic Equilibrium',
        difficulty: 'Easy',
        source_page: 'Page 2',
        confidence: 'High',
        needs_diagram: false
      },
      {
        question_number: '5',
        question: 'A Carnot engine operates between temperatures of 600 K and 300 K. What is the theoretical maximum thermal efficiency of this engine?',
        question_type: 'MCQ',
        options: {
          A: '25%',
          B: '50%',
          C: '75%',
          D: '100%'
        },
        correct_answer: 'B',
        explanation: 'Carnot efficiency η = 1 - (T_cold / T_hot) = 1 - (300 / 600) = 1 - 0.5 = 0.5 or 50%.',
        subject: 'Physics',
        topic: 'Thermodynamics',
        difficulty: 'Medium',
        source_page: 'Page 3',
        confidence: 'High',
        needs_diagram: false
      }
    ]
  },
  {
    id: 'sample-upsc-banking',
    title: 'Banking & UPSC Financial Systems & Macroeconomics Mock',
    category: 'Banking / UPSC',
    examPattern: 'Banking (+1 / -0.25)',
    durationMinutes: 15,
    questionCount: 5,
    markingScheme: { correct: 1, incorrect: -0.25 },
    questions: [
      {
        question_number: '1',
        question: 'Which entity serves as the lender of last resort in India\'s financial system?',
        question_type: 'MCQ',
        options: {
          A: 'State Bank of India',
          B: 'Reserve Bank of India',
          C: 'Ministry of Finance',
          D: 'NITI Aayog'
        },
        correct_answer: 'B',
        explanation: 'The Reserve Bank of India (RBI) functions as the lender of last resort, providing liquidity to solvent banks facing severe short-term liquidity crunches.',
        subject: 'Banking Awareness',
        topic: 'Central Banking',
        difficulty: 'Easy',
        source_page: 'Page 1',
        confidence: 'High',
        needs_diagram: false
      },
      {
        question_number: '2',
        question: 'What is the effect of an increase in the Cash Reserve Ratio (CRR) by the central bank on the commercial banking system?',
        question_type: 'MCQ',
        options: {
          A: 'Increases the lending capacity of commercial banks',
          B: 'Reduces the liquidity and loanable funds of commercial banks',
          C: 'Directly lowers the repo rate',
          D: 'Has no impact on money supply'
        },
        correct_answer: 'B',
        explanation: 'When CRR is raised, banks must park a larger fraction of their deposits in liquid cash with the central bank, which curtails the money multiplier and reduces loanable liquidity.',
        subject: 'Economics',
        topic: 'Monetary Policy',
        difficulty: 'Medium',
        source_page: 'Page 1',
        confidence: 'High',
        needs_diagram: false
      },
      {
        question_number: '3',
        question: 'Which of the following is NOT an instrument of quantitative credit control used by the Reserve Bank of India?',
        question_type: 'MCQ',
        options: {
          A: 'Open Market Operations (OMO)',
          B: 'Statutory Liquidity Ratio (SLR)',
          C: 'Moral Suasion',
          D: 'Bank Rate'
        },
        correct_answer: 'C',
        explanation: 'Moral Suasion is a qualitative (selective) credit control tool used to influence bank lending behavior, whereas OMO, SLR, and Bank Rate are quantitative tools affecting aggregate credit volume.',
        subject: 'Economics',
        topic: 'Banking Regulation',
        difficulty: 'Medium',
        source_page: 'Page 2',
        confidence: 'High',
        needs_diagram: false
      },
      {
        question_number: '4',
        question: 'In international economics, what does the term "Current Account Deficit (CAD)" represent?',
        question_type: 'MCQ',
        options: {
          A: 'Government expenditure exceeding tax revenues',
          B: 'Value of imports of goods and services exceeding exports plus net income flows',
          C: 'Total external sovereign debt of a country',
          D: 'Deficit in foreign direct investment inflows'
        },
        correct_answer: 'B',
        explanation: 'The Current Account Deficit measures the shortfall when a nation\'s total imports of goods, services, and transfers exceed its total exports and net factor income from abroad.',
        subject: 'Economics',
        topic: 'Balance of Payments',
        difficulty: 'Medium',
        source_page: 'Page 2',
        confidence: 'High',
        needs_diagram: false
      },
      {
        question_number: '5',
        question: 'Under the Indian Constitution, the Union Budget is officially presented under which nomenclature in Article 112?',
        question_type: 'MCQ',
        options: {
          A: 'National Fiscal Report',
          B: 'Annual Financial Statement',
          C: 'Consolidated Revenue Statement',
          D: 'Union Appropriation Bill'
        },
        correct_answer: 'B',
        explanation: 'Article 112 refers to the budget as the "Annual Financial Statement", detailing the estimated receipts and expenditures of the Government of India for the fiscal year.',
        subject: 'Polity & Governance',
        topic: 'Constitutional Provisions',
        difficulty: 'Easy',
        source_page: 'Page 3',
        confidence: 'High',
        needs_diagram: false
      }
    ]
  }
];
