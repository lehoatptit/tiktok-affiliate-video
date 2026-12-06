import BatchForm from "@/components/BatchForm";
import PageHeader from "@/components/PageHeader";
import { config } from "@/lib/config";
import { listCharacters } from "@/lib/db";

export const dynamic = "force-dynamic";

export default function BatchPage() {
  const characters = listCharacters().map((c) => ({ id: c.id, name: c.name }));
  return (
    <>
      <PageHeader title="Tạo hàng loạt" sub="Dán nhiều prompt, mỗi dòng thành một video, tất cả chạy song song" />
      <div className="container">
        <BatchForm characters={characters} ready={config.videoProvider === "fal" && !!config.falKey} />
      </div>
    </>
  );
}
