import { describe, expect, it } from "vitest";
import { nativeQueryKeys, queryClient } from "./queryClient";

describe("TanStack Query no IPC local", () => {
  it("não repete nem refaz consultas implicitamente", () => {
    const defaults = queryClient.getDefaultOptions();
    expect(defaults.queries?.retry).toBe(false);
    expect(defaults.queries?.staleTime).toBe(Infinity);
    expect(defaults.queries?.refetchOnWindowFocus).toBe(false);
    expect(defaults.queries?.refetchOnReconnect).toBe(false);
    expect(defaults.mutations?.retry).toBe(false);
    expect(nativeQueryKeys.status).not.toEqual(nativeQueryKeys.evidence);
  });
});
