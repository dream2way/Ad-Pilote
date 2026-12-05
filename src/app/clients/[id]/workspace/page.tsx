import ClientPage from "./ClientPage";
import { INITIAL_CLIENTS } from "@/lib/seed-data";

export function generateStaticParams() {
  return INITIAL_CLIENTS.length > 0
    ? INITIAL_CLIENTS.map((item) => ({ id: item.id }))
    : [{ id: "default" }];
}

export default function Page() {
  return <ClientPage />;
}
