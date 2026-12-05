import ClientPage from "./ClientPage";
import { INITIAL_CLIENTS } from "@/lib/seed-data";

export function generateStaticParams() {
  return INITIAL_CLIENTS.map((item) => ({ id: item.id }));
}

export default function Page() {
  return <ClientPage />;
}
