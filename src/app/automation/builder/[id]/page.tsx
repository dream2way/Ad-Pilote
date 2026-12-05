import ClientPage from "./ClientPage";
import { INITIAL_AUTOMATION_RULES } from "@/lib/seed-data";

export function generateStaticParams() {
  return INITIAL_AUTOMATION_RULES.map((item) => ({ id: item.id }));
}

export default function Page() {
  return <ClientPage />;
}
