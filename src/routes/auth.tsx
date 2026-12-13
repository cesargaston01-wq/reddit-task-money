import { createFileRoute, Outlet } from "@tanstack/react-router";

// The login form belongs to the index, never around recovery/confirmation pages.
export const Route = createFileRoute("/auth")({ component: () => <Outlet /> });
