import { notFound } from "next/navigation";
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
      <p><a href="/">&larr; Danh sách video</a></p>
      <ProjectView initial={project} accounts={accounts} />
    </>
  );
}
