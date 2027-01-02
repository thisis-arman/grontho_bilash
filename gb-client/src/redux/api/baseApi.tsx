import {
  BaseQueryFn,
  createApi,
  FetchArgs,
  fetchBaseQuery,
  FetchBaseQueryError,
} from "@reduxjs/toolkit/query/react";
import { toast } from "sonner";
import type { RootState } from "../store";
import { logout, setUser } from "../features/auth/authSlice";
import { jwtDecode } from "jwt-decode";
import { API_BASE_URL } from "../../config/api";


const send = fetchBaseQuery({
  baseUrl: API_BASE_URL,
  credentials: "include",
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as RootState).auth.token;
    if (token) {
      headers.set("Authorization", `${token}`);
    }
    headers.set("Content-Type", "application/json");
    return headers;
  },
});

// Mobile data drops often. Reading something again is harmless, so a GET that
// got no answer, or a "server busy" one, is tried twice more. Anything that
// changes data is sent once, so an order can never be placed twice.
const RETRY_AFTER_MS = [600, 2000];
const isTemporary = (status: FetchBaseQueryError["status"]) =>
  status === "FETCH_ERROR" || status === "TIMEOUT_ERROR" || status === 502 || status === 503 || status === 504;

const baseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (args, api, extraOptions) => {
  const request = typeof args === "string" ? { url: args } : args;
  if ((request.method ?? "GET").toUpperCase() !== "GET") return send(request, api, extraOptions);

  const get = { timeout: 15000, ...request };
  let result = await send(get, api, extraOptions);
  for (const wait of RETRY_AFTER_MS) {
    if (!result.error || !isTemporary(result.error.status) || api.signal.aborted) break;
    await new Promise((resolve) => setTimeout(resolve, wait));
    result = await send(get, api, extraOptions);
  }
  return result;
};


// A 401 on a request that carried a token means the session expired (or the
// account was blocked): clear it so PrivateRoute sends the user to /login
// instead of leaving them on a dashboard where every request fails.
const baseQueryWithSessionCheck: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
    const hadToken = !!(api.getState() as RootState).auth.token;
    let result = await baseQuery(args, api, extraOptions);

    if (hadToken && result.error?.status === 401) {
        // The access token has expired: try once to get a new one with the
        // refresh cookie, then repeat the original request.
        const refreshed = await fetchBaseQuery({ baseUrl: API_BASE_URL, credentials: "include" })(
            { url: "/auth/refresh-token", method: "POST" },
            api,
            extraOptions
        );
        const accessToken = (refreshed.data as { data?: { accessToken?: string } } | undefined)?.data?.accessToken;

        if (accessToken) {
            api.dispatch(setUser({ user: jwtDecode(accessToken), token: accessToken }));
            result = await baseQuery(args, api, extraOptions);
        } else {
            api.dispatch(logout());
            toast.error("Your session has expired. Please log in again.", { id: "session-expired" });
        }
    }
    return result;
}


export const baseApi = createApi({
    reducerPath: "baseApi",
    baseQuery: baseQueryWithSessionCheck,
    // Load again by itself when the connection comes back.
    refetchOnReconnect: true,
    tagTypes: ["Books", "Users", "Orders", "Blogs", "Suggestions", "BookLists", "Alerts", "SearchInsights", "Curriculum", "Library", "Notices", "Admission", "Tuitions", "Board", "BookRequests", "ShelfBooks", "Exams"],
    endpoints: () => ({})
});
