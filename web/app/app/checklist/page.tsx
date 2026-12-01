import type { Metadata } from "next";
import ChecklistPage from "./checklist-page";

export const metadata: Metadata = { title: "Checklist – Edge" };

export default function Page() {
  return <ChecklistPage />;
}
