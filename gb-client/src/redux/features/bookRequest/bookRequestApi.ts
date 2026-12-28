import { baseApi } from "../../api/baseApi";
import type { Area } from "../../../utils/area";

export const REQUEST_KINDS = [
  { value: "hsc", bn: "HSC", en: "HSC" },
  { value: "honours", bn: "অনার্স", en: "Honours" },
  { value: "job", bn: "চাকরি", en: "Job" },
  { value: "other", bn: "অন্য বই", en: "Other" },
];

export type RequestStatus = "pending" | "published" | "rejected" | "closed";
export interface BookRequest {
  _id: string;
  title: string;
  author: string;
  kind: string;
  maxPrice: number;
  area: Area;
  people: number;
  publishedAt: string | null;
  open: boolean;
}
export interface Offer {
  _id: string;
  title: string;
  slug: string;
  price: number;
  condition: string;
  area: Area | null;
}
export type JoinedRequest = BookRequest & { offers: Offer[] };
export type MyRequest = JoinedRequest & { status: RequestStatus; rejectReason: string };
export interface RequestInput {
  title: string;
  author: string;
  kind: string;
  maxPrice: number;
  area: Area;
  // Post even though the shop already has a book by this name.
  anyway?: boolean;
}
export interface AdminRequest extends Omit<BookRequest, "open"> {
  user: { name: string; email: string; status: string } | null;
  status: RequestStatus;
  rejectReason?: string;
  found: number;
  createdAt: string;
}

type Envelope<T> = { success: boolean; message: string; data: T };
type Meta = { total: number; page: number; limit: number; totalPages: number };
type Params = Record<string, string | number | undefined>;
const clean = (params: Params) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== ""));

export const bookRequestApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getBookRequests: builder.query<Envelope<{ data: BookRequest[]; meta: Meta }>, Params>({
      query: (params) => ({ url: "/book-requests", params: clean(params) }),
      providesTags: ["BookRequests"],
    }),
    getBookRequest: builder.query<Envelope<BookRequest>, string>({ query: (id) => `/book-requests/${id}`, providesTags: ["BookRequests"] }),
    getMyBookRequests: builder.query<Envelope<{ asked: MyRequest[]; joined: JoinedRequest[] }>, void>({
      query: () => "/book-requests/mine",
      providesTags: ["BookRequests"],
    }),
    saveBookRequest: builder.mutation<Envelope<{ _id: string | null; available?: number }>, { id?: string; data: RequestInput }>({
      query: ({ id, data }) => ({ url: id ? `/book-requests/${id}` : "/book-requests", method: id ? "PUT" : "POST", body: data }),
      invalidatesTags: (_r, error) => (error ? [] : ["BookRequests"]),
    }),
    closeBookRequest: builder.mutation<Envelope<unknown>, string>({
      query: (id) => ({ url: `/book-requests/${id}/close`, method: "POST" }),
      invalidatesTags: ["BookRequests"],
    }),
    joinBookRequest: builder.mutation<Envelope<unknown>, { id: string; on: boolean }>({
      query: ({ id, on }) => ({ url: `/book-requests/${id}/join`, method: on ? "POST" : "DELETE" }),
      invalidatesTags: ["BookRequests"],
    }),
    getAdminBookRequests: builder.query<Envelope<{ data: AdminRequest[]; counts: Record<RequestStatus, number>; meta: Meta }>, Params>({
      query: (params) => ({ url: "/book-requests/admin", params: clean(params) }),
      providesTags: ["BookRequests"],
    }),
    reviewBookRequest: builder.mutation<Envelope<unknown>, { id: string; status: "published" | "rejected"; rejectReason?: string }>({
      query: ({ id, ...body }) => ({ url: `/book-requests/admin/${id}`, method: "PATCH", body }),
      invalidatesTags: ["BookRequests"],
    }),
  }),
});

export const {
  useGetBookRequestsQuery,
  useGetBookRequestQuery,
  useGetMyBookRequestsQuery,
  useSaveBookRequestMutation,
  useCloseBookRequestMutation,
  useJoinBookRequestMutation,
  useGetAdminBookRequestsQuery,
  useReviewBookRequestMutation,
} = bookRequestApi;
