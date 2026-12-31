import { baseApi } from "../../api/baseApi";
import type { Genre } from "../../../pages/bookshelf/catalog";

// Books visitors added to the bookshelf because our own list did not have them.

export type ShelfBookStatus = "pending" | "published" | "rejected";
export interface ShelfBook {
  title: string;
  author: string;
  genre: Genre;
}
export interface AdminShelfBook extends ShelfBook {
  _id: string;
  times: number;
  status: ShelfBookStatus;
  createdAt: string;
}

type Envelope<T> = { success: boolean; message: string; data: T };
type Meta = { total: number; page: number; limit: number; totalPages: number };
type Params = Record<string, string | number | undefined>;
const clean = (params: Params) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== ""));

export const shelfBookApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getShelfBooks: builder.query<Envelope<ShelfBook[]>, void>({ query: () => "/shelf-books", providesTags: ["ShelfBooks"] }),
    addShelfBook: builder.mutation<Envelope<null>, ShelfBook>({
      query: (body) => ({ url: "/shelf-books", method: "POST", body }),
    }),
    getAdminShelfBooks: builder.query<Envelope<{ data: AdminShelfBook[]; counts: Record<ShelfBookStatus, number>; meta: Meta }>, Params>({
      query: (params) => ({ url: "/shelf-books/admin", params: clean(params) }),
      providesTags: ["ShelfBooks"],
    }),
    reviewShelfBook: builder.mutation<Envelope<unknown>, ShelfBook & { id: string; status: ShelfBookStatus }>({
      query: ({ id, ...body }) => ({ url: `/shelf-books/admin/${id}`, method: "PATCH", body }),
      invalidatesTags: ["ShelfBooks"],
    }),
  }),
});

export const { useGetShelfBooksQuery, useAddShelfBookMutation, useGetAdminShelfBooksQuery, useReviewShelfBookMutation } = shelfBookApi;
