import ClientPage from "./ClientPage";
import { INITIAL_ADS } from "@/lib/seed-data";

export function generateStaticParams() {
  return INITIAL_ADS.length > 0
    ? INITIAL_ADS.map((item) => ({ id: item.id }))
    : [{ id: "default" }];
}

export default function Page() {
  return <ClientPage />;
}
