import { baseApi } from "../../api/baseApi";
import type { PageMeta } from "../content/contentApi";

// Official notices: collected from government sites, approved by an admin,
// then shown to students at /notices.

export type NoticeType = "result" | "routine" | "form" | "admission" | "scholarship" | "job" | "exam" | "other";
export type NoticeAudience = "ssc" | "hsc" | "university" | "madrasa" | "technical" | "job";
export type NoticeStatus = "pending" | "published" | "hidden";

export const NOTICE_TYPES: { value: NoticeType; bn: string; en: string }[] = [
  { value: "result", bn: "ফলাফল", en: "Result" },
  { value: "routine", bn: "রুটিন", en: "Routine" },
  { value: "form", bn: "ফরম পূরণ ও রেজিস্ট্রেশন", en: "Form fill-up / registration" },
  { value: "admission", bn: "ভর্তি", en: "Admission" },
  { value: "scholarship", bn: "বৃত্তি", en: "Scholarship" },
  { value: "job", bn: "নিয়োগ", en: "Job" },
  { value: "exam", bn: "পরীক্ষা", en: "Exam" },
  { value: "other", bn: "অন্যান্য", en: "Other" },
];

export const NOTICE_AUDIENCES: { value: NoticeAudience; bn: string; en: string }[] = [
  { value: "ssc", bn: "SSC", en: "SSC" },
  { value: "hsc", bn: "HSC", en: "HSC" },
  { value: "university", bn: "বিশ্ববিদ্যালয়", en: "University" },
  { value: "madrasa", bn: "মাদ্রাসা", en: "Madrasa" },
  { value: "technical", bn: "কারিগরি", en: "Technical" },
  { value: "job", bn: "চাকরি", en: "Jobs" },
];

export type JobSector = "govt" | "bank" | "ngo" | "private" | "abroad";
export type JobEducation = "below-ssc" | "ssc" | "hsc" | "diploma" | "degree" | "masters";

export const JOB_SECTORS: { value: JobSector; bn: string; en: string }[] = [
  { value: "govt", bn: "সরকারি", en: "Government" },
  { value: "bank", bn: "ব্যাংক ও বীমা", en: "Bank & insurance" },
  { value: "ngo", bn: "এনজিও", en: "NGO" },
  { value: "private", bn: "বেসরকারি", en: "Private" },
  { value: "abroad", bn: "বিদেশে চাকরি", en: "Overseas" },
];

export const JOB_EDUCATION: { value: JobEducation; bn: string; en: string }[] = [
  { value: "below-ssc", bn: "SSC-র নিচে", en: "Below SSC" },
  { value: "ssc", bn: "SSC", en: "SSC" },
  { value: "hsc", bn: "HSC", en: "HSC" },
  { value: "diploma", bn: "ডিপ্লোমা", en: "Diploma" },
  { value: "degree", bn: "অনার্স বা ডিগ্রি", en: "Honours / degree" },
  { value: "masters", bn: "মাস্টার্স", en: "Masters" },
];

export const noticeTypeLabel = (type: NoticeType, lang: "bn" | "en" = "bn") => NOTICE_TYPES.find((t) => t.value === type)?.[lang] ?? type;

export interface JobPosition {
  name: string;
  posts?: number | null;
  grade?: number | null;
  payMin?: number | null;
  payMax?: number | null;
  education?: string;
}
export interface JobDetails {
  employer?: string;
  positions: JobPosition[];
  ageMin?: number | null;
  ageMax?: number | null;
  applyFrom?: string | null;
  closingTime?: string;
  applyUrl?: string;
  fee?: string;
  experience?: string;
  salary?: string;
  educationText?: string;
  place?: string;
  note?: string;
}

export interface Notice {
  _id: string;
  source: string;
  sourceName: string;
  title: string;
  url: string;
  noticeDate: string;
  type: NoticeType;
  audiences: NoticeAudience[];
  deadline?: string | null;
  sector?: JobSector | null;
  education?: JobEducation[];
  posts?: number | null;
  details?: JobDetails | null;
  status: NoticeStatus;
  autoHidden: boolean;
}

export interface NoticeSourceState {
  key: string;
  name: string;
  page: string;
  lastOkAt: string | null;
  lastError: string | null;
  newestNoticeAt: string | null;
  health: "ok" | "quiet" | "stopped" | "new";
}

export interface NoticeInput {
  title: string;
  type: NoticeType;
  audiences: NoticeAudience[];
  deadline: string | null; // yyyy-mm-dd
  sector?: JobSector | null;
  education?: JobEducation[];
  posts?: number | null;
  details?: JobDetails | null;
}

export interface JobList {
  data: Notice[];
  counts: Record<JobSector, number>;
  all: number;
  education: JobEducation[];
  unsorted: number; // left out by the education filter: not typed in yet
  meta: PageMeta;
}

export type ManualNoticeInput = NoticeInput & { url: string; sourceName: string; noticeDate: string };

type Envelope<T> = { success: boolean; message: string; data: T };
type Params = Record<string, string | number | undefined>;
const clean = (params: Params) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== ""));

export const noticeApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getNotices: builder.query<Envelope<{ data: Notice[]; types: NoticeType[]; meta: PageMeta }>, Params>({
      query: (params) => ({ url: "/notices", params: clean(params) }),
      providesTags: ["Notices"],
    }),
    getJobs: builder.query<Envelope<JobList>, Params>({
      query: (params) => ({ url: "/notices/jobs", params: clean(params) }),
      providesTags: ["Notices"],
    }),
    getJob: builder.query<Envelope<Notice>, string>({
      query: (id) => `/notices/jobs/${encodeURIComponent(id)}`,
      providesTags: ["Notices"],
    }),
    getAdminNotices: builder.query<Envelope<{ data: Notice[]; counts: Record<NoticeStatus, number>; meta: PageMeta }>, Params>({
      query: (params) => ({ url: "/notices/admin/all", params: clean(params) }),
      providesTags: ["Notices"],
    }),
    getNoticeSources: builder.query<
      Envelope<{ lastRunAt: string | null; sources: NoticeSourceState[]; manual: { name: string; page: string; sector?: JobSector }[] }>,
      void
    >({
      query: () => "/notices/admin/sources",
      providesTags: ["Notices"],
    }),
    collectNotices: builder.mutation<Envelope<{ ran: boolean; added: number; failed: string[] }>, void>({
      query: () => ({ url: "/notices/admin/collect", method: "POST" }),
      invalidatesTags: ["Notices"],
    }),
    setNoticeStatus: builder.mutation<Envelope<{ changed: number }>, { ids: string[]; status: NoticeStatus }>({
      query: (body) => ({ url: "/notices/admin/status", method: "POST", body }),
      invalidatesTags: ["Notices"],
    }),
    updateNotice: builder.mutation<Envelope<Notice>, { id: string; data: NoticeInput }>({
      query: ({ id, data }) => ({ url: `/notices/admin/${id}`, method: "PATCH", body: data }),
      invalidatesTags: ["Notices"],
    }),
    addNotice: builder.mutation<Envelope<Notice>, ManualNoticeInput>({
      query: (body) => ({ url: "/notices/admin", method: "POST", body }),
      invalidatesTags: ["Notices"],
    }),
  }),
});

export const {
  useGetNoticesQuery,
  useGetJobsQuery,
  useGetJobQuery,
  useGetAdminNoticesQuery,
  useGetNoticeSourcesQuery,
  useCollectNoticesMutation,
  useSetNoticeStatusMutation,
  useUpdateNoticeMutation,
  useAddNoticeMutation,
} = noticeApi;
