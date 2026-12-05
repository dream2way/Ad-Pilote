import ClientPage from "./ClientPage";
import { INITIAL_ADS } from "@/lib/seed-data";

export function generateStaticParams() {
  return INITIAL_ADS.map((item) => ({ id: item.id }));
}

export default function Page() {
  return <ClientPage />;
}
