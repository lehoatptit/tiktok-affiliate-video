import { notFound } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import ProjectView from "@/components/ProjectView";
import { getProject } from "@/lib/db";
import { listAccounts } from "@/lib/tiktok";

export const dynamic = "force-dynamic";

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const project = getProject(id);
  if (!project) notFound();
  const accounts = listAccounts().map(({ open_id, display_name }) => ({ open_id, display_name }));
  return (
    <>
      <PageHeader title={project.kind === "prompt" ? "Video từ prompt" : "Video bán hàng"} sub={project.product_name}>
        <a className="button secondary" href={project.batch_id ? `/batches/${project.batch_id}` : "/library"}>
          &larr; {project.batch_id ? "Về loạt video" : "Về thư viện"}
        </a>
      </PageHeader>
      <div className="container">
        <ProjectView initial={project} accounts={accounts} />
      </div>
    </>
  );
}
