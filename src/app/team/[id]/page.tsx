import ClientPage from "./ClientPage";
import { INITIAL_TEAM } from "@/lib/seed-data";

export function generateStaticParams() {
  return INITIAL_TEAM.map((item) => ({ id: item.id }));
}

export default function Page() {
  return <ClientPage />;
}
