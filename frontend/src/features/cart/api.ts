import { baseApi } from "@/infrastructure/api/base-api";

const cartApi = baseApi.injectEndpoints({
  endpoints: builder => ({
    cartQuantity: builder.query<number, number>({
      query: () => ({ url: "/cart-quantity" }),
      providesTags: ["Cart"],
    }),
    saveCartLine: builder.mutation<null, { id: number; quantity: number; key: string }>({
      query: args => ({ operation: "cart", ...args }),
      invalidatesTags: (_, error) => error ? [] : ["Cart"],
    }),
    changeCartLine: builder.mutation<null, { id: number; quantity?: number }>({
      query: args => ({ operation: "changeCart", ...args }),
      invalidatesTags: (_, error) => error ? [] : ["Cart"],
    }),
  }),
});
export const { useCartQuantityQuery, useSaveCartLineMutation, useChangeCartLineMutation } = cartApi;
