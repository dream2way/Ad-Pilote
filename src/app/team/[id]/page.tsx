import ClientPage from "./ClientPage";
import { INITIAL_TEAM } from "@/lib/seed-data";

export function generateStaticParams() {
  return INITIAL_TEAM.length > 0
    ? INITIAL_TEAM.map((item) => ({ id: item.id }))
    : [{ id: "default" }];
}

export default function Page() {
  return <ClientPage />;
}
