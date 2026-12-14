import { configureStore } from "@reduxjs/toolkit";
import { authReducer } from "@/features/auth/state";
import { guestCartReducer } from "@/features/cart/state";
import { baseApi } from "@/infrastructure/api/base-api";

export const makeStore = () => configureStore({
  reducer: { auth: authReducer, guestCart: guestCartReducer, [baseApi.reducerPath]: baseApi.reducer },
  middleware: getDefault => getDefault().concat(baseApi.middleware),
});
export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
