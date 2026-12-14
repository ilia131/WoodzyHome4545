import type { currentUser, startSession, createAccount } from "@/app/session-actions";
import { baseApi } from "@/infrastructure/api/base-api";

export const authApi = baseApi.injectEndpoints({
  endpoints: builder => ({
    verifySession: builder.mutation<Awaited<ReturnType<typeof currentUser>>, void>({ query: () => ({ operation: "session" }) }),
    login: builder.mutation<Awaited<ReturnType<typeof startSession>>, string>({ query: key => ({ operation: "login", key }) }),
    register: builder.mutation<Awaited<ReturnType<typeof createAccount>>, string>({ query: key => ({ operation: "register", key }) }),
    logout: builder.mutation<boolean, void>({ query: () => ({ operation: "logout" }) }),
  }),
});
