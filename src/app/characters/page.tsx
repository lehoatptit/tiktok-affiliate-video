import Characters from "@/components/Characters";
import PageHeader from "@/components/PageHeader";
import { listCharacters } from "@/lib/db";

export const dynamic = "force-dynamic";

export default function CharactersPage() {
  const items = listCharacters().map((c) => ({ id: c.id, name: c.name, description: c.description }));
  return (
    <>
      <PageHeader title="Nhân vật" sub="Lưu gương mặt để dùng lại, giữ nhân vật nhất quán giữa các video" />
      <div className="container">
        <Characters initial={items} />
      </div>
    </>
  );
}
