import PageHeader from "@/components/PageHeader";
import ProductWizard, { type WizardDefaults } from "@/components/ProductWizard";
import { config } from "@/lib/config";
import { getProduct } from "@/lib/products";

export const dynamic = "force-dynamic";

export default async function CreatePage({ searchParams }: { searchParams: Promise<{ product?: string }> }) {
  const { product: productId } = await searchParams;
  const defaults: WizardDefaults = {};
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
    <>
      <PageHeader title="Video bán hàng" sub="Ảnh sản phẩm thành video có lời thoại, phụ đề và nhạc nền" />
      <div className="container">
        <ProductWizard key={productId ?? "new"} defaults={defaults} ready={!!config.anthropicKey && config.videoProvider === "fal"} />
      </div>
    </>
  );
}
