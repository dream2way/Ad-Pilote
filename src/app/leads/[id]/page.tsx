import ClientPage from "./ClientPage";
import { INITIAL_LEADS } from "@/lib/seed-data";

export function generateStaticParams() {
  return INITIAL_LEADS.length > 0
    ? INITIAL_LEADS.map((item) => ({ id: item.id }))
    : [{ id: "default" }];
}

export default function Page() {
  return <ClientPage />;
}
