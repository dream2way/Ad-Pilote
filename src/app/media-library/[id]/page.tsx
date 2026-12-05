import ClientPage from "./ClientPage";
import { INITIAL_MEDIA_ASSETS } from "@/lib/seed-data";

export function generateStaticParams() {
  return INITIAL_MEDIA_ASSETS.map((item) => ({ id: item.id }));
}

export default function Page() {
  return <ClientPage />;
}
