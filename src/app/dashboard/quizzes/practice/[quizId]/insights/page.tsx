import { redirect } from "next/navigation";

// A quiz's insights now live on its own page (practice/[quizId]); old links land on the answers.
export default async function PracticeQuizInsightsRedirect({ params }: { params: Promise<{ quizId: string }> }) {
  const { quizId } = await params;
  redirect(`/dashboard/quizzes/practice/${encodeURIComponent(quizId)}#answers`);
}
