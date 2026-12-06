import Library from "@/components/Library";
import PageHeader from "@/components/PageHeader";
import { listProjects } from "@/lib/db";

export const dynamic = "force-dynamic";

const STATUSES = ["all", "done", "running", "failed"] as const;

export default async function LibraryPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const initialStatus = (STATUSES as readonly string[]).includes(status ?? "") ? (status as (typeof STATUSES)[number]) : "all";
  return (
    <>
      <PageHeader title="Thư viện" sub="Tất cả video đã tạo. Chọn nhiều video để tải ZIP, chạy lại hoặc xoá.">
        <a className="button" href="/batch">
          Tạo thêm
        </a>
      </PageHeader>
      <div className="container">
        <Library initial={listProjects(500)} initialStatus={initialStatus} />
      </div>
    </>
  );
}
