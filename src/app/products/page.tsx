import ProductBoard from "@/components/ProductBoard";
import { listProducts } from "@/lib/products";

export const dynamic = "force-dynamic";

export default function ProductsPage() {
  return <ProductBoard products={listProducts()} />;
}
