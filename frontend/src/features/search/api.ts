import { baseApi } from "@/infrastructure/api/base-api";

type Suggestions = { products: { id: number; title: string; slug: string }[]; categories: { id: number; name: string; slug: string }[] };
export const searchApi = baseApi.injectEndpoints({
  endpoints: builder => ({
    suggestions: builder.query<Suggestions, string>({ query: term => ({ url: "search", params: { q: term } }), keepUnusedDataFor: 30 }),
  }),
});
