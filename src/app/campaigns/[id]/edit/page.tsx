import ClientPage from "./ClientPage";
import { INITIAL_CAMPAIGNS } from "@/lib/seed-data";

export function generateStaticParams() {
  return INITIAL_CAMPAIGNS.map((item) => ({ id: item.id }));
}

export default function Page() {
  return <ClientPage />;
}
