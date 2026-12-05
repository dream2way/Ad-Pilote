import ClientPage from "./ClientPage";
import { INITIAL_AD_ACCOUNTS } from "@/lib/seed-data";

export function generateStaticParams() {
  return INITIAL_AD_ACCOUNTS.map((item) => ({ id: item.id }));
}

export default function Page() {
  return <ClientPage />;
}
