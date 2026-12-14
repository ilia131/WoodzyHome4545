import { createApi, fetchBaseQuery, type BaseQueryFn, type FetchArgs } from "@reduxjs/toolkit/query/react";
import { createAccount, currentUser, endSession, startSession } from "@/app/session-actions";
import { changeCartLine, saveCartLine } from "@/app/cart-actions";
import { takeCredentials } from "./credentials";

type Request = FetchArgs | { operation: "session" | "logout" }
  | { operation: "login" | "register"; key: string }
  | { operation: "cart"; id: number; quantity: number; key: string }
  | { operation: "changeCart"; id: number; quantity?: number };
export type ApiError = { status: number | "NETWORK"; message: string };
export const requestError = (status: ApiError["status"]): ApiError => ({
  status,
  message: status === 401 ? "نشست معتبر نیست. دوباره وارد شوید." :
    status === 403 ? "مجوز انجام این عملیات را ندارید." :
    status === 409 ? "عملیات با وضعیت فعلی سازگار نیست. موجودی را بررسی کنید." :
    status === 429 ? "تعداد درخواست‌ها بیش از حد مجاز است." :
    status === 404 ? "اطلاعات درخواستی پیدا نشد." :
    status === 400 ? "اطلاعات واردشده را بررسی کنید." :
    typeof status === "number" && status >= 500 ? "سرویس فروشگاه موقتاً در دسترس نیست." :
    "ارتباط با فروشگاه برقرار نشد.",
});
const http = fetchBaseQuery({ baseUrl: "/api", credentials: "same-origin", timeout: 10_000 });

const baseQuery: BaseQueryFn<Request, unknown, ApiError> = async (request, api, options) => {
  if (!("operation" in request)) {
    const result = await http(request, api, options);
    if (result.error) {
      const { status } = result.error;
      const code = status === "PARSING_ERROR" && result.error.originalStatus >= 400
        ? result.error.originalStatus : typeof status === "number" ? status : "NETWORK";
      return { error: requestError(code) };
    }
    return { data: result.data };
  }
  try {
    switch (request.operation) {
      case "session": return { data: await currentUser() };
      case "logout": return { data: await endSession() };
      case "changeCart":
      case "cart": {
        const status = request.operation === "cart" ? await saveCartLine(request.id, request.quantity, request.key)
          : await changeCartLine(request.id, request.quantity);
        return status === 200 ? { data: null } : { error: requestError(status) };
      }
      case "login": {
        const value = takeCredentials(request.key);
        if (!value || value instanceof FormData) return { error: requestError(400) };
        return { data: await startSession(value.phone, value.password) };
      }
      case "register": {
        const value = takeCredentials(request.key);
        if (!(value instanceof FormData)) return { error: requestError(400) };
        return { data: await createAccount(value) };
      }
    }
  } catch {
    return { error: requestError("NETWORK") };
  }
};

export const baseApi = createApi({
  reducerPath: "storeApi", baseQuery, tagTypes: ["Dashboard", "Cart"], endpoints: () => ({}),
});
