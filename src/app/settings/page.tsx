import PageHeader from "@/components/PageHeader";
import SettingsForm from "@/components/SettingsForm";
import { SETTING_DEFS, settingsForUi } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Cài đặt" sub="API key, mô hình, giọng đọc và chi phí. Không cần sửa file .env." />
      <div className="container" style={{ maxWidth: 980 }}>
        <SettingsForm defs={SETTING_DEFS} initial={settingsForUi()} />
      </div>
    </>
  );
}
