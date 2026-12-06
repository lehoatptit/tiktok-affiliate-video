import type { CostReport, QcReport } from "@/lib/types";

const LEVEL = { pass: "Đạt", warn: "Cảnh báo", fail: "Không đạt" } as const;
const CLASS = { pass: "done", warn: "working", fail: "failed" } as const;

export function QcBadge({ qc }: { qc: QcReport | null }) {
  if (!qc) return null;
  return <span className={`badge ${CLASS[qc.level]}`}>QC: {LEVEL[qc.level]}</span>;
}

export function QcPanel({ qc }: { qc: QcReport | null }) {
  if (!qc) return null;
  return (
    <>
      <h2 style={{ marginTop: 20 }}>
        Kiểm tra chất lượng <QcBadge qc={qc} />
      </h2>
      <ul className="list">
        {qc.checks.map((c) => (
          <li key={c.name}>
            <span>
              {c.name}: <span className="muted">{c.detail}</span>
            </span>
            <span className={`badge ${CLASS[c.level]}`}>{LEVEL[c.level]}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

export function formatUsd(n: number): string {
  return `$${n < 1 ? n.toFixed(3) : n.toFixed(2)}`;
}

export function CostLine({ cost }: { cost: CostReport | null }) {
  if (!cost || cost.total === 0) return null;
  return (
    <p className="muted">
      Chi phí ước tính: <b>{formatUsd(cost.total)}</b> (kịch bản {formatUsd(cost.claude)}, video {formatUsd(cost.video)}, giọng{" "}
      {formatUsd(cost.tts)})
    </p>
  );
}
