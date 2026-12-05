import ClientPage from "./ClientPage";
import { INITIAL_CAMPAIGNS } from "@/lib/seed-data";

export function generateStaticParams() {
  return INITIAL_CAMPAIGNS.length > 0
    ? INITIAL_CAMPAIGNS.map((item) => ({ id: item.id }))
    : [{ id: "default" }];
}

export default function Page() {
  return <ClientPage />;
}
