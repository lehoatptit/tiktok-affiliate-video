import NewProjectForm from "@/components/NewProjectForm";
import { listProjects } from "@/lib/db";
import { STATUS_LABEL, statusClass } from "@/lib/status";

export const dynamic = "force-dynamic";

export default function Home() {
  const projects = listProjects();
  return (
    <div className="grid">
      <NewProjectForm />
      <section className="card">
        <h2>Video đã tạo</h2>
        {projects.length === 0 ? (
          <p className="muted">Chưa có video nào.</p>
        ) : (
          <ul className="list">
            {projects.map((p) => (
              <li key={p.id}>
                <div>
                  <a href={`/projects/${p.id}`}>{p.product_name}</a>
                  <div className="muted">{new Date(p.created_at).toLocaleString("vi-VN")}</div>
                </div>
                <span className={`badge ${statusClass(p.status)}`}>{STATUS_LABEL[p.status]}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
