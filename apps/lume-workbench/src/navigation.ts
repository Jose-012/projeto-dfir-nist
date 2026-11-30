import type { ViewId } from "./types";

export const NAV_IDS: readonly ViewId[] = [
  "overview",
  "evidence",
  "timeline",
  "detections",
  "bookmarks",
  "response",
  "reports",
  "audit",
];

export interface WorkbenchSearch {
  event?: string;
}

export function isViewId(value: string): value is ViewId {
  return NAV_IDS.some((id) => id === value);
}

export function viewFromPathname(pathname: string): ViewId {
  const candidate = pathname.replace(/^\/+|\/+$/g, "");
  return isViewId(candidate) ? candidate : "timeline";
}

export function validateWorkbenchSearch(search: Record<string, unknown>): WorkbenchSearch {
  return typeof search["event"] === "string" && search["event"].length > 0 ? { event: search["event"] } : {};
}
