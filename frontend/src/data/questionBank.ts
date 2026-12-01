import { InterviewCategory, InterviewDifficulty, InterviewQuestion } from '../types/session';

export const QUESTION_BANK: InterviewQuestion[] = [
  // --- Software Engineering ---
  {
    id: 'swe_01',
    category: 'software_engineering',
    difficulty: 'entry',
    question: 'Explain the core principles of Object-Oriented Programming (OOP) and give a practical example of polymorphism.',
    hint: 'Structure your answer around Encapsulation, Abstraction, Inheritance, and Polymorphism. Distinguish compile-time vs runtime polymorphism.',
    suggestedDurationSeconds: 120,
  },
  {
    id: 'swe_02',
    category: 'software_engineering',
    difficulty: 'entry',
    question: 'What is the difference between synchronous and asynchronous execution in JavaScript, and how does the Event Loop manage task queues?',
    hint: 'Explain call stack, Web APIs, microtask queue (Promises), and macrotask queue (setTimeout).',
    suggestedDurationSeconds: 120,
  },
  {
    id: 'swe_03',
    category: 'software_engineering',
    difficulty: 'mid',
    question: 'How do you design a RESTful API with idempotency for financial or payment transactions?',
    hint: 'Discuss HTTP methods (POST vs PUT), unique idempotency keys stored in a database/cache, and status codes (200, 201, 409).',
    suggestedDurationSeconds: 150,
  },
  {
    id: 'swe_04',
    category: 'software_engineering',
    difficulty: 'mid',
    question: 'Describe database indexing strategies. When would a B-Tree index degrade performance rather than improve it?',
    hint: 'Address read speed vs write latency (INSERT/UPDATE overhead), low-cardinality columns, and index bloat.',
    suggestedDurationSeconds: 150,
  },
  {
    id: 'swe_05',
    category: 'software_engineering',
    difficulty: 'senior',
    question: 'How would you architect a distributed rate-limiting service capable of handling 500,000 requests per second across multiple regions?',
    hint: 'Compare Token Bucket vs Leaky Bucket algorithms, Redis cluster synchronization vs local in-memory batching, and eventual consistency tradeoffs.',
    suggestedDurationSeconds: 180,
  },

  // --- Data Analytics & ML ---
  {
    id: 'data_01',
    category: 'data_analytics',
    difficulty: 'entry',
    question: 'What are the main differences between supervised and unsupervised machine learning, and when would you apply clustering?',
    hint: 'Explain labeled vs unlabeled datasets, target prediction vs pattern discovery, and cite K-Means or DBSCAN.',
    suggestedDurationSeconds: 120,
  },
  {
    id: 'data_02',
    category: 'data_analytics',
    difficulty: 'entry',
    question: 'Explain the difference between Type I and Type II errors in statistical hypothesis testing. In what real-world scenario is a Type II error more dangerous than Type I?',
    hint: 'Define False Positive vs False Negative. Use a medical diagnosis (malignant tumor missed) or safety sensor failure as an example.',
    suggestedDurationSeconds: 120,
  },
  {
    id: 'data_03',
    category: 'data_analytics',
    difficulty: 'mid',
    question: 'How do you detect, handle, and evaluate models trained on severely imbalanced datasets (e.g., 99.8% negative vs 0.2% positive fraud detection)?',
    hint: 'Explain why raw Accuracy is misleading; discuss Precision-Recall AUC, SMOTE oversampling, cost-sensitive loss functions, and threshold tuning.',
    suggestedDurationSeconds: 150,
  },
  {
    id: 'data_04',
    category: 'data_analytics',
    difficulty: 'senior',
    question: 'Explain concept drift versus covariate shift in production ML pipelines. What automated monitoring metrics would you establish to trigger model retraining?',
    hint: 'Differentiate P(Y|X) shifting vs P(X) shifting. Cite Population Stability Index (PSI), Kolmogorov-Smirnov test, and ground truth feedback lag.',
    suggestedDurationSeconds: 180,
  },

  // --- HR & Behavioral ---
  {
    id: 'hr_01',
    category: 'hr_behavioral',
    difficulty: 'entry',
    question: 'Tell me about yourself, your academic background, and why you are interested in this specific career path.',
    hint: 'Keep it concise (~90-120 seconds). Connect your education, technical projects, and passion for solving engineering problems.',
    suggestedDurationSeconds: 120,
  },
  {
    id: 'hr_02',
    category: 'hr_behavioral',
    difficulty: 'entry',
    question: 'Describe a situation where you had to learn a completely new technology or framework under a tight deadline. How did you structure your learning?',
    hint: 'Use the STAR method (Situation, Task, Action, Result). Highlight hands-on prototyping, documentation review, and delivery outcome.',
    suggestedDurationSeconds: 120,
  },
  {
    id: 'hr_03',
    category: 'hr_behavioral',
    difficulty: 'mid',
    question: 'Tell me about a time you had a technical disagreement with a teammate or project partner. How did you resolve the conflict constructively?',
    hint: 'Focus on objectivity, evaluating data/benchmarks rather than ego, and finding an aligned compromise for project success.',
    suggestedDurationSeconds: 150,
  },
  {
    id: 'hr_04',
    category: 'hr_behavioral',
    difficulty: 'senior',
    question: 'Describe a significant engineering failure or production outage you caused or were involved in. What went wrong, and how did you prevent recurrence?',
    hint: 'Demonstrate accountability, blameless post-mortem analysis, and systemic architectural improvements (automated tests, canary releases).',
    suggestedDurationSeconds: 180,
  },

  // --- Problem Solving ---
  {
    id: 'prob_01',
    category: 'problem_solving',
    difficulty: 'entry',
    question: 'Given an array of integers and a target sum, describe how you would find two numbers that sum up to the target in O(N) time complexity.',
    hint: 'Explain the brute-force O(N²) approach first, then introduce a Hash Map storing complements for O(N) time and O(N) space.',
    suggestedDurationSeconds: 120,
  },
  {
    id: 'prob_02',
    category: 'problem_solving',
    difficulty: 'mid',
    question: 'How would you detect a cycle in a singly linked list without modifying the list structure or using extra O(N) memory?',
    hint: 'Explain Floyd’s Cycle-Finding Algorithm (Tortoise and Hare fast & slow pointers) with O(N) time and O(1) space.',
    suggestedDurationSeconds: 150,
  },
  {
    id: 'prob_03',
    category: 'problem_solving',
    difficulty: 'senior',
    question: 'You are tasked with caching the top 100 trending hashtags on Twitter in real-time. How do you handle sliding time windows and heavy write volume?',
    hint: 'Discuss Count-Min Sketch or Min-Heap with sliding buckets, distributed stream processing (e.g. Flink), and memory limits.',
    suggestedDurationSeconds: 180,
  },
  {
    id: 'prob_04',
    category: 'problem_solving',
    difficulty: 'mid',
    question: 'Given an unsorted array of integers, how do you find the length of the longest consecutive elements sequence in O(N) time complexity?',
    hint: 'Use a Hash Set. Only attempt to build sequences from numbers that are the start of a streak (i.e. num - 1 is not in the set).',
    suggestedDurationSeconds: 150,
  },

  // --- Product Management ---
  {
    id: 'pm_01',
    category: 'product_management',
    difficulty: 'entry',
    question: 'How do you prioritize competing feature requests from engineering, sales, and end users when engineering capacity is limited?',
    hint: 'Mention structured prioritization frameworks like RICE (Reach, Impact, Confidence, Effort) or MoSCoW, aligning with company strategic goals.',
    suggestedDurationSeconds: 120,
  },
  {
    id: 'pm_02',
    category: 'product_management',
    difficulty: 'mid',
    question: 'Walk me through how you would define North Star and secondary guardrail metrics for an automated AI presentation assessment platform.',
    hint: 'North Star might be "Rehearsal completion rate with observable pacing improvement"; guardrail metric could be "Session latency / drop-off rate".',
    suggestedDurationSeconds: 150,
  },
  {
    id: 'pm_03',
    category: 'product_management',
    difficulty: 'senior',
    question: 'How do you design and execute a zero-downtime deprecation and migration strategy for a legacy core API used by thousands of external developer accounts?',
    hint: 'Discuss backward compatibility guarantees, telemetry monitoring for legacy call volume, brownout testing, deprecation communication schedules, and fallback rollback gates.',
    suggestedDurationSeconds: 180,
  },
];

/**
 * Filter questions based on configuration criteria
 */
export function getFilteredQuestions(
  category: InterviewCategory,
  difficulty: InterviewDifficulty,
  count: number
): InterviewQuestion[] {
  // First match exact category and difficulty
  let pool = QUESTION_BANK.filter(
    (q) => q.category === category && q.difficulty === difficulty
  );

  // If pool is smaller than requested count, backfill with same category other difficulties
  if (pool.length < count) {
    const backfill = QUESTION_BANK.filter(
      (q) => q.category === category && q.difficulty !== difficulty
    );
    pool = [...pool, ...backfill];
  }

  // If still smaller, backfill with general questions
  if (pool.length < count) {
    const general = QUESTION_BANK.filter((q) => q.category !== category);
    pool = [...pool, ...general];
  }

  return pool.slice(0, count);
}
