import { createClient } from "@/lib/supabase/server";
import { WaitlistTable } from "@/components/growth/WaitlistTable";

const PAGE_SIZE = 100;

export default async function WaitlistPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page: pageParam } = await searchParams;
  const page = Math.max(1, Number.parseInt(pageParam ?? "1", 10) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const supabase = await createClient();
  const { data } = await supabase
    .from("waitlist")
    .select("id, email, utm, created_at")
    .order("created_at", { ascending: false })
    .range(from, to);

  return <WaitlistTable rows={data ?? []} />;
}
