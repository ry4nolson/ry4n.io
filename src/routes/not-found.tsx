import { data } from "react-router";

// anything no other route matches. the page itself is the ErrorBoundary in root.tsx,
// this just makes sure the root loader runs so it has the words from content/pages/not-found.md.
export function loader() {
  throw data("Not found", { status: 404 });
}

export function meta() {
  return [{ title: "Not found · Ryan Olson" }];
}

export default function NotFound() {
  return null;
}
