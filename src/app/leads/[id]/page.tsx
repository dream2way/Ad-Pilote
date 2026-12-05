import ClientPage from "./ClientPage";
import { INITIAL_LEADS } from "@/lib/seed-data";

export function generateStaticParams() {
  return INITIAL_LEADS.map((item) => ({ id: item.id }));
}

export default function Page() {
  return <ClientPage />;
}
