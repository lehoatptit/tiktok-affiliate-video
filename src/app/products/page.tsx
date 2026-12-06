import PageHeader from "@/components/PageHeader";
import ProductBoard from "@/components/ProductBoard";
import { listProducts } from "@/lib/products";

export const dynamic = "force-dynamic";

export default function ProductsPage() {
  return (
    <>
      <PageHeader title="Sản phẩm & xu hướng" sub="Nhập danh sách sản phẩm, AI chấm điểm xu hướng, hoa hồng và gợi ý góc quay" />
      <div className="container">
        <ProductBoard products={listProducts()} />
      </div>
    </>
  );
}
