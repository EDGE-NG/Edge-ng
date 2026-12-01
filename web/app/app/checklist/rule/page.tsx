import type { Metadata } from "next";
import RuleDetail from "./rule-detail";

export const metadata: Metadata = { title: "Rule – Edge" };

/** /app/checklist/rule?id=<checklist>&key=<rule key> (Task D4). */
export default function Page() {
  return <RuleDetail />;
}
