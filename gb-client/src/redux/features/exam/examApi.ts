import { baseApi } from "../../api/baseApi";

export const EXAMS = [
  { value: "bcs", bn: "বিসিএস", en: "BCS" },
  { value: "ntrca", bn: "শিক্ষক নিবন্ধন", en: "NTRCA" },
  { value: "primary", bn: "প্রাইমারি শিক্ষক", en: "Primary teacher" },
  { value: "bank", bn: "ব্যাংক", en: "Bank" },
  { value: "other", bn: "অন্য সরকারি চাকরি", en: "Other government jobs" },
];
export const EXAM_SUBJECTS = [
  { value: "bangla", bn: "বাংলা", en: "Bangla" },
  { value: "english", bn: "ইংরেজি", en: "English" },
  { value: "math", bn: "গণিত", en: "Math" },
  { value: "bangladesh", bn: "বাংলাদেশ বিষয়াবলি", en: "Bangladesh affairs" },
  { value: "world", bn: "আন্তর্জাতিক", en: "International affairs" },
  { value: "gk", bn: "সাধারণ জ্ঞান", en: "General knowledge" },
  { value: "geography", bn: "ভূগোল ও পরিবেশ", en: "Geography" },
  { value: "science", bn: "সাধারণ বিজ্ঞান", en: "Science" },
  { value: "ict", bn: "কম্পিউটার ও ICT", en: "Computer and ICT" },
  { value: "mental", bn: "মানসিক দক্ষতা", en: "Mental ability" },
  { value: "ethics", bn: "নৈতিকতা ও সুশাসন", en: "Ethics" },
  { value: "other", bn: "অন্যান্য", en: "Other" },
];
export const subjectBn = (value: string) => EXAM_SUBJECTS.find((s) => s.value === value)?.bn ?? value;

export type ExamStatus = "draft" | "published";
export interface ExamPaper {
  _id: string;
  slug: string;
  exam: string;
  title: string;
  date: string;
  minutes: number;
  total: number;
  negative: number;
  // Questions students can already see.
  ready: number;
}
export type ListedPaper = ExamPaper & { subjects: { subject: string; count: number }[] };
export interface ExamQuestion {
  _id: string;
  no: number;
  subject: string;
  text: string;
  options: string[];
  // null: the printed options have no single right answer.
  answer: number | null;
  why: string;
  figure?: string;
}
export interface MyExams {
  mistakes: number;
  attempts: { _id: string; slug: string; title: string; score: number; outOf: number; at: string }[];
}
export type AdminPaper = ExamPaper & { status: ExamStatus; added: number; reported: number };
export type AdminQuestion = ExamQuestion & {
  status: ExamStatus;
  checkedBy: { name: string } | null;
  checkedAt: string | null;
  reports: { text: string; at: string }[];
};
export type QuestionInput = Omit<ExamQuestion, "_id">;
export type PaperInput = Pick<AdminPaper, "exam" | "title" | "date" | "minutes" | "total" | "negative" | "status">;

type Envelope<T> = { success: boolean; message: string; data: T };
type Meta = { total: number; page: number; limit: number; totalPages: number };
type Params = Record<string, string | number | undefined>;
const clean = (params: Params) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== ""));

export const examApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getExams: builder.query<Envelope<ListedPaper[]>, void>({ query: () => "/exams", providesTags: ["Exams"] }),
    getExam: builder.query<Envelope<{ paper: ExamPaper; questions: ExamQuestion[] }>, string>({
      query: (slug) => `/exams/${encodeURIComponent(slug)}`,
      providesTags: ["Exams"],
    }),
    getMyExams: builder.query<Envelope<MyExams>, void>({ query: () => "/exams/mine" }),
    getMyMistakes: builder.query<Envelope<(ExamQuestion & { from: string })[]>, void>({ query: () => "/exams/mine/mistakes" }),
    finishExam: builder.mutation<Envelope<unknown>, { slug: string; answers: Record<string, number>; seconds: number }>({
      query: ({ slug, ...body }) => ({ url: `/exams/${encodeURIComponent(slug)}/finish`, method: "POST", body }),
    }),
    // Nothing is refetched after these two: the list someone is working
    // through must not change under them.
    practiseQuestion: builder.mutation<Envelope<null>, { id: string; choice: number }>({
      query: ({ id, choice }) => ({ url: `/exams/questions/${id}/practise`, method: "POST", body: { choice } }),
    }),
    reportQuestion: builder.mutation<Envelope<null>, { id: string; text: string }>({
      query: ({ id, text }) => ({ url: `/exams/questions/${id}/report`, method: "POST", body: { text } }),
    }),

    getAdminPapers: builder.query<Envelope<AdminPaper[]>, void>({ query: () => "/exams/admin/papers", providesTags: ["Exams"] }),
    savePaper: builder.mutation<Envelope<AdminPaper>, { id?: string; data: PaperInput }>({
      query: ({ id, data }) => ({ url: `/exams/admin/papers${id ? `/${id}` : ""}`, method: id ? "PUT" : "POST", body: data }),
      invalidatesTags: (_r, error) => (error ? [] : ["Exams"]),
    }),
    getAdminQuestions: builder.query<Envelope<{ data: AdminQuestion[]; counts: Record<ExamStatus, number>; meta: Meta }>, { paper: string; params: Params }>({
      query: ({ paper, params }) => ({ url: `/exams/admin/papers/${paper}/questions`, params: clean(params) }),
      providesTags: ["Exams"],
    }),
    addQuestions: builder.mutation<Envelope<{ added: number }>, { paper: string; questions: QuestionInput[] }>({
      query: ({ paper, questions }) => ({ url: `/exams/admin/papers/${paper}/questions`, method: "POST", body: { questions } }),
      invalidatesTags: (_r, error) => (error ? [] : ["Exams"]),
    }),
    updateQuestion: builder.mutation<Envelope<AdminQuestion>, { id: string; data: Partial<QuestionInput> & { status?: ExamStatus; clearReports?: boolean } }>({
      query: ({ id, data }) => ({ url: `/exams/admin/questions/${id}`, method: "PATCH", body: data }),
      invalidatesTags: (_r, error) => (error ? [] : ["Exams"]),
    }),
    removeQuestion: builder.mutation<Envelope<null>, string>({
      query: (id) => ({ url: `/exams/admin/questions/${id}`, method: "DELETE" }),
      invalidatesTags: (_r, error) => (error ? [] : ["Exams"]),
    }),
  }),
});

export const {
  useGetExamsQuery,
  useGetExamQuery,
  useGetMyExamsQuery,
  useGetMyMistakesQuery,
  useFinishExamMutation,
  usePractiseQuestionMutation,
  useReportQuestionMutation,
  useGetAdminPapersQuery,
  useSavePaperMutation,
  useGetAdminQuestionsQuery,
  useAddQuestionsMutation,
  useUpdateQuestionMutation,
  useRemoveQuestionMutation,
} = examApi;
