import { QueryClient } from "@tanstack/react-query";

export const nativeQueryKeys = {
  status: ["native", "status"] as const,
  evidence: ["native", "evidence"] as const,
};

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      staleTime: Infinity,
    },
    mutations: { retry: false },
  },
});
