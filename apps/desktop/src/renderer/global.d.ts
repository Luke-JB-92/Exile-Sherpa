import type { SherpaApi } from "../shared/types";
declare global {
  interface Window {
    sherpa: SherpaApi;
  }
}
export {};
