"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CAMERAS, STYLES } from "@/lib/presets";
import PresetTiles from "./PresetTiles";
import Icon from "./Icon";

export interface WizardDefaults {
  product_name?: string;
  product_info?: string;
  prompt?: string;
}

const STEPS = ["Sản phẩm & ảnh", "Phong cách", "Phiên bản & tạo"];
const ACCEPT = ["image/jpeg", "image/png", "image/webp"];

export default function ProductWizard({ defaults = {}, ready }: { defaults?: WizardDefaults; ready: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(defaults.product_name ?? "");
  const [info, setInfo] = useState(defaults.product_info ?? "");
  const [prompt, setPrompt] = useState(defaults.prompt ?? "");
  const [files, setFiles] = useState<File[]>([]);
  const [drag, setDrag] = useState(false);
  const [style, setStyle] = useState("");
  const [camera, setCamera] = useState("");
  const [variants, setVariants] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  function addFiles(list: FileList | null) {
    const picked = Array.from(list ?? []).filter((f) => ACCEPT.includes(f.type));
    setFiles((cur) => [...cur, ...picked].slice(0, 9));
  }

  const step1Ok = name.trim().length > 0 && files.length > 0;

  async function submit() {
    setBusy(true);
    setError("");
    const fd = new FormData();
    fd.set("product_name", name);
    fd.set("product_info", info);
    fd.set("prompt", prompt);
    fd.set("style", style);
    fd.set("camera", camera);
    fd.set("variants", String(variants));
    files.forEach((f) => fd.append("images", f));
    try {
      const res = await fetch("/api/projects", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `Lỗi ${res.status}`);
      router.push(data.batch_id ? `/batches/${data.batch_id}` : `/projects/${data.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  const label = (list: typeof STYLES, id: string) => list.find((p) => p.id === id)?.label ?? "";

  return (
    <>
      <div className="steps">
        {STEPS.map((s, i) => (
          <div
            key={s}
            className={`step${i === step ? " on" : ""}${i < step ? " done" : ""}`}
            onClick={() => (i === 0 || step1Ok) && setStep(i)}
          >
            <span className="n">{i < step ? "✓" : i + 1}</span>
            {s}
          </div>
        ))}
      </div>

      {step === 0 && (
        <div className="grid-2">
          <div className="card">
            <h2>Ảnh sản phẩm</h2>
            <div
              className={`dropzone${drag ? " drag" : ""}`}
              onClick={() => input.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                addFiles(e.dataTransfer.files);
              }}
            >
              <Icon name="plus" size={28} />
              <div style={{ marginTop: 8 }}>
                <b>Kéo thả ảnh vào đây</b> hoặc bấm để chọn
              </div>
              <div className="hint">1 đến 9 ảnh JPG, PNG, WebP. Ảnh rõ, nền sạch giúp AI giữ đúng sản phẩm.</div>
              <input
                ref={input}
                type="file"
                accept={ACCEPT.join(",")}
                multiple
                hidden
                onChange={(e) => {
                  addFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>
            {files.length > 0 && (
              <div className="thumbs" style={{ marginTop: 14 }}>
                {files.map((f, i) => (
                  <div key={i} style={{ position: "relative" }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={URL.createObjectURL(f)} alt="" />
                    <button
                      type="button"
                      className="ghost"
                      title="Bỏ ảnh"
                      style={{ position: "absolute", top: 2, right: 2, padding: "0 6px", background: "#000a", color: "#fff" }}
                      onClick={() => setFiles(files.filter((_, j) => j !== i))}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="card">
            <h2>Thông tin sản phẩm</h2>
            <label htmlFor="name">Tên sản phẩm *</label>
            <input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Bình giữ nhiệt inox 500ml" />
            <label htmlFor="info">Mô tả, điểm nổi bật</label>
            <textarea
              id="info"
              value={info}
              onChange={(e) => setInfo(e.target.value)}
              placeholder="Chất liệu, kích thước, công dụng. AI chỉ nói những gì có ở đây và trong ảnh."
            />
            <label htmlFor="prompt">Ý tưởng / góc tiếp cận</label>
            <textarea
              id="prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="VD: review vui vẻ cho dân văn phòng, nhấn mạnh giữ nóng 12 tiếng"
            />
            <div className="row">
              <span className="spacer" />
              <button type="button" disabled={!step1Ok} onClick={() => setStep(1)}>
                Tiếp tục →
              </button>
            </div>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="card">
          <h2>Phong cách hình ảnh</h2>
          <PresetTiles list={STYLES} value={style} onChange={setStyle} swatch />
          <h2 style={{ marginTop: 24 }}>Chuyển động máy quay</h2>
          <PresetTiles list={CAMERAS} value={camera} onChange={setCamera} />
          <div className="row">
            <button type="button" className="secondary" onClick={() => setStep(0)}>
              ← Quay lại
            </button>
            <span className="spacer" />
            <button type="button" onClick={() => setStep(2)}>
              Tiếp tục →
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="grid-2">
          <div className="card">
            <h2>Số phiên bản</h2>
            <p className="hint">Mỗi phiên bản có câu mở đầu và góc tiếp cận khác nhau để thử A/B trên TikTok.</p>
            <div className="tiles" style={{ marginTop: 12 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button type="button" key={n} className={`tile${variants === n ? " on" : ""}`} onClick={() => setVariants(n)}>
                  <span style={{ fontSize: 22 }}>{n}</span>
                  <small>{n === 1 ? "video" : "phiên bản"}</small>
                </button>
              ))}
            </div>
          </div>
          <div className="card">
            <h2>Tóm tắt</h2>
            <div className="summary">
              <div>
                <span>Sản phẩm</span>
                <b>{name}</b>
              </div>
              <div>
                <span>Ảnh</span>
                <b>{files.length}</b>
              </div>
              <div>
                <span>Phong cách</span>
                <b>{label(STYLES, style)}</b>
              </div>
              <div>
                <span>Máy quay</span>
                <b>{label(CAMERAS, camera)}</b>
              </div>
              <div>
                <span>Số video</span>
                <b>{variants}</b>
              </div>
              <div>
                <span>Chế độ</span>
                <b>{ready ? "AI thật" : "Thử nghiệm"}</b>
              </div>
            </div>
            <div className="row">
              <button type="button" className="secondary" onClick={() => setStep(1)}>
                ← Quay lại
              </button>
              <span className="spacer" />
              <button type="button" className="big" disabled={busy} onClick={submit}>
                <Icon name="bolt" size={18} /> {busy ? "Đang gửi..." : "Tạo video"}
              </button>
            </div>
            {error && <p className="error">{error}</p>}
          </div>
        </div>
      )}
    </>
  );
}
