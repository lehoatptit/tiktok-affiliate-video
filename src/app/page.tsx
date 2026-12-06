import NewProjectForm, { type FormDefaults } from "@/components/NewProjectForm";
import { listProjects } from "@/lib/db";
import { getProduct } from "@/lib/products";
import { STATUS_LABEL, statusClass } from "@/lib/status";
import { QcBadge } from "@/components/QcPanel";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ product?: string }> }) {
  const { product: productId } = await searchParams;
  const projects = listProjects();
  const defaults: FormDefaults = {};
  const product = productId ? getProduct(Number(productId)) : null;
  if (product) {
    defaults.product_name = product.name;
    defaults.product_info = [
      product.category && `Danh mục: ${product.category}`,
      product.price && `Giá: ${Math.round(product.price).toLocaleString("vi-VN")}đ`,
      product.notes,
    ]
      .filter(Boolean)
      .join("\n");
    defaults.prompt = product.ai_angles[0] ?? "";
  }
  return (
    <div className="grid">
      <NewProjectForm key={productId ?? "new"} defaults={defaults} />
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
                  <div className="muted">
                    {new Date(p.created_at).toLocaleString("vi-VN")}
                    {p.batch_id && (
                      <>
                        {" · "}
                        <a href={`/batches/${p.batch_id}`}>phiên bản {p.variant}</a>
                      </>
                    )}
                  </div>
                </div>
                <span>
                  <QcBadge qc={p.qc} /> <span className={`badge ${statusClass(p.status)}`}>{STATUS_LABEL[p.status]}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
