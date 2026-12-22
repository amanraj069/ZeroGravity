import type { PracticeQuiz } from "@/services/practiceQuizService";

/**
 * A quiz that was just generated, passed from the "ready" screen to the quiz's own page, so that
 * page opens with everything in place instead of a loading skeleton. In memory only: a reload, or
 * coming back later, fetches the quiz as usual.
 */
let fresh: PracticeQuiz | null = null;

export const handOffQuiz = (quiz: PracticeQuiz) => {
  fresh = quiz;
};
/** Reading leaves it in place (React may run a state initializer twice); clear it once shown */
export const handedOffQuiz = (quizId: string) => (fresh?.quizId === quizId ? fresh : null);
export const clearHandedOffQuiz = () => {
  fresh = null;
};
