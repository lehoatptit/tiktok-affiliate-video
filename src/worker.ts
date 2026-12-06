import { claimNextProject, requeueStale } from "./lib/db";
import { runPipeline } from "./lib/pipeline";

const POLL_MS = 2000;
let stopping = false;

async function main() {
  const n = requeueStale();
  if (n) console.log(`[worker] đưa lại ${n} job đang dở vào hàng đợi`);
  console.log("[worker] đang chờ job...");
  while (!stopping) {
    const project = claimNextProject();
    if (!project) {
      await new Promise((r) => setTimeout(r, POLL_MS));
      continue;
    }
    console.log(`[worker] bắt đầu ${project.id} (${project.product_name})`);
    const started = Date.now();
    try {
      await runPipeline(project.id);
      console.log(`[worker] xong ${project.id} sau ${((Date.now() - started) / 1000).toFixed(0)}s`);
    } catch (err) {
      console.error(`[worker] lỗi ${project.id}:`, err);
    }
  }
}

for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.on(sig, () => {
    console.log("[worker] dừng sau job hiện tại");
    stopping = true;
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
