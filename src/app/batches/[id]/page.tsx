import { notFound } from "next/navigation";
import BatchView from "@/components/BatchView";
import { listBatch } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function BatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const items = listBatch(id);
  if (!items.length) notFound();
  return (
    <>
      <p><a href="/">&larr; Danh sách video</a></p>
      <BatchView batchId={id} initial={items} />
    </>
  );
}
