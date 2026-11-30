import { createHashHistory, createRootRoute, createRoute, createRouter, redirect } from "@tanstack/react-router";
import App from "./App";
import { validateWorkbenchSearch, type WorkbenchSearch } from "./navigation";
import type { ViewId } from "./types";

const rootRoute = createRootRoute({
  component: App,
  validateSearch: (search: Record<string, unknown>): WorkbenchSearch => validateWorkbenchSearch(search),
});

function viewRoute<const TView extends ViewId>(view: TView) {
  return createRoute({
    getParentRoute: () => rootRoute,
    path: `/${view}`,
    component: () => null,
  });
}

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  beforeLoad: () => {
    throw redirect({ to: "/timeline", replace: true });
  },
});

const routeTree = rootRoute.addChildren([
  indexRoute,
  viewRoute("overview"),
  viewRoute("evidence"),
  viewRoute("timeline"),
  viewRoute("detections"),
  viewRoute("bookmarks"),
  viewRoute("response"),
  viewRoute("reports"),
  viewRoute("audit"),
]);

export const router = createRouter({
  routeTree,
  history: createHashHistory(),
  defaultNotFoundComponent: () => null,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
