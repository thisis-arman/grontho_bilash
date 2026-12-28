import { FileQuestion } from "lucide-react";
import {
  Suggestion,
  useDeleteSuggestionMutation,
  useGetAdminSuggestionsQuery,
} from "../../../../redux/features/content/contentApi";
import { EXAM_LEVEL_LABELS } from "../../../../i18n/labels";
import ContentAdminList from "./ContentAdminList";

// Past question papers live in the suggestions collection with kind "question".
const useQuestionList = (params: Record<string, string | number | undefined>) =>
  useGetAdminSuggestionsQuery({ ...params, kind: "question" });

const QuestionAdmin = () => (
  <ContentAdminList<Suggestion>
    title="Question bank"
    description="Publish past exam papers (board, university, admission and job exams) as PDFs, images or text."
    newLabel="New question paper"
    basePath="/admin/questions"
    publicPath="/questions"
    icon={FileQuestion}
    useList={useQuestionList}
    useDelete={useDeleteSuggestionMutation}
    groupBy={{ key: "level", label: "Level", values: Object.keys(EXAM_LEVEL_LABELS) }}
    subtitle={(item) =>
      [item.level, item.institution, item.examYear, item.subjectCode || item.subject, `${item.attachments.length} file${item.attachments.length === 1 ? "" : "s"}`]
        .filter(Boolean)
        .join(", ")
    }
  />
);

export default QuestionAdmin;
