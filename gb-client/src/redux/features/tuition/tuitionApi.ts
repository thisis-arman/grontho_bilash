import { baseApi } from "../../api/baseApi";
import type { PageMeta } from "../content/contentApi";
import type { Area } from "../../../utils/area";

// Tuitions: parents and students ask for a tutor, tutors apply, the poster
// picks one. Phone numbers arrive only after that choice.

type Option<T extends string> = { value: T; bn: string; en: string };
const options = <T extends string>(...rows: [T, string, string][]): Option<T>[] => rows.map(([value, bn, en]) => ({ value, bn, en }));

// Keep the values in sync with gb-server/src/app/modules/tuition/tuition.model.ts.
export const TUITION_CLASSES = options(
  ["primary", "প্রাইমারি", "Primary"],
  ["6", "ক্লাস ৬", "Class 6"],
  ["7", "ক্লাস ৭", "Class 7"],
  ["8", "ক্লাস ৮", "Class 8"],
  ["9", "ক্লাস ৯", "Class 9"],
  ["10", "ক্লাস ১০", "Class 10"],
  ["hsc", "HSC", "HSC"],
  ["admission", "অ্যাডমিশন", "Admission test"],
  ["university", "ভার্সিটি", "University"],
  ["other", "অন্যান্য", "Other"]
);
export const TUITION_SUBJECTS = options(
  ["all", "সব সাবজেক্ট", "All subjects"],
  ["bangla", "বাংলা", "Bangla"],
  ["english", "ইংরেজি", "English"],
  ["math", "গণিত", "Math"],
  ["higher-math", "উচ্চতর গণিত", "Higher math"],
  ["science", "বিজ্ঞান", "Science"],
  ["physics", "পদার্থবিজ্ঞান", "Physics"],
  ["chemistry", "রসায়ন", "Chemistry"],
  ["biology", "জীববিজ্ঞান", "Biology"],
  ["ict", "ICT", "ICT"],
  ["accounting", "হিসাববিজ্ঞান", "Accounting"],
  ["finance", "ফিন্যান্স", "Finance"],
  ["economics", "অর্থনীতি", "Economics"],
  ["bgs", "বাংলাদেশ ও বিশ্বপরিচয়", "Bangladesh & global studies"],
  ["religion", "ধর্ম", "Religion"],
  ["ielts", "IELTS", "IELTS"],
  ["other", "অন্যান্য", "Other"]
);
export const TUITION_MODES = options(
  ["student-home", "শিক্ষার্থীর বাসায়", "Student's home"],
  ["tutor-place", "টিউটরের বাসায়", "Tutor's place"],
  ["online", "অনলাইন", "Online"]
);
export const TUITION_TIMES = options(
  ["flexible", "যেকোনো সময়", "Any time"],
  ["morning", "সকাল", "Morning"],
  ["afternoon", "বিকেল", "Afternoon"],
  ["evening", "সন্ধ্যা", "Evening"]
);
export const TUTOR_PREFERENCES = options(["any", "যে কেউ", "Any"], ["female", "নারী", "Female"], ["male", "পুরুষ", "Male"]);
export const CLASS_GROUPS = options(
  ["primary", "প্রাইমারি", "Primary"],
  ["6-10", "ক্লাস ৬-১০", "6 to 10"],
  ["hsc", "HSC", "HSC"],
  ["higher", "অ্যাডমিশন / ভার্সিটি", "Admission & university"]
);
export const REPORT_REASONS = options(
  ["asks-money", "টাকা চাইছে", "Asks for money"],
  ["fake", "ভুয়া পোস্ট", "Fake post"],
  ["unsafe", "নিরাপদ মনে হচ্ছে না", "Feels unsafe"],
  ["wrong-info", "তথ্য ভুল", "Wrong information"],
  ["other", "অন্য কারণ", "Other"]
);

export const labelOf = <T extends string>(list: Option<T>[], value: string, lang: "bn" | "en" = "bn") => list.find((o) => o.value === value)?.[lang] ?? value;
export const labelsOf = <T extends string>(list: Option<T>[], values: string[], lang: "bn" | "en" = "bn") => values.map((v) => labelOf(list, v, lang)).join(", ");

export type TutorPreference = "any" | "female" | "male";
export type PostStatus = "pending" | "published" | "rejected" | "closed";
export type ReviewStatus = "pending" | "published" | "rejected";

export interface TuitionPost {
  _id: string;
  classLevel: string;
  subjects: string[];
  mode: string;
  area: Area | null;
  daysPerWeek: number;
  time: string;
  pay: number;
  tutorPreference: TutorPreference;
  note: string;
  publishedAt: string | null;
  open: boolean;
}
export interface MyPost extends TuitionPost {
  status: PostStatus;
  rejectReason: string;
  applicants: number;
  chosen: boolean;
}
export interface Tutor {
  _id: string;
  name: string;
  gender: "female" | "male" | "unsaid";
  institution: string;
  department: string;
  level: string;
  experienceYears: number;
  classes: string[];
  subjects: string[];
  modes: string[];
  area: Area;
  about: string;
}
export interface MyTutorProfile extends Omit<Tutor, "name"> {
  contactNo: string;
  listed: boolean;
  status: ReviewStatus;
  rejectReason?: string;
}
export interface Applicant {
  _id: string;
  message: string;
  createdAt: string;
  tutor: Tutor;
  chosen: boolean;
  contactNo: string | null;
}
export interface MyApplication {
  _id: string;
  message: string;
  createdAt: string;
  post: TuitionPost;
  state: "waiting" | "chosen" | "closed";
  poster: { name: string; contactNo: string } | null;
}
export interface PostInput {
  classLevel: string;
  subjects: string[];
  mode: string;
  area: Area | null;
  daysPerWeek: number;
  time: string;
  pay: number;
  tutorPreference: TutorPreference;
  note: string;
  contactNo: string;
  guardianOrAdult: boolean;
}
export type ProfileInput = Omit<Tutor, "_id" | "name"> & { contactNo: string; listed: boolean; adult: boolean };

interface Person {
  _id: string;
  name: string;
  email: string;
  contactNo: string;
  status: string;
}
export interface AdminPost extends Omit<TuitionPost, "open"> {
  poster: Person | null;
  contactNo: string;
  status: PostStatus;
  rejectReason?: string;
  createdAt: string;
  reports: { _id: string; reason: string; detail?: string }[];
}
export interface AdminTutor extends Omit<Tutor, "name"> {
  updatedAt: string;
  user: Person | null;
  contactNo: string;
  status: ReviewStatus;
  rejectReason?: string;
}

type Envelope<T> = { success: boolean; message: string; data: T };
type Paged<T> = Envelope<{ data: T[]; meta: PageMeta }>;
type Params = Record<string, string | number | undefined>;
type Review = { id: string; status: "published" | "rejected"; rejectReason?: string };
const clean = (params: Params) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== ""));

export const tuitionApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getTuitions: builder.query<Paged<TuitionPost>, Params>({
      query: (params) => ({ url: "/tuitions", params: clean(params) }),
      providesTags: ["Tuitions"],
    }),
    getTutors: builder.query<Paged<Tutor>, Params>({
      query: (params) => ({ url: "/tuitions/tutors", params: clean(params) }),
      providesTags: ["Tuitions"],
    }),
    getTuition: builder.query<Envelope<TuitionPost>, string>({ query: (id) => `/tuitions/${id}`, providesTags: ["Tuitions"] }),
    getTuitionViewer: builder.query<Envelope<{ mine: boolean; applied: boolean; profile: Tutor | null }>, string>({
      query: (id) => `/tuitions/${id}/me`,
      providesTags: ["Tuitions"],
    }),
    getOwnTuition: builder.query<Envelope<TuitionPost & { status: PostStatus; contactNo: string }>, string>({
      query: (id) => `/tuitions/${id}/mine`,
      providesTags: ["Tuitions"],
    }),
    getMyTuitions: builder.query<Envelope<MyPost[]>, void>({ query: () => "/tuitions/mine/posts", providesTags: ["Tuitions"] }),
    getMyApplications: builder.query<Envelope<{ applications: MyApplication[]; invites: TuitionPost[] }>, void>({
      query: () => "/tuitions/mine/applications",
      providesTags: ["Tuitions"],
    }),
    getMyTutorProfile: builder.query<Envelope<MyTutorProfile | null>, void>({ query: () => "/tuitions/mine/profile", providesTags: ["Tuitions"] }),
    getApplicants: builder.query<Envelope<{ post: TuitionPost & { status: PostStatus }; applicants: Applicant[] }>, string>({
      query: (id) => `/tuitions/${id}/applicants`,
      providesTags: ["Tuitions"],
    }),
    saveTuition: builder.mutation<Envelope<{ _id: string }>, { id?: string; data: PostInput }>({
      query: ({ id, data }) => ({ url: id ? `/tuitions/${id}` : "/tuitions", method: id ? "PUT" : "POST", body: data }),
      invalidatesTags: (_r, error) => (error ? [] : ["Tuitions"]),
    }),
    closeTuition: builder.mutation<Envelope<unknown>, string>({
      query: (id) => ({ url: `/tuitions/${id}/close`, method: "POST" }),
      invalidatesTags: ["Tuitions"],
    }),
    chooseTutor: builder.mutation<Envelope<unknown>, { id: string; applicationId: string | null }>({
      query: ({ id, applicationId }) => ({ url: `/tuitions/${id}/choose`, method: "POST", body: { applicationId } }),
      invalidatesTags: ["Tuitions"],
    }),
    inviteTutor: builder.mutation<Envelope<unknown>, { id: string; tutorId: string }>({
      query: ({ id, tutorId }) => ({ url: `/tuitions/${id}/invite`, method: "POST", body: { tutorId } }),
    }),
    applyTuition: builder.mutation<Envelope<unknown>, { id: string; message: string }>({
      query: ({ id, message }) => ({ url: `/tuitions/${id}/apply`, method: "POST", body: { message } }),
      invalidatesTags: ["Tuitions"],
    }),
    withdrawTuition: builder.mutation<Envelope<unknown>, string>({
      query: (id) => ({ url: `/tuitions/${id}/apply`, method: "DELETE" }),
      invalidatesTags: ["Tuitions"],
    }),
    reportTuition: builder.mutation<Envelope<unknown>, { id: string; reason: string; detail: string }>({
      query: ({ id, ...body }) => ({ url: `/tuitions/${id}/report`, method: "POST", body }),
    }),
    saveTutorProfile: builder.mutation<Envelope<MyTutorProfile>, ProfileInput>({
      query: (body) => ({ url: "/tuitions/mine/profile", method: "PUT", body }),
      invalidatesTags: (_r, error) => (error ? [] : ["Tuitions"]),
    }),
    getAdminTuitions: builder.query<Envelope<{ data: AdminPost[]; counts: Record<PostStatus | "reported" | "tutors", number>; meta: PageMeta }>, Params>({
      query: (params) => ({ url: "/tuitions/admin/posts", params: clean(params) }),
      providesTags: ["Tuitions"],
    }),
    getAdminTutors: builder.query<Paged<AdminTutor>, Params>({
      query: (params) => ({ url: "/tuitions/admin/tutors", params: clean(params) }),
      providesTags: ["Tuitions"],
    }),
    reviewTuition: builder.mutation<Envelope<unknown>, Review>({
      query: ({ id, ...body }) => ({ url: `/tuitions/admin/posts/${id}`, method: "PATCH", body }),
      invalidatesTags: ["Tuitions"],
    }),
    reviewTutor: builder.mutation<Envelope<unknown>, Review>({
      query: ({ id, ...body }) => ({ url: `/tuitions/admin/tutors/${id}`, method: "PATCH", body }),
      invalidatesTags: ["Tuitions"],
    }),
  }),
});

export const {
  useGetTuitionsQuery,
  useGetTutorsQuery,
  useGetTuitionQuery,
  useGetTuitionViewerQuery,
  useGetOwnTuitionQuery,
  useGetMyTuitionsQuery,
  useGetMyApplicationsQuery,
  useGetMyTutorProfileQuery,
  useGetApplicantsQuery,
  useSaveTuitionMutation,
  useCloseTuitionMutation,
  useChooseTutorMutation,
  useInviteTutorMutation,
  useApplyTuitionMutation,
  useWithdrawTuitionMutation,
  useReportTuitionMutation,
  useSaveTutorProfileMutation,
  useGetAdminTuitionsQuery,
  useGetAdminTutorsQuery,
  useReviewTuitionMutation,
  useReviewTutorMutation,
} = tuitionApi;
