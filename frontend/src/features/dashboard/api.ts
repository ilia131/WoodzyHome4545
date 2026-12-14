import { baseApi, requestError } from "@/infrastructure/api/base-api";
import type { DashboardOverview, DashboardPreviews } from "./contracts";

type DashboardKey = { accountId: number; version: string };

export const dashboardApi = baseApi.injectEndpoints({
  endpoints: builder => ({
    dashboard: builder.query<{ overview: DashboardOverview }, DashboardKey>({
      async queryFn({ accountId }, _api, _options, fetchPage) {
        const result = await fetchPage({ url: "dashboard", params: { section: "overview" }, cache: "no-store" });
        if (result.error) return { error: result.error };
        const data = result.data as { overview: DashboardOverview };
        return data?.overview?.profile?.id === accountId
          ? { data } : { error: requestError(401) };
      },
      keepUnusedDataFor: 45,
      providesTags: ["Dashboard"],
    }),
    dashboardPreviews: builder.query<DashboardPreviews, DashboardKey>({
      async queryFn({ accountId }, _api, _options, fetchPage) {
        const result = await fetchPage({ url: "dashboard", params: { section: "previews" }, cache: "no-store" });
        if (result.error) return { error: result.error };
        const data = result.data as DashboardPreviews & { accountId: number };
        return data?.accountId === accountId ? { data } : { error: requestError(401) };
      },
      keepUnusedDataFor: 45,
      providesTags: ["Dashboard"],
    }),
  }),
});
