type AnswerPayload = {
  questionId: number;
  selectedAnswerIds: number[];
};

type QuestionPayload = {
  id: number;
  answers: { id: number; isCorrect: boolean }[];
};

export function calculateTestScore(
  questions: QuestionPayload[],
  submission: AnswerPayload[]
): number {
  if (!questions.length) return 0;

  let correctCount = 0;

  for (const question of questions) {
    const userAnswer = submission.find((item) => item.questionId === question.id);
    if (!userAnswer) continue;

    const correctIds = question.answers
      .filter((answer) => answer.isCorrect)
      .map((answer) => answer.id)
      .sort((a, b) => a - b);

    const selectedIds = [...new Set(userAnswer.selectedAnswerIds)].sort((a, b) => a - b);

    if (
      correctIds.length === selectedIds.length &&
      correctIds.every((id, idx) => id === selectedIds[idx])
    ) {
      correctCount += 1;
    }
  }

  return Math.min(100, Math.round((correctCount / questions.length) * 100));
}
