import { baseApi } from "../../api/baseApi";
import type { JobEducation, Notice } from "../notice/noticeApi";

// "আমার বোর্ড": what a student studies, their exams, the last dates and
// notices that concern them, and which emails they want.

export type Level = "ssc" | "hsc" | "madrasa" | "diploma" | "honours" | "degree" | "masters" | "done";
export type Interest = "job" | "admission" | "tuition" | "books" | "ielts";

export interface Study {
  level?: Level;
  university?: "nu" | "other";
  department?: string;
  departmentBn?: string;
  year?: number;
  board?: string;
  finished?: "hsc" | "diploma" | "degree" | "masters";
  interests: Interest[];
}
export interface OwnExam {
  title: string;
  date: string; // yyyy-mm-dd
}
export interface BoardExam extends OwnExam {
  code?: string;
  link?: string;
  own?: boolean;
}
export interface Deadline {
  id?: string;
  kind: "job" | "admission" | "notice";
  title: string;
  detail: string;
  date: string;
  link: string;
  saved: boolean;
}
export interface BoardAlerts {
  exam: boolean;
  deadline: boolean;
  notices: boolean;
  jobs: boolean;
  books: boolean;
}
export interface Board {
  ready: boolean;
  study: Study;
  education?: JobEducation;
  ownExams: OwnExam[];
  hideRoutine: boolean;
  alerts: BoardAlerts;
  emailOn: boolean;
  exams: BoardExam[];
  routine: { label: string; notice: string; time: string; found: boolean } | null;
  deadlines: Deadline[];
  notices: Pick<Notice, "_id" | "title" | "url" | "sourceName" | "noticeDate" | "type">[];
}

type Envelope<T> = { success: boolean; message: string; data: T };

export const boardApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getBoard: builder.query<Envelope<Board>, void>({ query: () => "/board", providesTags: ["Board"] }),
    saveStudy: builder.mutation<Envelope<Board>, Study>({
      query: (body) => ({ url: "/board/study", method: "PUT", body }),
      invalidatesTags: ["Board"],
    }),
    saveExams: builder.mutation<Envelope<Board>, { ownExams: OwnExam[]; hideRoutine: boolean }>({
      query: (body) => ({ url: "/board/exams", method: "PUT", body }),
      invalidatesTags: ["Board"],
    }),
    saveBoardAlerts: builder.mutation<Envelope<Board>, { alerts: BoardAlerts; emailOn: boolean }>({
      query: (body) => ({ url: "/board/alerts", method: "PUT", body }),
      invalidatesTags: ["Board"],
    }),
    getSavedIds: builder.query<Envelope<string[]>, void>({ query: () => "/board/saved", providesTags: ["Board"] }),
    setSaved: builder.mutation<Envelope<string[]>, { id: string; saved: boolean }>({
      query: ({ id, saved }) => ({ url: `/board/saved/${id}`, method: saved ? "PUT" : "DELETE" }),
      invalidatesTags: ["Board"],
    }),
    stopBoardEmails: builder.mutation<Envelope<null>, { u: string; t: string }>({
      query: (params) => ({ url: "/board/email-off", method: "POST", params }),
      invalidatesTags: ["Board"],
    }),
  }),
});

export const {
  useGetBoardQuery,
  useSaveStudyMutation,
  useSaveExamsMutation,
  useSaveBoardAlertsMutation,
  useGetSavedIdsQuery,
  useSetSavedMutation,
  useStopBoardEmailsMutation,
} = boardApi;
