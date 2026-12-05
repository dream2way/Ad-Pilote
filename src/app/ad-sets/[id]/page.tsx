import ClientPage from "./ClientPage";
import { INITIAL_AD_SETS } from "@/lib/seed-data";

export function generateStaticParams() {
  return INITIAL_AD_SETS.length > 0
    ? INITIAL_AD_SETS.map((item) => ({ id: item.id }))
    : [{ id: "default" }];
}

export default function Page() {
  return <ClientPage />;
}
