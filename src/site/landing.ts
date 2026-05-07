/** SpeedyUpload marketing shell — layout inspired by chunked upload documentation sites. */

export function renderLanding(root: HTMLElement): void {
  root.className = "min-h-screen bg-[#0b1220]";

  root.innerHTML = `
    <header class="sticky top-0 z-40 border-b border-slate-800/80 bg-[#0b1220]/90 backdrop-blur">
      <div class="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 lg:px-8">
        <a href="#" class="flex items-center gap-2 text-lg font-semibold tracking-tight text-white">
          <span class="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 ring-1 ring-emerald-400/40">
            <svg class="h-5 w-5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 4v16M8 8l4-4 4 4M8 16l4 4 4-4"/>
            </svg>
          </span>
          SpeedyUpload
        </a>
        <nav class="hidden items-center gap-6 text-sm font-medium text-slate-300 md:flex">
          <a class="hover:text-white" href="#how">How it works</a>
          <a class="hover:text-white" href="#concepts">Concepts</a>
          <a class="hover:text-white" href="#demo">Live demo</a>
          <a class="hover:text-white" href="#links">Guides</a>
        </nav>
        <a href="#demo" class="rounded-full bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 shadow hover:bg-emerald-400">
          Try upload
        </a>
      </div>
    </header>

    <main>
      <section class="relative overflow-hidden border-b border-slate-800/80">
        <div class="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(52,211,153,0.18),_transparent_55%)]"></div>
        <div class="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,_transparent,_#0b1220)]"></div>
        <div class="relative mx-auto max-w-6xl px-4 pb-20 pt-16 text-center lg:px-8 lg:pb-28 lg:pt-24">
          <p class="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            Multi-file · chunked · progress-aware
          </p>
          <h1 class="mx-auto max-w-4xl text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
            Chunked uploads for many files at once
          </h1>
          <p class="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-400">
            SpeedyUpload splits each selected file into configurable byte chunks, uploads them over HTTP with live progress per file and overall weighting — similar in spirit to libraries like
            <a class="text-emerald-400 underline decoration-emerald-500/40 underline-offset-4 hover:text-emerald-300" href="https://www.resumablejs.com/" target="_blank" rel="noreferrer">Resumable.js</a>,
            tuned for this demo backend.
          </p>
          <div class="mt-10 flex flex-wrap items-center justify-center gap-4">
            <a href="#demo" class="rounded-full bg-emerald-500 px-6 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-400">
              Open live demo
            </a>
            <a href="#how" class="rounded-full border border-slate-700 px-6 py-3 text-sm font-semibold text-slate-200 hover:border-slate-500 hover:text-white">
              See pipeline
            </a>
          </div>
        </div>
      </section>

      <section class="border-b border-slate-800/80 bg-[#0d1424] py-12">
        <div class="mx-auto max-w-6xl px-4 lg:px-8">
          <p class="text-center text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Pipeline</p>
          <div class="mt-8 grid gap-3 sm:grid-cols-5">
            ${pipelineCard("QUEUED", "Files staged", "border-violet-500/40 bg-violet-500/10 text-violet-200")}
            ${pipelineCard("CHUNKING", "Byte slices", "border-sky-500/40 bg-sky-500/10 text-sky-200")}
            ${pipelineCard("UPLOADING", "XHR + progress", "border-emerald-500/40 bg-emerald-500/10 text-emerald-200")}
            ${pipelineCard("RETRY", "Resume-ready*", "border-amber-500/40 bg-amber-500/10 text-amber-200")}
            ${pipelineCard("COMPLETE", "Merged file", "border-fuchsia-500/40 bg-fuchsia-500/10 text-fuchsia-200")}
          </div>
          <p class="mt-4 text-center text-xs text-slate-500">*Retry/resume policy is yours to add server-side; chunks here are independent POSTs.</p>
        </div>
      </section>

      <section id="how" class="scroll-mt-24 border-b border-slate-800/80 py-20">
        <div class="mx-auto max-w-6xl px-4 lg:px-8">
          <h2 class="text-center text-3xl font-bold text-white">From selection to complete</h2>
          <p class="mx-auto mt-4 max-w-2xl text-center text-slate-400">
            Same mental model as resilient chunked stacks: many small requests beat one giant failure domain.
          </p>
          <div class="mt-14 grid gap-8 md:grid-cols-2 lg:grid-cols-4">
            ${stepCard("1 · Slice", "Each file is split with File.slice() using your configured chunk size.")}
            ${stepCard("2 · Upload", "Chunks POST as multipart parts with session id + chunk index.")}
            ${stepCard("3 · Track", "Per-file plus overall progress updates from xhr.upload.")}
            ${stepCard("4 · Finish", "Server concatenates parts into uploads/ when you call finish.")}
          </div>
        </div>
      </section>

      <section id="concepts" class="scroll-mt-24 border-b border-slate-800/80 bg-[#0d1424] py-20">
        <div class="mx-auto max-w-6xl px-4 lg:px-8">
          <h2 class="text-3xl font-bold text-white">Why chunked uploads</h2>
          <div class="mt-8 grid gap-10 lg:grid-cols-2 lg:gap-16">
            <div class="space-y-4 text-slate-400 leading-relaxed">
              <p>
                Traditional uploads send the whole payload in one HTTP request. That fails badly on flaky networks and times out behind proxies.
              </p>
              <p>
                SpeedyUpload keeps each chunk small enough to retry cheaply. Multi-file mode sequences files and blends progress so users see every asset moving.
              </p>
            </div>
            <ul class="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/40 p-6 text-sm text-slate-300">
              <li class="flex gap-3"><span class="mt-1 h-2 w-2 shrink-0 rounded-full bg-emerald-400"></span> Independent chunk requests reduce blast radius.</li>
              <li class="flex gap-3"><span class="mt-1 h-2 w-2 shrink-0 rounded-full bg-emerald-400"></span> Parallel-ready backend contract (session + index).</li>
              <li class="flex gap-3"><span class="mt-1 h-2 w-2 shrink-0 rounded-full bg-emerald-400"></span> Works with FastAPI + disk assembly for demos.</li>
            </ul>
          </div>
        </div>
      </section>

      <section id="demo" class="scroll-mt-24 py-20">
        <div class="mx-auto max-w-6xl px-4 lg:px-8">
          <div class="text-center">
            <h2 class="text-3xl font-bold text-white">Live demo</h2>
            <p class="mx-auto mt-3 max-w-xl text-slate-400">
              Select multiple files. Upload runs chunked requests to this repo’s Python API (<code class="rounded bg-slate-800 px-1.5 py-0.5 text-xs text-emerald-300">/api/upload/chunk/*</code>).
            </p>
          </div>
          <div id="speedy-demo-root" class="mt-10"></div>
        </div>
      </section>

      <section id="links" class="scroll-mt-24 border-t border-slate-800/80 bg-[#0d1424] py-20">
        <div class="mx-auto max-w-6xl px-4 lg:px-8">
          <h2 class="text-center text-3xl font-bold text-white">Where to read next</h2>
          <div class="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            ${linkCard("MDN: File.slice", "https://developer.mozilla.org/en-US/docs/Web/API/Blob/slice")}
            ${linkCard("MDN: xhr.upload", "https://developer.mozilla.org/en-US/docs/Web/API/XMLHttpRequest/upload")}
            ${linkCard("Resumable.js docs", "https://www.resumablejs.com/")}
            ${linkCard("FastAPI files", "https://fastapi.tiangolo.com/tutorial/request-files/")}
            ${linkCard("tus protocol", "https://tus.io/")}
            ${linkCard("This repo API", "#demo")}
          </div>
        </div>
      </section>
    </main>

    <footer class="border-t border-slate-800/80 py-10 text-center text-xs text-slate-500">
      <p>SpeedyUpload — demo UI. Not affiliated with Resumable.js; layout and messaging echo common chunked-upload documentation patterns.</p>
    </footer>
  `;
}

function pipelineCard(title: string, sub: string, cls: string): string {
  return `
    <div class="rounded-xl border ${cls} px-4 py-5 text-center">
      <p class="text-[11px] font-bold uppercase tracking-widest opacity-90">${title}</p>
      <p class="mt-2 text-xs text-slate-300">${sub}</p>
    </div>
  `;
}

function stepCard(title: string, body: string): string {
  return `
    <div class="rounded-2xl border border-slate-800 bg-slate-900/30 p-6">
      <h3 class="text-lg font-semibold text-white">${title}</h3>
      <p class="mt-3 text-sm leading-relaxed text-slate-400">${body}</p>
    </div>
  `;
}

function linkCard(title: string, href: string): string {
  return `
    <a href="${href}" class="block rounded-xl border border-slate-800 bg-slate-900/40 p-5 transition hover:border-emerald-500/40 hover:bg-slate-900/70">
      <span class="font-medium text-emerald-400">${title}</span>
      <span class="mt-1 block truncate text-xs text-slate-500">${href}</span>
    </a>
  `;
}
