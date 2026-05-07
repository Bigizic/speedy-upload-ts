import {
  uploadMultipleChunked,
  UploadInterruptedError,
  type UploadProgressEvent,
  type UploadResumeSnapshot,
} from "./lib/upload-engine";

const uploadUrl = "/api/upload";

export function mountSpeedyDemo(root: HTMLElement): void {
  const parsed = Number(import.meta.env.VITE_CHUNK_SIZE_BYTES ?? 524288);
  const chunkSizeBytes = Number.isFinite(parsed) && parsed >= 1024 ? parsed : 524288;

  root.className =
    "rounded-3xl border border-slate-800 bg-gradient-to-b from-slate-900/80 to-slate-950 p-6 shadow-2xl shadow-black/40 lg:p-10";

  root.innerHTML = `
    <div class="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
      <div class="max-w-xl">
        <h3 class="text-xl font-semibold text-white">Multi-file upload</h3>
        <p class="mt-2 text-sm text-slate-400">
          Chunk size from env:
          <code class="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-emerald-300">VITE_CHUNK_SIZE_BYTES=${chunkSizeBytes}</code>
          bytes. Going offline mid-upload keeps chunks on the server — use <strong class="text-slate-200">Retry</strong> with the same file selection.
        </p>
      </div>
      <div class="flex flex-wrap gap-3">
        <label class="cursor-pointer rounded-full border border-slate-600 bg-slate-800/80 px-5 py-2.5 text-sm font-semibold text-white hover:border-emerald-500/50">
          Choose files
          <input id="su-files" type="file" multiple class="hidden" />
        </label>
        <button id="su-upload" type="button" disabled
          class="rounded-full bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40">
          Start upload
        </button>
      </div>
    </div>

    <div id="su-retry-panel" class="mt-6 hidden rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-4">
      <p class="text-sm font-medium text-amber-100">Upload paused or network dropped</p>
      <p class="mt-2 text-xs leading-relaxed text-amber-200/90">
        Already-sent chunks stay on the server. Keep the same files selected (don’t clear the picker), then retry — missing chunks are uploaded next.
      </p>
      <button id="su-retry" type="button"
        class="mt-4 rounded-full bg-amber-400 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-300">
        Retry upload
      </button>
    </div>

    <div id="su-overall-wrap" class="mt-8 hidden">
      <div class="mb-2 flex justify-between text-xs font-medium text-slate-400">
        <span>Overall</span>
        <span id="su-overall-label">0%</span>
      </div>
      <div class="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
        <div id="su-overall-bar" class="h-full w-0 rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-[width] duration-150"></div>
      </div>
    </div>

    <div id="su-file-list" class="mt-8 space-y-4"></div>
    <p id="su-status" class="mt-6 text-center text-sm text-slate-500"></p>
  `;

  const input = root.querySelector<HTMLInputElement>("#su-files")!;
  const btn = root.querySelector<HTMLButtonElement>("#su-upload")!;
  const retryBtn = root.querySelector<HTMLButtonElement>("#su-retry")!;
  const retryPanel = root.querySelector<HTMLElement>("#su-retry-panel")!;
  const listEl = root.querySelector<HTMLElement>("#su-file-list")!;
  const overallWrap = root.querySelector<HTMLElement>("#su-overall-wrap")!;
  const overallBar = root.querySelector<HTMLElement>("#su-overall-bar")!;
  const overallLabel = root.querySelector<HTMLElement>("#su-overall-label")!;
  const statusEl = root.querySelector<HTMLElement>("#su-status")!;

  let selected: File[] = [];
  let resumeSnapshot: UploadResumeSnapshot | null = null;

  function syncProgress(e: UploadProgressEvent): void {
    overallLabel.textContent = `${Math.round(e.overallPercent)}%`;
    overallBar.style.width = `${Math.round(e.overallPercent)}%`;
    listEl.innerHTML = "";
    for (const f of e.files) {
      listEl.appendChild(buildFileRow(f));
    }
  }

  async function runUpload(resume: UploadResumeSnapshot | undefined): Promise<void> {
    await uploadMultipleChunked({
      uploadUrl,
      chunkSizeBytes,
      files: selected,
      resume,
      onProgress: syncProgress,
    });
  }

  input.addEventListener("change", () => {
    selected = Array.from(input.files ?? []);
    btn.disabled = selected.length === 0;
    resumeSnapshot = null;
    retryPanel.classList.add("hidden");
    statusEl.textContent =
      selected.length === 0
        ? ""
        : `${selected.length} file(s) · ${formatBytes(
            selected.reduce((s, f) => s + f.size, 0)
          )}`;
    renderPlaceholders(listEl, selected);
  });

  btn.addEventListener("click", async () => {
    if (selected.length === 0) return;
    btn.disabled = true;
    retryBtn.disabled = true;
    input.disabled = true;
    overallWrap.classList.remove("hidden");
    retryPanel.classList.add("hidden");
    statusEl.textContent = "Uploading…";
    resumeSnapshot = null;

    try {
      await runUpload(undefined);
      statusEl.textContent = "All files uploaded.";
      resumeSnapshot = null;
      window.alert("All uploads finished.");
    } catch (e) {
      if (e instanceof UploadInterruptedError) {
        resumeSnapshot = e.snapshot;
        statusEl.textContent =
          "Interrupted — you can retry without re-uploading finished chunks.";
        retryPanel.classList.remove("hidden");
      } else {
        statusEl.textContent = "Upload failed.";
        window.alert("Upload failed.");
      }
    } finally {
      btn.disabled = false;
      retryBtn.disabled = false;
      input.disabled = false;
    }
  });

  retryBtn.addEventListener("click", async () => {
    if (selected.length === 0 || !resumeSnapshot) {
      window.alert("Select the same files again, then retry.");
      return;
    }
    btn.disabled = true;
    retryBtn.disabled = true;
    input.disabled = true;
    overallWrap.classList.remove("hidden");
    retryPanel.classList.add("hidden");
    statusEl.textContent = "Resuming upload…";

    try {
      await runUpload(resumeSnapshot);
      statusEl.textContent = "All files uploaded.";
      resumeSnapshot = null;
      window.alert("All uploads finished.");
    } catch (e) {
      if (e instanceof UploadInterruptedError) {
        resumeSnapshot = e.snapshot;
        statusEl.textContent =
          "Still interrupted — retry again when you’re back online.";
        retryPanel.classList.remove("hidden");
      } else {
        statusEl.textContent = "Upload failed.";
        window.alert("Upload failed.");
      }
    } finally {
      btn.disabled = false;
      retryBtn.disabled = false;
      input.disabled = false;
    }
  });
}

function renderPlaceholders(container: HTMLElement, files: File[]): void {
  container.innerHTML = "";
  for (const file of files) {
    container.appendChild(
      buildFileRow({
        id: crypto.randomUUID(),
        name: file.name,
        size: file.size,
        percent: 0,
        phase: "queued",
      })
    );
  }
}

function buildFileRow(f: {
  id: string;
  name: string;
  size: number;
  percent: number;
  phase: string;
}): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className =
    "rounded-2xl border border-slate-800 bg-slate-900/50 p-4";
  wrap.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="min-w-0 flex-1">
        <p class="truncate text-sm font-medium text-white" title="${escapeAttr(f.name)}">${escapeHtml(f.name)}</p>
        <p class="text-xs text-slate-500">${formatBytes(f.size)} · <span data-phase class="capitalize">${escapeHtml(f.phase)}</span></p>
      </div>
      <span data-pct class="text-sm font-semibold tabular-nums text-emerald-400">${Math.round(f.percent)}%</span>
    </div>
    <div class="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
      <div data-bar class="h-full w-0 rounded-full bg-emerald-500 transition-[width] duration-150"></div>
    </div>
  `;
  const bar = wrap.querySelector<HTMLElement>("[data-bar]")!;
  bar.style.width = `${Math.round(f.percent)}%`;
  return wrap;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(s: string): string {
  return escapeHtml(s).replace(/'/g, "&#39;");
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}
