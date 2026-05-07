/** Chunked multi-file uploader with resume (skip chunks already on server). */

export type FilePhase = "queued" | "uploading" | "done" | "error";

export interface FileUploadState {
  id: string;
  name: string;
  size: number;
  percent: number;
  phase: FilePhase;
}

export interface UploadProgressEvent {
  overallPercent: number;
  files: FileUploadState[];
}

/** Persisted across Retry — aligns with `files` array indices. */
export interface UploadResumeSnapshot {
  perFile: Array<{
    sessionId: string | null;
    totalChunks: number;
    uploadedIndices: number[];
    finishedOnServer: boolean;
  }>;
}

export class UploadInterruptedError extends Error {
  readonly snapshot: UploadResumeSnapshot;

  constructor(message: string, snapshot: UploadResumeSnapshot) {
    super(message);
    this.name = "UploadInterruptedError";
    this.snapshot = snapshot;
  }
}

export interface ChunkedMultiUploadOptions {
  uploadUrl: string;
  chunkSizeBytes: number;
  files: File[];
  onProgress: (e: UploadProgressEvent) => void;
  /** Continue after offline/error — must use same `File[]` order as original attempt. */
  resume?: UploadResumeSnapshot;
}

interface InternalSlot {
  sessionId: string | null;
  totalChunks: number;
  uploadedIndices: Set<number>;
  finishedOnServer: boolean;
}

function joinUploadPath(uploadUrl: string, ...segments: string[]): string {
  const base = uploadUrl.replace(/\/+$/, "");
  const rest = segments
    .map((s) => s.replace(/^\/+|\/+$/g, ""))
    .filter(Boolean)
    .join("/");
  return rest ? `${base}/${rest}` : base;
}

function xhrPostFormData(
  url: string,
  formData: FormData,
  onProgress?: (loaded: number, total: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.upload.onprogress = (ev) => {
      if (onProgress && ev.lengthComputable) {
        onProgress(ev.loaded, ev.total);
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`HTTP ${xhr.status}`));
    };
    xhr.onerror = () => reject(new Error("network"));
    xhr.send(formData);
  });
}

function clampPct(n: number): number {
  return Math.max(0, Math.min(100, n));
}

function emit(
  states: FileUploadState[],
  totalBytes: number,
  onProgress: (e: UploadProgressEvent) => void
): void {
  let weighted = 0;
  for (const s of states) {
    weighted += (s.percent / 100) * s.size;
  }
  const overall =
    totalBytes > 0 ? clampPct((weighted / totalBytes) * 100) : 100;
  onProgress({ overallPercent: overall, files: states.map((x) => ({ ...x })) });
}

function filePercentFromChunks(
  file: File,
  chunkSize: number,
  uploadedIndices: Set<number>
): number {
  if (file.size <= 0) return 100;
  let bytesDone = 0;
  for (const i of uploadedIndices) {
    const start = i * chunkSize;
    const end = Math.min(start + chunkSize, file.size);
    bytesDone += end - start;
  }
  return clampPct((bytesDone / file.size) * 100);
}

function hasAllChunks(slot: InternalSlot): boolean {
  if (slot.totalChunks === 0) return true;
  for (let i = 0; i < slot.totalChunks; i++) {
    if (!slot.uploadedIndices.has(i)) return false;
  }
  return true;
}

function toSnapshot(slots: InternalSlot[]): UploadResumeSnapshot {
  return {
    perFile: slots.map((s) => ({
      sessionId: s.sessionId,
      totalChunks: s.totalChunks,
      uploadedIndices: [...s.uploadedIndices].sort((a, b) => a - b),
      finishedOnServer: s.finishedOnServer,
    })),
  };
}

function initSlots(
  files: File[],
  resume: UploadResumeSnapshot | undefined
): InternalSlot[] {
  if (!resume) {
    return files.map(() => ({
      sessionId: null,
      totalChunks: 0,
      uploadedIndices: new Set<number>(),
      finishedOnServer: false,
    }));
  }
  if (resume.perFile.length !== files.length) {
    throw new Error("resume snapshot does not match file count");
  }
  return resume.perFile.map((p) => ({
    sessionId: p.sessionId,
    totalChunks: p.totalChunks,
    uploadedIndices: new Set(p.uploadedIndices),
    finishedOnServer: p.finishedOnServer,
  }));
}

async function fetchChunkStatus(
  uploadUrl: string,
  sessionId: string
): Promise<{
  total_chunks: number;
  received_chunk_indices: number[];
} | null> {
  const url = joinUploadPath(uploadUrl, "chunk", "status", sessionId);
  const res = await fetch(url);
  if (!res.ok) return null;
  const j = (await res.json()) as {
    total_chunks: number;
    received_chunk_indices: number[];
  };
  return {
    total_chunks: j.total_chunks,
    received_chunk_indices: Array.isArray(j.received_chunk_indices)
      ? j.received_chunk_indices
      : [],
  };
}

/**
 * Upload many files sequentially; chunks already stored server-side are skipped.
 * Throws `UploadInterruptedError` with a snapshot you can pass back as `resume` after Retry.
 */
export async function uploadMultipleChunked(
  opts: ChunkedMultiUploadOptions
): Promise<void> {
  const chunkSize = Math.max(1024, Math.floor(opts.chunkSizeBytes));
  const uploadUrl = opts.uploadUrl;
  const files = opts.files;
  const totalBytes = files.reduce((s, f) => s + f.size, 0);

  const slots = initSlots(files, opts.resume);

  const states: FileUploadState[] = files.map((f) => ({
    id: crypto.randomUUID(),
    name: f.name,
    size: f.size,
    percent: 0,
    phase: "queued" as const,
  }));

  for (let i = 0; i < files.length; i++) {
    const slot = slots[i]!;
    const st = states[i]!;
    if (slot.finishedOnServer) {
      st.phase = "done";
      st.percent = 100;
    } else {
      st.percent = filePercentFromChunks(files[i]!, chunkSize, slot.uploadedIndices);
      if (st.percent > 0 || slot.sessionId) st.phase = "uploading";
    }
  }

  emit(states, totalBytes, opts.onProgress);

  const startUrl = joinUploadPath(uploadUrl, "chunk", "start");
  const partUrl = joinUploadPath(uploadUrl, "chunk", "part");
  const finishUrl = joinUploadPath(uploadUrl, "chunk", "finish");

  const fail = (): never => {
    throw new UploadInterruptedError("upload interrupted", toSnapshot(slots));
  };

  try {
    let fi = 0;
    while (fi < files.length) {
      const file = files[fi]!;
      const st = states[fi]!;
      const slot = slots[fi]!;

      if (slot.finishedOnServer) {
        st.phase = "done";
        st.percent = 100;
        emit(states, totalBytes, opts.onProgress);
        fi += 1;
        continue;
      }

      st.phase = "uploading";

      if (!slot.sessionId) {
        const startRes = await fetch(startUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            filename: file.name,
            size_bytes: file.size,
            chunk_size_bytes: chunkSize,
          }),
        });
        if (!startRes.ok) fail();

        const startJson = (await startRes.json()) as {
          session_id: string;
          total_chunks: number;
          empty?: boolean;
        };

        if (startJson.empty || startJson.total_chunks === 0) {
          slot.sessionId = startJson.session_id;
          slot.totalChunks = 0;
          slot.uploadedIndices.clear();
          slot.finishedOnServer = true;
          st.percent = 100;
          st.phase = "done";
          emit(states, totalBytes, opts.onProgress);
          fi += 1;
          continue;
        }

        slot.sessionId = startJson.session_id;
        slot.totalChunks = startJson.total_chunks;
      } else {
        const stat = await fetchChunkStatus(uploadUrl, slot.sessionId);
        if (!stat) {
          slot.sessionId = null;
          slot.totalChunks = 0;
          slot.uploadedIndices.clear();
          continue;
        }
        slot.totalChunks = stat.total_chunks;
        slot.uploadedIndices = new Set(stat.received_chunk_indices);
      }

      st.percent = filePercentFromChunks(file, chunkSize, slot.uploadedIndices);
      emit(states, totalBytes, opts.onProgress);

      const total_chunks = slot.totalChunks;
      const session_id = slot.sessionId!;

      for (let i = 0; i < total_chunks; i++) {
        if (slot.uploadedIndices.has(i)) {
          st.percent = filePercentFromChunks(file, chunkSize, slot.uploadedIndices);
          emit(states, totalBytes, opts.onProgress);
          continue;
        }

        const chunkStart = i * chunkSize;
        const end = Math.min(chunkStart + chunkSize, file.size);
        const blob = file.slice(chunkStart, end);

        const fd = new FormData();
        fd.append("session_id", session_id);
        fd.append("chunk_index", String(i));
        fd.append("total_chunks", String(total_chunks));
        fd.append("chunk", blob, `chunk-${i}`);

        try {
          await xhrPostFormData(partUrl, fd, (loaded, _t) => {
            let bytesBefore = 0;
            for (const idx of slot.uploadedIndices) {
              const s = idx * chunkSize;
              const e = Math.min(s + chunkSize, file.size);
              bytesBefore += e - s;
            }
            const chunkLen = end - chunkStart;
            const cur = Math.min(loaded, chunkLen);
            const approxBytes = bytesBefore + cur;
            st.percent = clampPct((approxBytes / Math.max(1, file.size)) * 100);
            emit(states, totalBytes, opts.onProgress);
          });
        } catch {
          fail();
        }

        slot.uploadedIndices.add(i);
        st.percent = filePercentFromChunks(file, chunkSize, slot.uploadedIndices);
        emit(states, totalBytes, opts.onProgress);
      }

      if (!hasAllChunks(slot)) {
        fail();
      }

      try {
        const finRes = await fetch(finishUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ session_id }),
        });
        if (!finRes.ok) fail();
      } catch {
        fail();
      }

      slot.finishedOnServer = true;
      st.percent = 100;
      st.phase = "done";
      emit(states, totalBytes, opts.onProgress);
      fi += 1;
    }
  } catch (e) {
    if (e instanceof UploadInterruptedError) throw e;
    throw new UploadInterruptedError(
      "upload interrupted",
      toSnapshot(slots)
    );
  }
}
