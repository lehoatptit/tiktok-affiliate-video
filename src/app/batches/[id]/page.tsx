import { notFound } from "next/navigation";
import BatchView from "@/components/BatchView";
import PageHeader from "@/components/PageHeader";
import { listBatch } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function BatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const items = listBatch(id);
  if (!items.length) notFound();
  return (
    <>
      <PageHeader title="Loạt video" sub={`${items.length} video, chạy song song`}>
        <a className="button secondary" href="/library">&larr; Thư viện</a>
      </PageHeader>
      <div className="container">
        <BatchView batchId={id} initial={items} />
      </div>
    </>
  );
}
