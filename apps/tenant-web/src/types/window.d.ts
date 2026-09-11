import type { QueryClient } from "@tanstack/react-query";

declare global {
  interface Window {
    __orbitaQueryClient?: QueryClient;
  }
}

export {};
