import ClientPage from "./ClientPage";
import { INITIAL_AUTOMATION_RULES } from "@/lib/seed-data";

export function generateStaticParams() {
  return INITIAL_AUTOMATION_RULES.length > 0
    ? INITIAL_AUTOMATION_RULES.map((item) => ({ id: item.id }))
    : [{ id: "default" }];
}

export default function Page() {
  return <ClientPage />;
}
