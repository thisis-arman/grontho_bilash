import { baseApi } from "../../api/baseApi";

// University admission rules, copied from official circulars and approved by
// an admin. The check itself runs in the browser (pages/tools/admission).

export type HscGroup = "science" | "humanities" | "business";
export type HscSubject = "math" | "physics" | "chemistry" | "biology" | "english" | "economics" | "geography" | "psychology";
export type UnitStatus = "draft" | "published";

export interface SubjectNeed {
  anyOf: HscSubject[];
  min: number;
}

export interface GpaRule {
  groups: HscGroup[];
  minSsc: number;
  minHsc: number;
  minTotal: number;
  needs?: SubjectNeed[];
}

export interface UnitDepartment {
  name: string;
  groups?: HscGroup[];
  minSsc?: number;
  minHsc?: number;
  minTotal?: number;
  needs?: SubjectNeed[];
  note?: string;
}

export interface AdmissionUnit {
  _id: string;
  key: string;
  university: string;
  unit: string;
  covers: string;
  session: string;
  rules: GpaRule[];
  sscYears: number[];
  hscYears: number[];
  applyEnd: string;
  exam: string;
  fee?: number;
  applyUrl: string;
  circularUrl: string;
  notes: string[];
  departments: UnitDepartment[];
  checkedAt: string;
  status?: UnitStatus;
}

export interface UnitInput {
  applyEnd: string; // yyyy-mm-dd
  exam: string;
  fee: number | null;
  rules: Pick<GpaRule, "minSsc" | "minHsc" | "minTotal">[];
}

type Envelope<T> = { success: boolean; message: string; data: T };

export const admissionApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getAdmissionUnits: builder.query<Envelope<AdmissionUnit[]>, void>({
      query: () => "/admission",
      providesTags: ["Admission"],
    }),
    getAdminAdmissionUnits: builder.query<Envelope<AdmissionUnit[]>, void>({
      query: () => "/admission/admin/all",
      providesTags: ["Admission"],
    }),
    importAdmissionUnits: builder.mutation<Envelope<{ added: number }>, void>({
      query: () => ({ url: "/admission/admin/import", method: "POST" }),
      invalidatesTags: ["Admission"],
    }),
    setAdmissionStatus: builder.mutation<Envelope<{ changed: number }>, { ids: string[]; status: UnitStatus }>({
      query: (body) => ({ url: "/admission/admin/status", method: "POST", body }),
      invalidatesTags: ["Admission"],
    }),
    updateAdmissionUnit: builder.mutation<Envelope<AdmissionUnit>, { id: string; data: UnitInput }>({
      query: ({ id, data }) => ({ url: `/admission/admin/${id}`, method: "PATCH", body: data }),
      invalidatesTags: ["Admission"],
    }),
  }),
});

export const {
  useGetAdmissionUnitsQuery,
  useGetAdminAdmissionUnitsQuery,
  useImportAdmissionUnitsMutation,
  useSetAdmissionStatusMutation,
  useUpdateAdmissionUnitMutation,
} = admissionApi;
