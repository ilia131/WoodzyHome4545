import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export type GuestLine = { id: number; title: string; slug: string; quantity: number; unitPriceToman?: number; key?: string; image?: string };
const cart = createSlice({
  name: "guestCart", initialState: { ready: false, lines: [] as GuestLine[] },
  reducers: {
    restore(state, action: PayloadAction<GuestLine[]>) { state.lines = action.payload; state.ready = true; },
    setLine(state, { payload }: PayloadAction<GuestLine>) {
      const index = state.lines.findIndex(line => line.id === payload.id);
      if (index >= 0) state.lines[index] = payload;
      else state.lines.push(payload);
    },
    removeLine(state, { payload }: PayloadAction<number>) {
      state.lines = state.lines.filter(line => line.id !== payload);
    },
  },
});
export const { restore, setLine, removeLine } = cart.actions;
export const guestCartReducer = cart.reducer;
