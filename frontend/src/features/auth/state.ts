import { createSlice, type PayloadAction, type ThunkAction, type UnknownAction } from "@reduxjs/toolkit";
import { authApi } from "./api";
import { baseApi } from "@/infrastructure/api/base-api";
import { holdCredentials, takeCredentials } from "@/infrastructure/api/credentials";
import type { User } from "@/app/session-actions";
import type { FormResult } from "@/features/form-validation";
import type { RootState } from "@/state/store";

type Thunk<T> = ThunkAction<Promise<T>, RootState, unknown, UnknownAction>;
type AuthState = { user: User | null; isAuthenticated: boolean; isLoading: boolean; isInitialized: boolean; error: string | null; sessionUnavailable: boolean; checkedAt: number };
const initialState: AuthState = { user: null, isAuthenticated: false, isLoading: false, isInitialized: false, error: null, sessionUnavailable: false, checkedAt: 0 };
const auth = createSlice({
  name: "auth", initialState,
  reducers: {
    loading(state) { state.isLoading = true; state.error = null; },
    finish(state, { payload }: PayloadAction<{ user: User | null; error?: string; checkedAt?: number }>) {
      state.user = payload.user;
      state.isAuthenticated = payload.user !== null;
      state.isInitialized = true;
      state.isLoading = false;
      state.error = payload.error ?? null;
      state.sessionUnavailable = false;
      state.checkedAt = payload.checkedAt ?? 0;
    },
    unavailable(state, { payload }: PayloadAction<{ checkedAt: number; error: string }>) {
      state.isLoading = false;
      state.sessionUnavailable = true;
      state.checkedAt = payload.checkedAt;
      state.error = payload.error;
    },
  },
});

export const authReducer = auth.reducer;

export const selectIsAuthenticated = (state: RootState) => state.auth.isAuthenticated;
export const selectCurrentUser = (state: RootState) => state.auth.user;
export const selectAuthLoading = (state: RootState) => state.auth.isLoading;
export const selectAuthInitialized = (state: RootState) => state.auth.isInitialized;

async function withSessionLock<T>(request: () => Promise<T>): Promise<T> {
  return typeof navigator !== "undefined" && navigator.locks
    ? await navigator.locks.request("woodzy-session", request)
    : request();
}

const visibilityTtl = 60_000;
const unavailableRetryDelay = 10_000;

export const refreshSession = (source: "manual" | "mount" | "visibility" = "manual"): Thunk<"unchanged" | "rotated" | undefined> => async (dispatch, getState) => {
  const state = getState().auth;
  if (state.isLoading || (source === "mount" && state.isInitialized)) return;
  if (source === "visibility") {
    if (!state.isAuthenticated && !state.sessionUnavailable) return;
    const delay = state.sessionUnavailable ? unavailableRetryDelay : visibilityTtl;
    if (Date.now() - state.checkedAt < delay) return;
  }

  dispatch(auth.actions.loading());
  try {
    const result = await withSessionLock(() => dispatch(authApi.endpoints.verifySession.initiate(undefined, { track: false })).unwrap());
    if (state.user && state.user.id !== result.user?.id) dispatch(baseApi.util.resetApiState());
    dispatch(auth.actions.finish({ user: result.user, checkedAt: Date.now() }));
    if (result.rotated || (source === "manual" && result.user)) dispatch(baseApi.util.invalidateTags(["Dashboard"]));
    if (result.user) return result.rotated ? "rotated" : "unchanged";
  } catch {
    dispatch(auth.actions.unavailable({ checkedAt: Date.now(), error: "بررسی نشست موقتاً در دسترس نیست." }));
  }
};
export const initializeAuth = () => refreshSession("mount");

export const loginUser = (phone: string, password: string): Thunk<FormResult> => async (dispatch, getState) => {
  if (getState().auth.isLoading) return {};
  dispatch(auth.actions.loading());
  const key = holdCredentials({ phone, password });
  try {
    const result = await withSessionLock(() => dispatch(authApi.endpoints.login.initiate(key, { track: false })).unwrap());
    if (result.user) dispatch(baseApi.util.resetApiState());
    dispatch(auth.actions.finish({ user: result.user ?? null, checkedAt: Date.now() }));
    return { fields: result.fields, error: result.error };
  } catch {
    dispatch(auth.actions.finish({ user: null }));
    return { error: "ورود موقتاً در دسترس نیست." };
  } finally { takeCredentials(key); }
};

export const registerUser = (form: FormData): Thunk<FormResult & { registered?: boolean }> => async (dispatch, getState) => {
  if (getState().auth.isLoading) return {};
  dispatch(auth.actions.loading());
  const key = holdCredentials(form);
  try {
    return await dispatch(authApi.endpoints.register.initiate(key, { track: false })).unwrap();
  } catch {
    return { error: "ثبت‌نام موقتاً در دسترس نیست." };
  } finally {
    takeCredentials(key);
    dispatch(auth.actions.finish({ user: null }));
  }
};

export const logoutUser = (): Thunk<boolean> => async (dispatch, getState) => {
  if (getState().auth.isLoading) return false;
  dispatch(auth.actions.loading());
  let revoked = false;
  try { revoked = await withSessionLock(() => dispatch(authApi.endpoints.logout.initiate(undefined, { track: false })).unwrap()); }
  catch {
    dispatch(auth.actions.finish({ user: getState().auth.user, error: "خروج در دسترس نیست. دوباره تلاش کنید." }));
    return false;
  }
  dispatch(baseApi.util.resetApiState());
  dispatch(auth.actions.finish({ user: null, error: revoked ? undefined : "نشست محلی پایان یافت؛ لغو نشست در سرور تأیید نشد." }));
  return true;
};
