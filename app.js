/* ==========================================================================
   The Age of AI Agents (2nd Editorial Edition) — Interactive Publishing Web App
   Author: Satya Gunampalli · Founder, G5InfoTech
   ========================================================================== */

const MASTERY_STORAGE_KEY = "ai_agents_mastery_v2";

function loadMastery() {
  try {
    return JSON.parse(localStorage.getItem(MASTERY_STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveMastery() {
  try {
    localStorage.setItem(MASTERY_STORAGE_KEY, JSON.stringify(STATE.mastery));
  } catch {
    /* ignore quota */
  }
  updateHeaderMasteryPill();
}

function getChapterProgress(chNum) {
  if (!STATE.mastery[chNum]) {
    STATE.mastery[chNum] = { scenarios: {}, diagnostics: {}, notes: {} };
  }
  return STATE.mastery[chNum];
}

function isChapterMastered(chNum) {
  const p = STATE.mastery[chNum];
  if (!p) return false;
  const answeredCount = Object.keys(p.scenarios || {}).length;
  const diagCount = Object.keys(p.diagnostics || {}).length;
  const notesCount = Object.values(p.notes || {}).filter((v) => v && v.trim().length > 10).length;
  return answeredCount >= 3 || (answeredCount >= 2 && (diagCount >= 2 || notesCount >= 1));
}

function countMasteredChapters() {
  if (!STATE.index) return 0;
  return STATE.index.chapters.filter((c) => isChapterMastered(c.chapter_number)).length;
}

function updateHeaderMasteryPill() {
  const pill = $("#header-mastery-pill");
  if (!pill || !STATE.index) return;
  const done = countMasteredChapters();
  pill.textContent = `${done} / ${STATE.index.chapters.length} Mastered`;
}

const STATE = {
  index: null,
  chapterCache: new Map(),
  mastery: loadMastery(),
  lens: localStorage.getItem("ai_agents_lens") || "balanced",
  theme: localStorage.getItem("ai_agents_theme") || "light",
  tradeoffFilter: "All",
  diagramFilter: "all",
  sourceTier: "All",
  sourceQuery: "",
  linkedinSection: "All",
  libraryTab: "pdfs",
  mediaKind: "all",
  mediaChapter: "all",
  mediaQuery: "",
  pdfFilter: "All",
  chapterResFilter: "all",
  chapterLabTab: "scenarios",
  activePersonaId: "maya-lin",
  finops: {
    employees: 1000,
    caching: true,
    routing: true,
    hibernation: true,
  },
};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showToast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add("hidden"), 2300);
}

async function copyText(text, label = "Copied to clipboard") {
  try {
    await navigator.clipboard.writeText(text);
    showToast(label);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    showToast(label);
  }
}

function downloadTextFile(filename, content) {
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ==========================================================================
   Theme & Dual-Audience Lens Management
   ========================================================================== */
function applyTheme(theme) {
  STATE.theme = theme;
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("ai_agents_theme", theme);
}

function applyLens(lens, rerenderCurrent = true) {
  STATE.lens = lens;
  document.body.setAttribute("data-lens", lens);
  localStorage.setItem("ai_agents_lens", lens);
  $$("[data-lens-opt]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.lensOpt === lens);
  });

  $$(".code-container").forEach((box) => {
    const pre = box.querySelector("pre");
    const btn = box.querySelector(".code-toggle-btn");
    if (!pre || !btn) return;
    const lines = pre.textContent.trim().split("\n").length;
    if (lens === "executive" && lines > 6) {
      box.classList.add("is-collapsed");
      btn.textContent = "Expand Technical Spec";
    } else {
      box.classList.remove("is-collapsed");
      btn.textContent = "Collapse";
    }
  });

  const v = getRoute().view;
  if (rerenderCurrent && (v === "overview" || v === "cover")) {
    renderOverview();
  }
}

/* ==========================================================================
   Router
   ========================================================================== */
function getRoute() {
  const raw = (window.location.hash || "#overview").replace(/^#/, "");
  const [view, ...rest] = raw.split("/");
  return { view: view || "overview", param: decodeURIComponent(rest.join("/")) };
}

function setActiveNav(view) {
  const normalized = view === "cover" ? "overview" : (view === "sources" || view === "linkedin") ? "library" : view;
  $$("[data-nav]").forEach((a) => {
    a.classList.toggle("active", a.dataset.nav === normalized);
  });
}

async function renderRoute() {
  if (!STATE.index) return;
  const { view, param } = getRoute();
  setActiveNav(view);
  $("#mobile-nav-drawer").classList.add("hidden");
  $("#mobile-nav-toggle").setAttribute("aria-expanded", "false");
  $("#reading-progress").style.width = "0%";

  if (view === "chapter") {
    STATE.chapterResFilter = "all";
    STATE.chapterLabTab = "scenarios";
    await renderChapter(param || STATE.index.chapters[0].slug);
  } else if (view === "tradeoffs") {
    renderTradeoffs();
  } else if (view === "kestrel") {
    renderKestrel();
  } else if (view === "diagrams") {
    renderDiagrams();
  } else if (view === "reviews") {
    renderReviews();
  } else if (view === "library") {
    if (param && ["pdfs", "media", "sources", "linkedin"].includes(param)) {
      STATE.libraryTab = param;
    }
    renderLibrary();
  } else if (view === "sources") {
    STATE.libraryTab = "sources";
    renderLibrary();
  } else if (view === "linkedin") {
    STATE.libraryTab = "linkedin";
    renderLibrary();
  } else {
    renderOverview();
  }
  window.scrollTo({ top: 0, behavior: "instant" });
}

/* ==========================================================================
   VIEW 1: Collector's Edition Book Cover Frontispiece & Guided Paths
   ========================================================================== */
function renderOverview() {
  const idx = STATE.index;
  const author = idx.author || {};
  const board = idx.editorial_review?.board_members || [];
  const chapByNum = new Map(idx.chapters.map((c) => [c.chapter_number, c]));
  const chapBySlug = new Map(idx.chapters.map((c) => [c.slug, c]));

  const execTrack = idx.learning_paths.executive;
  const archTrack = idx.learning_paths.architect;

  const isExec = STATE.lens === "executive";
  const isArch = STATE.lens === "architect";

  const endorseHtml = board
    .map(
      (b) => `
      <div class="endorse-mini">
        <p class="endorse-quote">“${esc(b.editorial_endorsement_quote)}”</p>
        <div class="endorse-house">${esc(b.house)} &middot; <span style="font-weight:500;color:var(--ink-muted);text-transform:none;">${esc(b.role)}</span></div>
      </div>`
    )
    .join("");

  const sectionsHtml = idx.website_sections
    .map((sec, sIdx) => {
      const cards = sec.chapters
        .map((slug) => chapBySlug.get(slug))
        .filter(Boolean)
        .map((c) => {
          const previewText = isArch ? c.engineering_deep_dive : c.executive_takeaway;
          const mastered = isChapterMastered(c.chapter_number);
          return `
            <article class="chapter-card-wrap" id="card-ch-${esc(c.chapter_number)}">
              <a href="#chapter/${esc(c.slug)}" class="chapter-card-link">
                <div class="chapter-card-top">
                  <span class="chapter-num-tag">CHAPTER ${esc(c.chapter_number)}</span>
                  <span style="display:flex;gap:6px;align-items:center;">
                    ${mastered ? `<span class="mastered-chip">✓ Mastered</span>` : ""}
                    <span>${c.reading_time_min} min &middot; ${c.body_words.toLocaleString()} words</span>
                  </span>
                </div>
                <h3 class="chapter-card-title">${esc(c.title)}</h3>
                <p class="chapter-card-takeaway">${esc(previewText)}</p>
              </a>
              <div class="chapter-card-footer-bar">
                <span style="font-family:var(--font-mono);font-size:0.72rem;color:var(--ink-muted);">${c.resources_count || 9} media &middot; Lab</span>
                <div style="display:flex;gap:8px;align-items:center;">
                  <a href="${esc(c.pdf_file)}" download class="pdf-mini-btn" title="Download Chapter ${esc(c.chapter_number)} PDF">PDF ↓</a>
                  <a href="#chapter/${esc(c.slug)}" style="color:var(--teal);font-weight:600;font-size:0.82rem;">Read →</a>
                </div>
              </div>
            </article>`;
        })
        .join("");

      return `
        <div class="section-block">
          <div class="section-block-head">
            <h3 class="section-block-title">${sIdx + 1}. ${esc(sec.name)}</h3>
            <p class="section-block-desc">${esc(sec.description)}</p>
          </div>
          <div class="chapter-cards-grid">${cards}</div>
        </div>`;
    })
    .join("");

  $("#app-main").innerHTML = `
    <div class="page-wrap">
      <!-- Collector's Edition Book Cover Frontispiece -->
      <section class="frontispiece" id="book-cover-section">
        <div class="frontispiece-grid">
          <div class="book-stage">
            <div class="book-hardcover" role="img" aria-label="The Age of AI Agents book cover by Satya Gunampalli">
              <div class="book-spine-crease"></div>
              <img src="${esc(author.cover_art)}" alt="" class="book-cover-bg" />
              <div class="book-cover-scrim"></div>
              <div class="book-cover-inner">
                <div>
                  <div class="book-cover-top">
                    <span class="book-cover-ed">2nd Editorial Edition</span>
                    <img src="${esc(author.logo)}" alt="G5 InfoTech" class="book-cover-g5" />
                  </div>
                  <div class="book-cover-titles">
                    <div class="book-cover-kicker">Executive Strategy &amp; Architecture</div>
                    <h2 class="book-cover-h">The Age of<br/>AI Agents</h2>
                    <p class="book-cover-sub">From Personal AI Assistants to the AI-Native Enterprise</p>
                  </div>
                </div>
                <div class="book-cover-author">
                  <img src="${esc(author.photo)}" alt="${esc(author.name)}" class="book-cover-portrait" />
                  <div>
                    <div class="book-cover-by">Written By</div>
                    <div class="book-cover-name">${esc(author.name)}</div>
                    <div class="book-cover-role">${esc(author.title)}</div>
                  </div>
                </div>
              </div>
            </div>
            <div class="book-stage-actions">
              <a href="${esc(idx.cover_pdf)}" download class="btn btn-primary" id="download-cover-pdf">Cover PDF ↓</a>
              <a href="#library/pdfs" class="btn btn-secondary" id="open-pdf-bookshelf">All 22 PDFs</a>
            </div>
          </div>

          <div>
            <span class="eyebrow ${isExec ? "eyebrow-exec" : ""}">2nd Editorial Edition &middot; 4-Publishing-House Reviewed &middot; Reference Date: Dec 14, 2026</span>
            <h1 class="page-title" style="margin-bottom:10px;">The Age of AI Agents: From Personal Assistants to the AI-Native Enterprise</h1>
            <p class="page-lead" style="margin-bottom:14px;">
              An executive-grade research book and interactive engineering laboratory built for <strong>C-Suite Leaders</strong> driving AI transformation and <strong>Engineering Directors &amp; Architects</strong> designing Permission-Aware Organizational Intelligence (PAOI). Every chapter now includes a downloadable PDF, curated YouTube talks, blogs, white papers, and an interactive Mastery Lab.
            </p>

            <div class="frontispiece-author-line">
              <img src="${esc(author.photo)}" alt="${esc(author.name)}" class="author-thumb" />
              <div>
                <div style="font-weight:700;font-size:0.95rem;color:var(--ink);">${esc(author.name)}</div>
                <div style="font-size:0.8rem;color:var(--ink-secondary);">${esc(author.title)} &middot; <a href="mailto:${esc(author.email)}">${esc(author.email)}</a> &middot; <a href="${esc(author.profile_url)}" target="_blank" rel="noopener noreferrer">Author Profile ↗</a></div>
              </div>
              <img src="${esc(author.logo)}" alt="G5 InfoTech" class="g5-crest" />
            </div>

            <div class="hero-actions">
              <a href="#chapter/executive-overview-age-of-ai-agents" class="btn btn-primary" id="hero-start-reading">Start Chapter 00 →</a>
              <a href="#reviews" class="btn btn-secondary" id="hero-open-reviews">Read 4-House Reviews (9.4/10)</a>
              <a href="#library/media" class="btn btn-secondary" id="hero-open-media">198 Videos, Blogs &amp; Papers</a>
              <a href="#tradeoffs" class="btn btn-secondary" id="hero-open-tradeoffs">10 Tradeoffs</a>
            </div>

            <div class="frontispiece-stats">
              <div class="metric-tile">
                <div class="metric-val">${idx.stats.chapters}</div>
                <div class="metric-label">Chapters (${(idx.stats.narrative_words / 1000).toFixed(0)}K+ Words)</div>
              </div>
              <div class="metric-tile">
                <div class="metric-val">${idx.stats.pdfs}</div>
                <div class="metric-label">Downloadable PDFs</div>
              </div>
              <div class="metric-tile">
                <div class="metric-val">${idx.stats.curated_resources}</div>
                <div class="metric-label">Curated Talks, Blogs &amp; Papers</div>
              </div>
              <div class="metric-tile">
                <div class="metric-val">${idx.stats.mastery_labs}</div>
                <div class="metric-label">Interactive Mastery Labs</div>
              </div>
            </div>
          </div>
        </div>

        ${
          endorseHtml
            ? `<div class="endorse-strip">
                ${endorseHtml}
              </div>`
            : ""
        }
      </section>

      <section style="margin-bottom: 52px;">
        <h2 class="section-heading">Choose Your Guided Reading Flow</h2>
        <p class="section-sub">
          Switch the <strong>Executive / All / Architect</strong> lens in the header at any time—every chapter dynamically adapts its emphasis and code-spec density.
        </p>

        <div class="tracks-grid">
          <article class="track-card track-card-exec">
            <span class="track-kicker">Track 1 &middot; ${esc(execTrack.subtitle)}</span>
            <h3 class="track-title">${esc(execTrack.title)}</h3>
            <p class="track-desc">${esc(execTrack.description)}</p>
            <div class="track-chapter-chips">
              ${execTrack.chapters
                .map((num) => {
                  const c = chapByNum.get(num);
                  return c ? `<a class="chap-chip" href="#chapter/${esc(c.slug)}" title="${esc(c.title)}">Ch ${num}: ${esc(c.title.split(":")[0])}</a>` : "";
                })
                .join("")}
            </div>
            <div class="track-footer">
              <button type="button" class="btn btn-primary" id="start-exec-track">Activate Executive Lens &amp; Read Ch 00 →</button>
              <a href="#kestrel" class="btn btn-secondary">Simulate 1,000-Person Org</a>
            </div>
          </article>

          <article class="track-card track-card-arch">
            <span class="track-kicker">Track 2 &middot; ${esc(archTrack.subtitle)}</span>
            <h3 class="track-title">${esc(archTrack.title)}</h3>
            <p class="track-desc">${esc(archTrack.description)}</p>
            <div class="track-chapter-chips">
              ${archTrack.chapters
                .map((num) => {
                  const c = chapByNum.get(num);
                  return c ? `<a class="chap-chip" href="#chapter/${esc(c.slug)}" title="${esc(c.title)}">Ch ${num}: ${esc(c.title.split(":")[0])}</a>` : "";
                })
                .join("")}
            </div>
            <div class="track-footer">
              <button type="button" class="btn btn-primary" id="start-arch-track">Activate Architect Lens &amp; Open Tradeoffs →</button>
              <a href="#diagrams" class="btn btn-secondary">Browse 21 Blueprints</a>
            </div>
          </article>
        </div>
      </section>

      <section class="curriculum-section">
        <h2 class="section-heading">Complete 7-Section Curriculum (All 22 Chapters &amp; Downloadable PDFs)</h2>
        <p class="section-sub">
          Showing <strong>${isArch ? "Engineering Deep-Dive" : "Executive Takeaway"}</strong> summaries. Every chapter includes a downloadable PDF, 9 curated external resources, and an interactive Mastery Lab.
        </p>
        ${sectionsHtml}
      </section>
    </div>
  `;

  $("#start-exec-track").addEventListener("click", () => {
    applyLens("executive", false);
    window.location.hash = "#chapter/executive-overview-age-of-ai-agents";
  });
  $("#start-arch-track").addEventListener("click", () => {
    applyLens("architect", false);
    window.location.hash = "#tradeoffs";
  });
}

/* ==========================================================================
   VIEW 2: Full 22-Chapter Interactive Book Reader + Resource Shelf + Mastery Lab
   ========================================================================== */
async function loadChapterData(chapMeta) {
  const key = chapMeta.slug;
  if (STATE.chapterCache.has(key)) return STATE.chapterCache.get(key);
  const url = chapMeta.data_file || `data/chapters/ch-${chapMeta.chapter_number}.json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} loading ${url}`);
  const data = await res.json();
  STATE.chapterCache.set(key, data);
  return data;
}

function renderResourceShelfHtml(chap) {
  const res = chap.resources || {};
  const videos = (res.videos || []).map((x) => ({ ...x, kind: "video" }));
  const blogs = (res.blogs || []).map((x) => ({ ...x, kind: "blog" }));
  const papers = (res.papers || []).map((x) => ({ ...x, kind: "paper" }));
  const all = [...videos, ...blogs, ...papers];
  if (!all.length) return "";

  const f = STATE.chapterResFilter;
  const shown = f === "all" ? all : all.filter((x) => x.kind === f);

  const kindLabel = (k) => (k === "video" ? "▶ YouTube Talk" : k === "blog" ? "✍ Engineering / Strategy Blog" : "📄 White Paper / Spec");
  const ctaLabel = (k) => (k === "video" ? "Watch on YouTube ↗" : k === "blog" ? "Read Article ↗" : "Open Paper / Spec ↗");

  return `
    <section class="resource-shelf" id="curated-resources-shelf">
      <div class="shelf-head">
        <div>
          <span class="eyebrow" style="margin-bottom:4px;">Deep-Dive Multimedia Library &middot; Verified Live Links</span>
          <h2>Curated Resources for Chapter ${esc(chap.chapter_number)}</h2>
          <p>Hand-researched talks, engineering postmortems, and primary research papers paired directly with this chapter.</p>
        </div>
        <div class="pill-tabs" style="margin:0;">
          <button type="button" class="pill-tab ${f === "all" ? "active" : ""}" data-ch-res="all">All (${all.length})</button>
          <button type="button" class="pill-tab ${f === "video" ? "active" : ""}" data-ch-res="video">▶ Videos (${videos.length})</button>
          <button type="button" class="pill-tab ${f === "blog" ? "active" : ""}" data-ch-res="blog">✍ Blogs (${blogs.length})</button>
          <button type="button" class="pill-tab ${f === "paper" ? "active" : ""}" data-ch-res="paper">📄 Papers (${papers.length})</button>
        </div>
      </div>

      <div class="resource-grid">
        ${shown
          .map(
            (item) => `
          <article class="resource-card">
            <div class="res-kind-row">
              <span class="res-kind-badge res-kind-${item.kind}">${kindLabel(item.kind)}</span>
              ${item.date ? `<span style="font-family:var(--font-mono);font-size:0.68rem;color:var(--ink-muted);">${esc(item.date)}</span>` : ""}
            </div>
            <a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" class="res-card-title">${esc(item.title)}</a>
            ${item.creator ? `<div class="res-card-creator">${esc(item.creator)}</div>` : ""}
            <p class="res-card-note">${esc(item.note)}</p>
            <a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" class="res-card-link">${ctaLabel(item.kind)}</a>
          </article>`
          )
          .join("")}
      </div>
    </section>
  `;
}

function renderMasteryLabHtml(chap) {
  const lab = chap.mastery_lab;
  if (!lab) return "";
  const chNum = chap.chapter_number;
  const prog = getChapterProgress(chNum);
  const scens = lab.scenario_challenges || [];
  const diag = lab.readiness_diagnostic || {};
  const diagStmts = diag.statements || [];
  const prompts = lab.workshop_prompts || [];

  const answered = scens.filter((s) => prog.scenarios[s.id] !== undefined);
  const correct = scens.filter((s) => prog.scenarios[s.id] === Number(s.correct_index));
  const diagYes = diagStmts.filter((d) => Boolean(prog.diagnostics[d.id])).length;
  const diagPct = diagStmts.length ? Math.round((diagYes / diagStmts.length) * 100) : 0;
  const prescKey = diagYes <= 1 ? "low" : diagYes <= 3 ? "mid" : "high";
  const prescText = (diag.prescriptions || {})[prescKey] || "";

  const tab = STATE.chapterLabTab;
  let bodyHtml = "";

  if (tab === "scenarios") {
    bodyHtml = `
      <div>
        ${scens
          .map((sc, idx) => {
            const chosen = prog.scenarios[sc.id];
            const isAnswered = chosen !== undefined;
            const correctIdx = Number(sc.correct_index);
            return `
              <div class="scen-card" data-scen-id="${esc(sc.id)}">
                <div class="scen-lens-tag">Challenge ${idx + 1} of ${scens.length} &middot; ${esc(sc.lens)} Lens</div>
                <p class="scen-context">${esc(sc.scenario)}</p>
                <p class="scen-question">${esc(sc.question)}</p>
                <div class="scen-options">
                  ${(sc.options || [])
                    .map((opt, oi) => {
                      let cls = "";
                      if (isAnswered) {
                        if (oi === correctIdx) cls = "is-correct";
                        else if (oi === chosen) cls = "is-wrong";
                      }
                      return `
                        <button type="button" class="scen-opt-btn ${cls}" data-pick-scen="${esc(sc.id)}" data-pick-opt="${oi}">
                          <span class="scen-opt-letter">${String.fromCharCode(65 + oi)}</span>
                          <span>${esc(opt)}</span>
                        </button>`;
                    })
                    .join("")}
                </div>
                ${
                  isAnswered
                    ? `<div class="scen-debrief">
                        <strong>${chosen === correctIdx ? "✓ Strong Decision!" : `Not quite — Option ${String.fromCharCode(65 + correctIdx)} is the stronger architectural/executive choice.`}</strong>
                        <p style="margin:6px 0 0;">${esc(sc.debrief)}</p>
                      </div>`
                    : ""
                }
              </div>`;
          })
          .join("")}
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-top:8px;">
          <span style="font-size:0.84rem;color:var(--ink-secondary);">Score: <strong>${correct.length} / ${scens.length}</strong> (${answered.length} of ${scens.length} answered)</span>
          <button type="button" class="btn-ghost-xs" id="reset-ch-scenarios">Reset Scenario Answers</button>
        </div>
      </div>
    `;
  } else if (tab === "diagnostic") {
    bodyHtml = `
      <div>
        <p style="font-size:0.88rem;color:var(--ink-secondary);margin:0 0 14px;">
          Toggle every statement that is verifiably true in your organization today to compute your Chapter ${esc(chNum)} Readiness Score and tailored prescription.
        </p>
        <div class="diag-list">
          ${diagStmts
            .map(
              (st) => `
            <label class="diag-row">
              <input type="checkbox" data-diag-toggle="${esc(st.id)}" ${prog.diagnostics[st.id] ? "checked" : ""} />
              <span>
                <span class="diag-stmt">${esc(st.statement)}</span>
                <span class="diag-why">${esc(st.why_it_matters)}</span>
              </span>
            </label>`
            )
            .join("")}
        </div>
        <div class="diag-result-box">
          <div style="display:flex;justify-content:space-between;align-items:baseline;">
            <strong style="font-family:var(--font-serif);font-size:1.05rem;">Organization Readiness Score: ${diagYes} / ${diagStmts.length} (${diagPct}%)</strong>
            <span class="mbadge ${prescKey === "high" ? "mb-deployed" : prescKey === "mid" ? "mb-emerging" : "mb-experimental"}">${prescKey.toUpperCase()} READINESS</span>
          </div>
          <div class="diag-meter-track"><div class="diag-meter-fill" style="width:${diagPct}%;"></div></div>
          <p style="margin:0;font-size:0.88rem;line-height:1.55;color:var(--ink-secondary);">${esc(prescText)}</p>
        </div>
      </div>
    `;
  } else {
    bodyHtml = `
      <div>
        <p style="font-size:0.88rem;color:var(--ink-secondary);margin:0 0 14px;">
          Draft your leadership or architecture design notes below. Notes save automatically in your browser, and you can export a clean Markdown workshop packet anytime.
        </p>
        ${prompts
          .map(
            (wp, wi) => `
          <div class="wb-card">
            <div class="scen-lens-tag">Workshop ${wi + 1} &middot; ${esc(wp.audience)}</div>
            <p class="scen-question" style="margin-bottom:8px;">${esc(wp.prompt)}</p>
            <textarea class="wb-textarea" data-wb-note="${esc(wp.id)}" placeholder="Write your team's architectural plan, decision trade-offs, or 90-day commitment here…">${esc(prog.notes[wp.id] || "")}</textarea>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
              <button type="button" class="btn-ghost-xs" data-toggle-model-ans="model-ans-${wi}">Reveal Principal Model Answer</button>
              <span style="font-family:var(--font-mono);font-size:0.7rem;color:var(--ink-muted);">Auto-saved locally</span>
            </div>
            <div class="model-answer-box hidden" id="model-ans-${wi}">
              <strong>Principal Reference Answer:</strong> ${esc(wp.model_answer)}
            </div>
          </div>`
          )
          .join("")}
      </div>
    `;
  }

  return `
    <section class="mastery-lab-box" id="chapter-mastery-lab">
      <div class="shelf-head">
        <div>
          <span class="eyebrow eyebrow-exec" style="margin-bottom:4px;">Interactive Executive &amp; Architect Workshop</span>
          <h2>Chapter ${esc(chNum)} Mastery Lab</h2>
          <p>Apply this chapter through scenario simulations, an organizational readiness audit, and an exportable reflection workbook.</p>
        </div>
        <div class="lab-progress-bar">
          <span>${isChapterMastered(chNum) ? "✓ Chapter Mastered" : `${answered.length}/${scens.length} Scenarios &middot; ${diagYes}/${diagStmts.length} Audit`}</span>
          <button type="button" class="btn-ghost-xs" id="export-ch-workbook">Export Workbook (.md) ↓</button>
        </div>
      </div>

      <div class="lab-subtabs" role="tablist">
        <button type="button" class="lab-tab-btn ${tab === "scenarios" ? "active" : ""}" data-lab-tab="scenarios">1. Scenario Simulator (${answered.length}/${scens.length})</button>
        <button type="button" class="lab-tab-btn ${tab === "diagnostic" ? "active" : ""}" data-lab-tab="diagnostic">2. Readiness Diagnostic (${diagYes}/${diagStmts.length})</button>
        <button type="button" class="lab-tab-btn ${tab === "workbook" ? "active" : ""}" data-lab-tab="workbook">3. Whiteboard Workbook (${prompts.length})</button>
      </div>

      ${bodyHtml}
    </section>
  `;
}

function bindChapterInteractiveWidgets(chap) {
  const chNum = chap.chapter_number;

  // Resource Shelf Filter
  $$("[data-ch-res]").forEach((btn) => {
    btn.addEventListener("click", () => {
      STATE.chapterResFilter = btn.dataset.chRes;
      const shelf = $("#curated-resources-shelf");
      if (shelf) {
        shelf.outerHTML = renderResourceShelfHtml(chap);
        bindChapterInteractiveWidgets(chap);
      }
    });
  });

  // Mastery Lab Subtabs
  $$("[data-lab-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      STATE.chapterLabTab = btn.dataset.labTab;
      const box = $("#chapter-mastery-lab");
      if (box) {
        box.outerHTML = renderMasteryLabHtml(chap);
        bindChapterInteractiveWidgets(chap);
      }
    });
  });

  // Scenario Choices
  $$("[data-pick-scen]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const prog = getChapterProgress(chNum);
      prog.scenarios[btn.dataset.pickScen] = Number(btn.dataset.pickOpt);
      saveMastery();
      const box = $("#chapter-mastery-lab");
      if (box) {
        box.outerHTML = renderMasteryLabHtml(chap);
        bindChapterInteractiveWidgets(chap);
      }
    });
  });

  const resetBtn = $("#reset-ch-scenarios");
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      const prog = getChapterProgress(chNum);
      prog.scenarios = {};
      saveMastery();
      const box = $("#chapter-mastery-lab");
      if (box) {
        box.outerHTML = renderMasteryLabHtml(chap);
        bindChapterInteractiveWidgets(chap);
      }
      showToast("Scenario answers reset");
    });
  }

  // Diagnostic Checkboxes
  $$("[data-diag-toggle]").forEach((chk) => {
    chk.addEventListener("change", () => {
      const prog = getChapterProgress(chNum);
      prog.diagnostics[chk.dataset.diagToggle] = chk.checked;
      saveMastery();
      const box = $("#chapter-mastery-lab");
      if (box) {
        box.outerHTML = renderMasteryLabHtml(chap);
        bindChapterInteractiveWidgets(chap);
      }
    });
  });

  // Workbook Notes (auto-save)
  $$("[data-wb-note]").forEach((ta) => {
    ta.addEventListener("input", () => {
      const prog = getChapterProgress(chNum);
      prog.notes[ta.dataset.wbNote] = ta.value;
      saveMastery();
    });
  });

  // Reveal Model Answers
  $$("[data-toggle-model-ans]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = document.getElementById(btn.dataset.toggleModelAns);
      if (!target) return;
      const hidden = target.classList.toggle("hidden");
      btn.textContent = hidden ? "Reveal Principal Model Answer" : "Hide Principal Model Answer";
    });
  });

  // Export Chapter Workbook (.md)
  const expBtn = $("#export-ch-workbook");
  if (expBtn) {
    expBtn.addEventListener("click", () => {
      const prog = getChapterProgress(chNum);
      const lab = chap.mastery_lab || {};
      const lines = [
        `# Mastery Workbook — Chapter ${chNum}: ${chap.title}`,
        `*From "The Age of AI Agents" (2nd Editorial Edition) by Satya Gunampalli*`,
        "",
        "## 1. Scenario Decision Simulator",
      ];
      (lab.scenario_challenges || []).forEach((sc, i) => {
        const picked = prog.scenarios[sc.id];
        const letter = picked !== undefined ? String.fromCharCode(65 + picked) : "Not answered";
        const corr = String.fromCharCode(65 + Number(sc.correct_index));
        lines.push(`### ${i + 1}. ${sc.lens} Lens`);
        lines.push(`- **Question:** ${sc.question}`);
        lines.push(`- **Your Choice:** ${letter} (Recommended: ${corr})`);
        lines.push(`- **Debrief:** ${sc.debrief}\n`);
      });
      lines.push("## 2. Organizational Readiness Diagnostic");
      const stmts = lab.readiness_diagnostic?.statements || [];
      let yesCnt = 0;
      stmts.forEach((st) => {
        const checked = Boolean(prog.diagnostics[st.id]);
        if (checked) yesCnt++;
        lines.push(`- [${checked ? "x" : " "}] ${st.statement}`);
      });
      const pk = yesCnt <= 1 ? "low" : yesCnt <= 3 ? "mid" : "high";
      lines.push(`\n**Readiness Score:** ${yesCnt}/${stmts.length}`);
      lines.push(`**Prescription:** ${lab.readiness_diagnostic?.prescriptions?.[pk] || ""}\n`);
      lines.push("## 3. Whiteboard & Leadership Reflections");
      (lab.workshop_prompts || []).forEach((wp, i) => {
        lines.push(`### Workshop ${i + 1} (${wp.audience})`);
        lines.push(`**Prompt:** ${wp.prompt}\n`);
        lines.push(`**Your Notes:**\n${prog.notes[wp.id] || "_No notes recorded yet._"}\n`);
        lines.push(`**Principal Reference Answer:** ${wp.model_answer}\n`);
      });
      downloadTextFile(`Chapter_${chNum}_Mastery_Workbook.md`, lines.join("\n"));
      showToast(`Exported Chapter_${chNum}_Mastery_Workbook.md`);
    });
  }
}

async function renderChapter(slug) {
  const idx = STATE.index;
  const chapList = idx.chapters;
  const currentIndex = Math.max(0, chapList.findIndex((c) => c.slug === slug));
  const targetMeta = chapList[currentIndex];

  $("#app-main").innerHTML = `<div class="loading-shell"><p>Loading Chapter ${esc(targetMeta.chapter_number)}…</p></div>`;

  let chap;
  try {
    chap = await loadChapterData(targetMeta);
  } catch (err) {
    $("#app-main").innerHTML = `<div class="loading-shell"><p>Unable to load Chapter ${esc(targetMeta.chapter_number)}: ${esc(err.message)}</p><p><a href="#overview">Return to Book Cover</a></p></div>`;
    return;
  }
  const prevChap = currentIndex > 0 ? chapList[currentIndex - 1] : null;
  const nextChap = currentIndex < chapList.length - 1 ? chapList[currentIndex + 1] : null;
  const chapBySlug = new Map(chapList.map((c) => [c.slug, c]));

  const sidebarHtml = idx.website_sections
    .map((sec) => {
      const links = sec.chapters
        .map((s) => chapBySlug.get(s))
        .filter(Boolean)
        .map((c) => {
          const m = isChapterMastered(c.chapter_number);
          return `
          <a href="#chapter/${esc(c.slug)}" class="sidebar-chap-link ${c.slug === chap.slug ? "active" : ""}">
            <span class="sidebar-chap-num">${esc(c.chapter_number)}</span>
            <span style="flex:1;">${esc(c.title.split(":")[0])}</span>
            ${m ? `<span style="color:var(--success);font-weight:700;" title="Mastered">✓</span>` : ""}
          </a>`;
        })
        .join("");
      return `<div class="sidebar-group"><div class="sidebar-group-title">${esc(sec.name)}</div>${links}</div>`;
    })
    .join("");

  const mobileSelectOptions = chapList
    .map((c) => `<option value="${esc(c.slug)}" ${c.slug === chap.slug ? "selected" : ""}>Ch ${c.chapter_number} — ${esc(c.title)}</option>`)
    .join("");

  const tocItems = [
    ...(chap.toc || []),
    { level: 2, id: "curated-resources-shelf", text: "Curated Resources (9)" },
    { level: 2, id: "chapter-mastery-lab", text: "Interactive Mastery Lab" },
  ];
  const tocHtml = tocItems
    .map((h) => `<li class="toc-item lvl-${h.level}"><a href="javascript:void(0)" data-scroll-to="${esc(h.id)}">${esc(h.text)}</a></li>`)
    .join("");

  const hooksHtml = (chap.linkedin_hooks || [])
    .map(
      (h, i) => `
      <div class="hook-row">
        <div><strong>Hook ${i + 1}:</strong> ${esc(h)}</div>
        <button type="button" class="btn-ghost-xs" data-copy-hook="${i}">Copy</button>
      </div>`
    )
    .join("");

  const ed = chap.editorial_review || {};
  const edDrawerHtml = ed.oreilly_note
    ? `
      <div class="ed-note-drawer hidden" id="ch-ed-drawer">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <strong style="font-family:var(--font-serif);font-size:1rem;">2nd Editorial Edition Upgrade Notes — 4 Publishing House Critique</strong>
          <a href="#reviews" class="btn-ghost-xs">Full Editorial Board Report →</a>
        </div>
        <div class="ed-note-grid">
          <div class="ed-note-house"><strong>O'Reilly Media</strong>${esc(ed.oreilly_note)}</div>
          <div class="ed-note-house"><strong>Harvard Business Review Press</strong>${esc(ed.hbr_note)}</div>
          <div class="ed-note-house"><strong>MIT Press</strong>${esc(ed.mit_note)}</div>
          <div class="ed-note-house"><strong>Stripe Press</strong>${esc(ed.stripe_note)}</div>
        </div>
        ${
          (ed.rewrite_mandates || []).length
            ? `<div style="margin-top:12px;">
                <strong style="font-family:var(--font-mono);font-size:0.72rem;text-transform:uppercase;color:var(--success);">✓ Resolved in 2nd Edition:</strong>
                <ul style="margin:6px 0 0;padding-left:18px;font-size:0.82rem;color:var(--ink-secondary);">
                  ${ed.rewrite_mandates.map((m) => `<li style="margin-bottom:4px;">${esc(m)}</li>`).join("")}
                </ul>
              </div>`
            : ""
        }
      </div>`
    : "";

  $("#app-main").innerHTML = `
    <div class="reader-layout">
      <aside class="reader-sidebar" aria-label="Chapter directory">
        ${sidebarHtml}
      </aside>

      <div style="min-width:0;">
        <div class="mobile-chap-select-wrap">
          <select class="mobile-chap-select" id="mobile-chap-select" aria-label="Jump to chapter">
            ${mobileSelectOptions}
          </select>
        </div>

        <article class="chapter-article">
          <header class="chapter-header">
            <div class="chapter-meta-row">
              <span style="color:var(--teal);font-weight:700;">CHAPTER ${esc(chap.chapter_number)}</span>
              <span>&middot;</span>
              <span>${esc(chap.website_section)}</span>
              <span>&middot;</span>
              <span>${chap.reading_time_min} min read (${chap.body_words.toLocaleString()} words)</span>
              <span>&middot;</span>
              <span>2nd Editorial Edition</span>
            </div>

            <h1 class="chapter-h1">${esc(chap.title)}</h1>
            <p class="chapter-subtitle">${esc(chap.subtitle)}</p>

            <div class="dual-summary-grid">
              <div class="summary-box summary-box-exec">
                <div class="summary-box-label">Executive Takeaway</div>
                <div>${esc(chap.executive_takeaway)}</div>
              </div>
              <div class="summary-box summary-box-eng">
                <div class="summary-box-label">Engineering &amp; Architecture Scope</div>
                <div>${esc(chap.engineering_deep_dive)}</div>
              </div>
            </div>

            <div class="chapter-toolbar">
              <div class="lens-switcher" role="group" aria-label="Inline chapter reading lens">
                <button type="button" class="lens-btn ${STATE.lens === "executive" ? "active" : ""}" data-lens-opt="executive">Executive Lens</button>
                <button type="button" class="lens-btn ${STATE.lens === "balanced" ? "active" : ""}" data-lens-opt="balanced">Balanced</button>
                <button type="button" class="lens-btn ${STATE.lens === "architect" ? "active" : ""}" data-lens-opt="architect">Architect Lens</button>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                <a href="${esc(chap.pdf_file)}" download class="btn-pdf-primary" id="download-ch-pdf">Download Chapter ${esc(chap.chapter_number)} PDF ↓</a>
                ${ed.oreilly_note ? `<button type="button" class="btn-ghost-xs" id="toggle-ch-ed-note">4-House Editorial Note</button>` : ""}
                <a href="${esc(chap.drive_folder_url)}" target="_blank" rel="noopener noreferrer" class="btn-ghost-xs">Drive DOCX ↗</a>
              </div>
            </div>
            ${edDrawerHtml}
          </header>

          <div class="prose" id="chapter-prose">
            ${chap.html}
          </div>

          ${renderResourceShelfHtml(chap)}
          ${renderMasteryLabHtml(chap)}

          ${
            hooksHtml
              ? `<section class="chapter-hooks-panel">
                  <div class="hooks-panel-head">
                    <strong style="font-family:var(--font-serif);font-size:1.08rem;">LinkedIn Thought-Leadership Hooks for Chapter ${esc(chap.chapter_number)}</strong>
                    <a href="#linkedin" class="btn-ghost-xs">Open Full 66-Post Studio →</a>
                  </div>
                  ${hooksHtml}
                </section>`
              : ""
          }

          <nav class="chapter-pager" aria-label="Chapter pagination">
            ${
              prevChap
                ? `<a href="#chapter/${esc(prevChap.slug)}" class="pager-card">
                    <span class="pager-dir">← Previous Chapter (${esc(prevChap.chapter_number)})</span>
                    <span class="pager-title">${esc(prevChap.title)}</span>
                  </a>`
                : `<div></div>`
            }
            ${
              nextChap
                ? `<a href="#chapter/${esc(nextChap.slug)}" class="pager-card next">
                    <span class="pager-dir">Next Chapter (${esc(nextChap.chapter_number)}) →</span>
                    <span class="pager-title">${esc(nextChap.title)}</span>
                  </a>`
                : `<div></div>`
            }
          </nav>
        </article>
      </div>

      <aside class="reader-toc" aria-label="On this page">
        <div class="toc-title">On This Page</div>
        <ul class="toc-list" id="toc-list">${tocHtml}</ul>
      </aside>
    </div>
  `;

  bindLensButtons($("#app-main"));
  applyLens(STATE.lens, false);
  bindChapterInteractiveWidgets(chap);

  const edBtn = $("#toggle-ch-ed-note");
  if (edBtn) {
    edBtn.addEventListener("click", () => {
      const dr = $("#ch-ed-drawer");
      if (dr) {
        const hidden = dr.classList.toggle("hidden");
        edBtn.textContent = hidden ? "4-House Editorial Note" : "Hide Editorial Note";
      }
    });
  }

  const sel = $("#mobile-chap-select");
  if (sel) {
    sel.addEventListener("change", () => {
      window.location.hash = `#chapter/${sel.value}`;
    });
  }

  $$("[data-scroll-to]").forEach((link) => {
    link.addEventListener("click", () => {
      const target = document.getElementById(link.dataset.scrollTo);
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  $$("[data-toggle-code]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const box = btn.closest(".code-container");
      const collapsed = box.classList.toggle("is-collapsed");
      btn.textContent = collapsed ? "Expand Technical Spec" : "Collapse";
    });
  });
  $$("[data-copy-code]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const pre = document.getElementById(btn.dataset.copyCode);
      if (pre) copyText(pre.textContent, "Code copied");
    });
  });

  $$("[data-toggle-mermaid]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const pre = document.getElementById(`mermaid-pre-${btn.dataset.toggleMermaid}`);
      if (!pre) return;
      const hidden = pre.classList.toggle("hidden");
      btn.textContent = hidden ? "View Mermaid Source" : "Hide Mermaid Source";
    });
  });
  $$("[data-copy-mermaid]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idxNum = Number(btn.dataset.copyMermaid);
      const code = chap.mermaid_blocks?.[idxNum];
      if (code) copyText(code, "Mermaid .mmd copied");
    });
  });

  $$(".diagram-zoomable").forEach((img) => {
    img.addEventListener("click", () => openLightbox(img.dataset.diagramSrc, img.dataset.diagramAlt));
  });

  $$("[data-copy-hook]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const h = chap.linkedin_hooks[Number(btn.dataset.copyHook)];
      if (h) copyText(h, "LinkedIn hook copied");
    });
  });
}

/* ==========================================================================
   VIEW 3: 4-Publishing-House Editorial Board Reviews (#reviews)
   ========================================================================== */
function renderReviews() {
  const ed = STATE.index.editorial_review || {};
  const board = ed.board_members || [];
  const dims = ed.manuscript_scorecard?.dimensions || [];
  const ccfs = ed.cross_cutting_findings || [];
  const chapList = STATE.index.chapters;
  const chapSummaries = ed.chapter_summaries || {};

  const boardHtml = board
    .map(
      (b) => `
      <article class="house-card house-${esc(b.id)}">
        <div>
          <span class="eyebrow" style="margin-bottom:4px;">${esc(b.role)}</span>
          <h2 style="font-family:var(--font-serif);font-size:1.38rem;margin:0 0 4px;">${esc(b.house)}</h2>
          <p style="font-size:0.8rem;color:var(--ink-muted);margin:0;">${esc(b.lens)}</p>
        </div>
        <blockquote class="house-quote">“${esc(b.editorial_endorsement_quote)}”</blockquote>
        <p class="house-verdict">${esc(b.overall_verdict)}</p>
        <div class="house-lists">
          <div>
            <strong style="color:var(--success);font-family:var(--font-mono);font-size:0.7rem;text-transform:uppercase;">Top 3 Strengths</strong>
            <ul>${(b.top_3_strengths || []).map((s) => `<li>${esc(s)}</li>`).join("")}</ul>
          </div>
          <div>
            <strong style="color:var(--teal);font-family:var(--font-mono);font-size:0.7rem;text-transform:uppercase;">✓ 3 Mandatory Revisions Executed</strong>
            <ul>${(b.top_3_mandatory_revisions || []).map((r) => `<li>${esc(r)}</li>`).join("")}</ul>
          </div>
        </div>
      </article>`
    )
    .join("");

  const scoreHtml = dims
    .map(
      (d) => `
      <div class="score-item">
        <div class="score-head">
          <strong style="font-family:var(--font-serif);font-size:1.05rem;">${esc(d.dimension)}</strong>
          <span class="score-nums">${d.before_revision} → ${d.target_2nd_edition} / 10 (${esc(d.delta)})</span>
        </div>
        <div class="score-bars">
          <div class="score-bar-row">
            <span style="width:52px;">1st Ed.</span>
            <div class="score-bar-track"><div class="score-bar-before" style="width:${d.before_revision * 10}%;"></div></div>
          </div>
          <div class="score-bar-row">
            <span style="width:52px;color:var(--teal);font-weight:700;">2nd Ed.</span>
            <div class="score-bar-track"><div class="score-bar-after" style="width:${d.target_2nd_edition * 10}%;"></div></div>
          </div>
        </div>
        <p style="font-size:0.82rem;color:var(--ink-secondary);margin:0;">${esc(d.acceptance_gate)}</p>
      </div>`
    )
    .join("");

  const ccfHtml = ccfs
    .map(
      (c) => `
      <article class="ccf-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <strong style="font-family:var(--font-mono);font-size:0.74rem;color:var(--navy);">${esc(c.id)} &middot; ${esc(c.severity)} Severity</strong>
          <span class="mbadge mb-deployed">RESOLVED IN 2ND ED.</span>
        </div>
        <h3 style="font-family:var(--font-serif);font-size:1.02rem;margin:0 0 6px;">${esc(c.title)}</h3>
        <p style="margin:0 0 6px;color:var(--ink-muted);font-size:0.8rem;"><strong>Audit Finding:</strong> ${esc(c.evidence)}</p>
        <p style="margin:0;color:var(--ink-secondary);font-size:0.82rem;"><strong>2nd Edition Fix:</strong> ${esc(c.remediation)}</p>
      </article>`
    )
    .join("");

  const revLogHtml = chapList
    .map((c) => {
      const s = chapSummaries[c.chapter_number] || {};
      const mandates = s.rewrite_mandates || [];
      return `
        <details class="source-row" style="cursor:pointer;">
          <summary style="display:flex;justify-content:space-between;align-items:center;gap:12px;font-weight:600;">
            <span><span class="source-id">CH ${esc(c.chapter_number)}</span> &nbsp; ${esc(c.title)}</span>
            <span style="font-family:var(--font-mono);font-size:0.74rem;color:var(--success);">${mandates.length} Mandates Resolved &middot; ${c.body_words.toLocaleString()} words</span>
          </summary>
          <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border);">
            <ul style="margin:0 0 10px;padding-left:18px;font-size:0.84rem;color:var(--ink-secondary);">
              ${mandates.map((m) => `<li style="margin-bottom:4px;">${esc(m)}</li>`).join("")}
            </ul>
            <a href="#chapter/${esc(c.slug)}" class="btn-ghost-xs">Read Upgraded Chapter ${esc(c.chapter_number)} →</a>
          </div>
        </details>`;
    })
    .join("");

  $("#app-main").innerHTML = `
    <div class="page-wrap">
      <span class="eyebrow">Four-House Independent Acquisition &amp; Editorial Critique</span>
      <h1 class="page-title">Publishing House Editorial Review Board (1st → 2nd Edition)</h1>
      <p class="page-lead" style="margin-bottom:28px;">
        The entire 22-chapter manuscript was forensically audited through the editorial lenses of four flagship technical, business, academic, and design publishing houses—<strong>O'Reilly Media</strong>, <strong>Harvard Business Review Press</strong>, <strong>MIT Press</strong>, and <strong>Stripe Press</strong>—resulting in 88 chapter-level mandates and 6 cross-cutting architectural upgrades executed in this 2nd Editorial Edition.
      </p>

      <div class="board-grid">${boardHtml}</div>

      <h2 class="section-heading">Six-Dimension Editorial Scorecard (7.9 → 9.4 / 10.0)</h2>
      <p class="section-sub">Every chapter was rewritten against explicit quantitative acceptance gates across executive clarity, wire-level realism, empirical discipline, and craft.</p>
      <div class="scorecard-grid">${scoreHtml}</div>

      <h2 class="section-heading">6 Cross-Cutting Forensic Defects Resolved</h2>
      <p class="section-sub">Systemic manuscript-wide issues uncovered by automated auditing and eliminated across all 22 chapters.</p>
      <div class="ccf-grid">${ccfHtml}</div>

      <h2 class="section-heading">Chapter-by-Chapter 2nd Edition Revision Log (All 22 Chapters)</h2>
      <p class="section-sub">Expand any chapter to inspect the exact editorial mandates applied during the Wave 2 rewrite.</p>
      <div class="sources-list">${revLogHtml}</div>
    </div>
  `;
}

/* ==========================================================================
   VIEW 4: PDF Bookshelf (23), 198-Resource Media Room, 70 Sources & 66 LinkedIn
   ========================================================================== */
function renderLibrary() {
  const idx = STATE.index;
  const tab = STATE.libraryTab;

  let bodyHtml = "";
  if (tab === "pdfs") {
    const sections = ["All", ...idx.website_sections.map((s) => s.name)];
    const shownChaps =
      STATE.pdfFilter === "All"
        ? idx.chapters
        : idx.chapters.filter((c) => c.website_section === STATE.pdfFilter);

    bodyHtml = `
      <div class="pdf-cover-banner">
        <img src="${esc(idx.author.cover_art)}" alt="The Age of AI Agents Book Cover" class="pdf-cover-thumb" />
        <div>
          <span class="eyebrow" style="margin-bottom:4px;">Collector's Edition Print Frontispiece</span>
          <h2 style="font-family:var(--font-serif);font-size:1.45rem;margin:0 0 6px;">Full Book Cover PDF — The Age of AI Agents (2nd Edition)</h2>
          <p style="font-size:0.9rem;color:var(--ink-secondary);margin:0 0 14px;">
            Print-ready 8.5&times;11&Prime; collector's edition cover featuring Satya Gunampalli's author portrait, G5 InfoTech crest, edition stats, and 4-Publishing-House endorsement colophon (${idx.cover_pdf_kb ? `${idx.cover_pdf_kb} KB` : "High-Res PDF"}).
          </p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <a href="${esc(idx.cover_pdf)}" download class="btn btn-primary">Download Book Cover PDF ↓</a>
            <a href="${esc(idx.drive_root_url)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">Open Complete Google Drive Repository ↗</a>
          </div>
        </div>
      </div>

      <div class="pill-tabs">
        ${sections
          .map((s) => `<button type="button" class="pill-tab ${STATE.pdfFilter === s ? "active" : ""}" data-pdf-sec="${esc(s)}">${esc(s)}</button>`)
          .join("")}
      </div>

      <div class="pdf-grid">
        ${shownChaps
          .map(
            (c) => `
          <article class="pdf-card">
            <div class="pdf-card-head">
              <span style="color:var(--teal);font-weight:700;">CHAPTER ${esc(c.chapter_number)}</span>
              <span>${c.pdf_size_kb ? `${c.pdf_size_kb} KB PDF` : "PDF Ready"}</span>
            </div>
            <h3 class="pdf-card-title">${esc(c.title)}</h3>
            <p style="font-size:0.8rem;color:var(--ink-secondary);margin:0;">${c.body_words.toLocaleString()} words &middot; ${c.reading_time_min} min read &middot; Includes Diagrams, 9 Resources &amp; Printable Mastery Key</p>
            <div class="pdf-card-foot">
              <a href="#chapter/${esc(c.slug)}" class="btn-ghost-xs">Read Interactive →</a>
              <a href="${esc(c.pdf_file)}" download class="btn-pdf-primary">Download PDF ↓</a>
            </div>
          </article>`
          )
          .join("")}
      </div>
    `;
  } else if (tab === "media") {
    const all = idx.media_library || [];
    const q = STATE.mediaQuery.trim().toLowerCase();
    const filtered = all.filter((m) => {
      const kOk = STATE.mediaKind === "all" || m.kind === STATE.mediaKind;
      const cOk = STATE.mediaChapter === "all" || m.chapter_number === STATE.mediaChapter;
      const qOk = !q || `${m.title} ${m.creator} ${m.note} ${m.chapter_title} ch ${m.chapter_number}`.toLowerCase().includes(q);
      return kOk && cOk && qOk;
    });
    const kindLabel = (k) => (k === "video" ? "▶ YouTube Talk" : k === "blog" ? "✍ Blog" : "📄 White Paper");

    bodyHtml = `
      <div class="filter-bar">
        <input type="search" id="media-search-input" class="search-box-inline" placeholder="Search 198 talks, blogs & papers by speaker, topic, vendor, or protocol…" value="${esc(STATE.mediaQuery)}" />
        <select id="media-chap-select" class="mobile-chap-select" style="width:auto;min-width:210px;" aria-label="Filter by chapter">
          <option value="all" ${STATE.mediaChapter === "all" ? "selected" : ""}>All 22 Chapters</option>
          ${idx.chapters
            .map((c) => `<option value="${esc(c.chapter_number)}" ${STATE.mediaChapter === c.chapter_number ? "selected" : ""}>Ch ${c.chapter_number}: ${esc(c.title.split(":")[0])}</option>`)
            .join("")}
        </select>
      </div>
      <div class="pill-tabs">
        <button type="button" class="pill-tab ${STATE.mediaKind === "all" ? "active" : ""}" data-mk="all">All Media (${all.length})</button>
        <button type="button" class="pill-tab ${STATE.mediaKind === "video" ? "active" : ""}" data-mk="video">▶ YouTube Talks (${idx.stats.curated_videos})</button>
        <button type="button" class="pill-tab ${STATE.mediaKind === "blog" ? "active" : ""}" data-mk="blog">✍ Blogs (${idx.stats.curated_blogs})</button>
        <button type="button" class="pill-tab ${STATE.mediaKind === "paper" ? "active" : ""}" data-mk="paper">📄 White Papers (${idx.stats.curated_papers})</button>
      </div>
      <p style="font-size:0.84rem;color:var(--ink-muted);margin:0 0 16px;">Showing <strong>${filtered.length}</strong> of ${all.length} verified curated resources.</p>
      <div class="resource-grid">
        ${filtered
          .map(
            (m) => `
          <article class="resource-card">
            <div class="res-kind-row">
              <span class="res-kind-badge res-kind-${m.kind}">${kindLabel(m.kind)}</span>
              <a href="#chapter/${esc(m.chapter_slug)}" style="font-family:var(--font-mono);font-size:0.68rem;color:var(--navy);font-weight:700;">CH ${esc(m.chapter_number)}</a>
            </div>
            <a href="${esc(m.url)}" target="_blank" rel="noopener noreferrer" class="res-card-title">${esc(m.title)}</a>
            ${m.creator ? `<div class="res-card-creator">${esc(m.creator)}${m.date ? ` &middot; ${esc(m.date)}` : ""}</div>` : ""}
            <p class="res-card-note">${esc(m.note)}</p>
            <a href="${esc(m.url)}" target="_blank" rel="noopener noreferrer" class="res-card-link">Open Resource ↗</a>
          </article>`
          )
          .join("")}
      </div>
    `;
  } else if (tab === "sources") {
    bodyHtml = buildSourcesInnerHtml();
  } else {
    bodyHtml = buildLinkedInInnerHtml();
  }

  $("#app-main").innerHTML = `
    <div class="page-wrap">
      <span class="eyebrow">2nd Edition Publishing Vault &middot; Offline PDFs + Verified Research</span>
      <h1 class="page-title">PDF Bookshelf, Curated Media Room &amp; Research Vault</h1>
      <p class="page-lead" style="margin-bottom:22px;">
        Download print-ready PDFs for every chapter, explore all 198 curated YouTube talks, blogs, and white papers, audit the 70 primary citations, or grab LinkedIn thought-leadership hooks.
      </p>

      <div class="lab-subtabs" style="margin-bottom:26px;">
        <button type="button" class="lab-tab-btn ${tab === "pdfs" ? "active" : ""}" data-lib-tab="pdfs">PDF Bookshelf (${idx.stats.pdfs})</button>
        <button type="button" class="lab-tab-btn ${tab === "media" ? "active" : ""}" data-lib-tab="media">Curated Media (${idx.stats.curated_resources})</button>
        <button type="button" class="lab-tab-btn ${tab === "sources" ? "active" : ""}" data-lib-tab="sources">Primary Sources (${idx.stats.sources})</button>
        <button type="button" class="lab-tab-btn ${tab === "linkedin" ? "active" : ""}" data-lib-tab="linkedin">LinkedIn Studio (${idx.stats.linkedin_hooks})</button>
      </div>

      ${bodyHtml}
    </div>
  `;

  $$("[data-lib-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      STATE.libraryTab = btn.dataset.libTab;
      renderLibrary();
    });
  });

  if (tab === "pdfs") {
    $$("[data-pdf-sec]").forEach((btn) => {
      btn.addEventListener("click", () => {
        STATE.pdfFilter = btn.dataset.pdfSec;
        renderLibrary();
      });
    });
  } else if (tab === "media") {
    const inp = $("#media-search-input");
    if (inp) {
      inp.addEventListener("input", (e) => {
        STATE.mediaQuery = e.target.value;
        renderLibrary();
        const fInp = $("#media-search-input");
        fInp.focus();
        fInp.setSelectionRange(fInp.value.length, fInp.value.length);
      });
    }
    const sel = $("#media-chap-select");
    if (sel) {
      sel.addEventListener("change", () => {
        STATE.mediaChapter = sel.value;
        renderLibrary();
      });
    }
    $$("[data-mk]").forEach((btn) => {
      btn.addEventListener("click", () => {
        STATE.mediaKind = btn.dataset.mk;
        renderLibrary();
      });
    });
  } else if (tab === "sources") {
    bindSourcesEvents();
  } else {
    bindLinkedInEvents();
  }
}

function buildSourcesInnerHtml() {
  const all = STATE.index.sources;
  const q = STATE.sourceQuery.trim().toLowerCase();
  const filtered = all.filter((s) => {
    const tierMatch = STATE.sourceTier === "All" || s.reliability.startsWith(STATE.sourceTier);
    const qMatch =
      !q ||
      s.title.toLowerCase().includes(q) ||
      s.publisher.toLowerCase().includes(q) ||
      s.key_findings.toLowerCase().includes(q) ||
      s.id.toLowerCase().includes(q);
    return tierMatch && qMatch;
  });

  const rowsHtml = filtered
    .map(
      (s) => `
      <article class="source-row">
        <div class="source-row-top">
          <div>
            <span class="source-id">${esc(s.id)}</span> &nbsp;
            <a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" class="source-title">${esc(s.title)} ↗</a>
          </div>
          <span class="mbadge ${s.reliability.startsWith("Tier 1") ? "mb-deployed" : s.reliability.startsWith("Tier 2") ? "mb-emerging" : "mb-projection"}">${esc(s.reliability.split(" - ")[0])}</span>
        </div>
        <p class="source-finding">${esc(s.key_findings)}</p>
        <div class="source-meta">
          <span>Publisher: ${esc(s.publisher)}</span>
          <span>Published: ${esc(s.publication_date)}</span>
          <span>Verified: ${esc(s.date_accessed)}</span>
          <span>Chapters: ${(s.modules || []).join(", ")}</span>
        </div>
      </article>`
    )
    .join("");

  return `
    <div class="filter-bar">
      <input type="search" id="sources-search-input" class="search-box-inline" placeholder="Filter 70 primary sources by keyword, vendor, CVE, paper, or SRC ID…" value="${esc(STATE.sourceQuery)}" />
      <div class="pill-tabs" style="margin:0;">
        ${["All", "Tier 1", "Tier 2", "Tier 3"]
          .map((t) => `<button type="button" class="pill-tab ${STATE.sourceTier === t ? "active" : ""}" data-src-tier="${t}">${t}</button>`)
          .join("")}
      </div>
    </div>
    <p style="font-size:0.84rem;color:var(--ink-muted);margin:0 0 14px;">Showing <strong>${filtered.length}</strong> of ${all.length} verified primary sources.</p>
    <div class="sources-list">${rowsHtml}</div>
  `;
}

function bindSourcesEvents() {
  const inp = $("#sources-search-input");
  if (inp) {
    inp.addEventListener("input", (e) => {
      STATE.sourceQuery = e.target.value;
      renderLibrary();
      const f = $("#sources-search-input");
      f.focus();
      f.setSelectionRange(f.value.length, f.value.length);
    });
  }
  $$("[data-src-tier]").forEach((btn) => {
    btn.addEventListener("click", () => {
      STATE.sourceTier = btn.dataset.srcTier;
      renderLibrary();
    });
  });
}

function buildLinkedInInnerHtml() {
  const all = STATE.index.linkedin_feed;
  const sections = ["All", ...STATE.index.website_sections.map((s) => s.name)];
  const filtered = STATE.linkedinSection === "All" ? all : all.filter((x) => x.website_section === STATE.linkedinSection);

  const cardsHtml = filtered
    .map(
      (item, i) => `
      <article class="li-card">
        <div style="display:flex;justify-content:space-between;align-items:center;font-family:var(--font-mono);font-size:0.72rem;color:var(--ink-muted);">
          <span style="color:var(--teal);font-weight:700;">${esc(item.id)} &middot; CH ${esc(item.chapter_number)}</span>
          <span>${esc(item.website_section)}</span>
        </div>
        <p class="li-hook-text">“${esc(item.hook)}”</p>
        <div class="li-card-foot">
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn-ghost-xs" data-zoom-src="${esc(item.diagram_png)}" data-zoom-alt="Visual for ${esc(item.chapter_title)}">Preview Visual</button>
            <a href="#chapter/${esc(item.chapter_slug)}" class="btn-ghost-xs">Chapter ${esc(item.chapter_number)} →</a>
          </div>
          <button type="button" class="btn-ghost-xs" data-copy-li="${i}" style="color:var(--navy);font-weight:700;">Copy Post Draft</button>
        </div>
      </article>`
    )
    .join("");

  return `
    <div class="pill-tabs">
      ${sections
        .map((s) => `<button type="button" class="pill-tab ${STATE.linkedinSection === s ? "active" : ""}" data-li-sec="${esc(s)}">${esc(s)}</button>`)
        .join("")}
    </div>
    <div class="linkedin-grid">${cardsHtml}</div>
  `;
}

function bindLinkedInEvents() {
  const all = STATE.index.linkedin_feed;
  const filtered = STATE.linkedinSection === "All" ? all : all.filter((x) => x.website_section === STATE.linkedinSection);
  $$("[data-li-sec]").forEach((btn) => {
    btn.addEventListener("click", () => {
      STATE.linkedinSection = btn.dataset.liSec;
      renderLibrary();
    });
  });
  $$("[data-zoom-src]").forEach((el) => {
    el.addEventListener("click", () => openLightbox(el.dataset.zoomSrc, el.dataset.zoomAlt));
  });
  $$("[data-copy-li]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = filtered[Number(btn.dataset.copyLi)];
      if (!item) return;
      const draft = `${item.hook}\n\nFrom Chapter ${item.chapter_number} ("${item.chapter_title}") of The Age of AI Agents (2nd Editorial Edition) by Satya Gunampalli.\nRead & download the chapter PDF: https://satya-ai-guru.github.io/age-of-ai-agents/#chapter/${item.chapter_slug}\n\n#AIAgents #EnterpriseAI #AIArchitecture #DigitalTransformation`;
      copyText(draft, `Copied ${item.id} LinkedIn draft`);
    });
  });
}

/* ==========================================================================
   VIEW 5: Architectural Tradeoffs Playbook (10 Decisions)
   ========================================================================== */
function renderTradeoffs() {
  const idx = STATE.index;
  const chapByNum = new Map(idx.chapters.map((c) => [c.chapter_number, c]));
  const srcById = new Map(idx.sources.map((s) => [s.id, s]));

  const categories = ["All", ...Array.from(new Set(idx.tradeoffs.map((t) => t.category)))];
  const filtered =
    STATE.tradeoffFilter === "All"
      ? idx.tradeoffs
      : idx.tradeoffs.filter((t) => t.category === STATE.tradeoffFilter);

  const cardsHtml = filtered
    .map((t, i) => {
      const evLinks = t.evidence
        .map((id) => {
          const s = srcById.get(id);
          return s ? `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" class="btn-ghost-xs" title="${esc(s.title)}">${esc(id)} ↗</a>` : "";
        })
        .join("");

      const chapLinks = t.related_chapters
        .map((num) => {
          const c = chapByNum.get(num);
          return c ? `<a href="#chapter/${esc(c.slug)}" class="chap-chip">Ch ${num}</a>` : "";
        })
        .join("");

      const howHtml = esc(t.how_to_think).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");

      return `
        <article class="tradeoff-card" id="tradeoff-${esc(t.id)}">
          <div class="tradeoff-top">
            <span class="tradeoff-cat">Decision ${String(i + 1).padStart(2, "0")} &middot; ${esc(t.category)}</span>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">${chapLinks}</div>
          </div>
          <h2 class="tradeoff-title">${esc(t.title)}</h2>
          <p class="tradeoff-q">“${esc(t.executive_question)}”</p>

          <div class="tradeoff-compare">
            <div class="option-col">
              <h3 class="option-name">Option A: ${esc(t.option_a.name)}</h3>
              <div class="option-sublabel pro">Where It Wins</div>
              <ul>${t.option_a.strengths.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
              <div class="option-sublabel con">Where It Breaks</div>
              <ul>${t.option_a.risks.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
            </div>
            <div class="option-col">
              <h3 class="option-name">Option B: ${esc(t.option_b.name)}</h3>
              <div class="option-sublabel pro">Where It Wins</div>
              <ul>${t.option_b.strengths.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
              <div class="option-sublabel con">Where It Breaks</div>
              <ul>${t.option_b.risks.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
            </div>
          </div>

          <div class="verdict-box">
            <div class="verdict-label">How to Think About It — Recommended Architectural Synthesis</div>
            <div>${howHtml}</div>
          </div>

          <div class="tradeoff-footer">
            <span>Verified Empirical Sources:</span>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">${evLinks}</div>
          </div>
        </article>`;
    })
    .join("");

  $("#app-main").innerHTML = `
    <div class="page-wrap">
      <span class="eyebrow">Engineering Director &amp; Principal Architect Playbook</span>
      <h1 class="page-title">10 Core Enterprise AI Agent Architectural Tradeoffs</h1>
      <p class="page-lead" style="margin-bottom:26px;">
        Every enterprise AI platform fails or succeeds at these ten decision boundaries. Each brief frames the executive question, weighs verified production pros and failure modes, and gives a clear architectural synthesis backed by primary 2025–2026 evidence.
      </p>

      <div class="pill-tabs" id="tradeoff-filter-bar">
        ${categories
          .map(
            (cat) =>
              `<button type="button" class="pill-tab ${STATE.tradeoffFilter === cat ? "active" : ""}" data-tf-cat="${esc(cat)}">${esc(cat)}</button>`
          )
          .join("")}
      </div>

      <div class="tradeoff-list">${cardsHtml}</div>
    </div>
  `;

  $$("[data-tf-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      STATE.tradeoffFilter = btn.dataset.tfCat;
      renderTradeoffs();
    });
  });
}

/* ==========================================================================
   VIEW 6: Kestrel Systems Inc. Interactive Enterprise Explorer + FinOps Modeler
   ========================================================================== */
function renderKestrel() {
  const idx = STATE.index;
  const personas = idx.kestrel_personas;
  const active = personas.find((p) => p.id === STATE.activePersonaId) || personas[0];
  const chapByNum = new Map(idx.chapters.map((c) => [c.chapter_number, c]));

  const depts = [
    ["300", "Engineering & IT"],
    ["150", "Sales"],
    ["150", "Operations"],
    ["100", "Marketing"],
    ["75", "Finance"],
    ["75", "Product & TPM"],
    ["75", "Customer Support"],
    ["50", "Human Resources"],
    ["25", "Exec, Legal & Risk"],
  ];

  const personaListHtml = personas
    .map(
      (p) => `
      <button type="button" class="persona-btn ${p.id === active.id ? "active" : ""}" data-persona-id="${esc(p.id)}" id="persona-btn-${esc(p.id)}">
        <span class="persona-btn-name">${esc(p.name)}</span>
        <span class="persona-btn-role">${esc(p.role)}</span>
      </button>`
    )
    .join("");

  const traceHtml = active.workflow_trace
    .map(
      (st) => `
      <div class="trace-step">
        <div class="trace-head">${esc(st.step)} &middot; ${esc(st.actor)}</div>
        <p class="trace-body">${esc(st.action)}</p>
      </div>`
    )
    .join("");

  const relChaps = active.related_chapters
    .map((num) => {
      const c = chapByNum.get(num);
      return c ? `<a href="#chapter/${esc(c.slug)}" class="chap-chip">Ch ${num}: ${esc(c.title.split(":")[0])}</a>` : "";
    })
    .join("");

  $("#app-main").innerHTML = `
    <div class="page-wrap">
      <span class="eyebrow">Interactive 1,000-Employee Reference Enterprise &middot; Project Helios</span>
      <h1 class="page-title">Kestrel Systems Inc. — Permission-Aware Agent Workforce Explorer</h1>
      <p class="page-lead">
        Click any employee below to inspect their Personal AI Agent, collaborating departmental agents, exact <strong>OpenFGA ReBAC authorization boundary</strong> (what their agent can see vs. what PAOI blocks), background cron jobs, and step-by-step live execution trace.
      </p>

      <div class="headcount-strip">
        ${depts.map(([n, d]) => `<div class="dept-stat"><strong>${n}</strong><span>${d}</span></div>`).join("")}
      </div>

      <div class="kestrel-grid">
        <div class="persona-list" role="tablist" aria-label="Kestrel Systems employees">
          ${personaListHtml}
        </div>

        <section class="persona-detail" id="persona-detail-panel">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;border-bottom:1px solid var(--border);padding-bottom:16px;margin-bottom:18px;">
            <div>
              <span class="eyebrow" style="margin-bottom:4px;">${esc(active.department)}</span>
              <h2 style="font-family:var(--font-serif);font-size:1.55rem;margin:0 0 4px;">${esc(active.name)} — ${esc(active.role)}</h2>
              <div style="font-size:0.88rem;color:var(--ink-secondary);"><strong>Focus:</strong> ${esc(active.initiative)}</div>
            </div>
            <div style="background:var(--bg-subtle);border:1px solid var(--border);border-radius:8px;padding:10px 14px;font-size:0.82rem;">
              <div style="font-family:var(--font-mono);font-size:0.68rem;color:var(--teal);font-weight:700;text-transform:uppercase;">Dedicated Agent</div>
              <strong>${esc(active.personal_agent)}</strong>
            </div>
          </div>

          <div style="margin-bottom:14px;font-size:0.88rem;">
            <strong>Collaborating Departmental Agents (A2A):</strong>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">
              ${active.collaborating_agents.map((a) => `<span class="chap-chip">${esc(a)}</span>`).join("")}
            </div>
          </div>

          <div class="paoi-split">
            <div class="paoi-box paoi-allow">
              <h4>Authorized Systems (RFC 8693 Scoped)</h4>
              <ul>${active.authorized_systems.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
            </div>
            <div class="paoi-box paoi-deny">
              <h4>Strictly Blocked by PAOI / OpenFGA ReBAC</h4>
              <ul>${active.blocked_by_paoi.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
            </div>
          </div>

          <div style="margin:20px 0;">
            <h3 style="font-family:var(--font-serif);font-size:1.1rem;margin:0 0 8px;">Always-On Background Jobs (Temporal Durable Execution)</h3>
            <ul style="margin:0;padding-left:1.3em;font-size:0.88rem;color:var(--ink-secondary);">
              ${active.background_jobs.map((j) => `<li style="margin-bottom:4px;">${esc(j)}</li>`).join("")}
            </ul>
          </div>

          <div style="margin:22px 0;">
            <h3 style="font-family:var(--font-serif);font-size:1.1rem;margin:0 0 8px;">Live Execution &amp; Authorization Trace</h3>
            <div class="trace-timeline">${traceHtml}</div>
          </div>

          <div style="padding-top:14px;border-top:1px solid var(--border);display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-family:var(--font-mono);font-size:0.74rem;color:var(--ink-muted);">Deep-Dive Chapters:</span>
            ${relChaps}
          </div>
        </section>
      </div>

      <section class="finops-card" id="finops-simulator">
        <span class="eyebrow">Interactive Chapter 14 FinOps Cost Modeler &middot; Illustrative Model</span>
        <h2 class="section-heading" style="margin-bottom:6px;">Enterprise Agent Infrastructure &amp; Unit Economics Simulator</h2>
        <p class="section-sub" style="margin-bottom:16px;">
          Model how scale and architectural optimizations—<strong>KV Prompt Caching</strong>, <strong>70/30 Tiered Model Routing</strong>, and <strong>Firecracker MicroVM Hibernation</strong>—reshape monthly run-rate across 100 to 10,000 employees.
        </p>

        <div class="finops-controls">
          <div class="slider-row">
            <label for="finops-emp-slider" style="font-weight:600;font-size:0.9rem;">
              Organization Size: <span id="finops-emp-label" style="font-family:var(--font-mono);color:var(--teal);">${STATE.finops.employees.toLocaleString()} employees</span>
            </label>
            <input type="range" id="finops-emp-slider" min="100" max="10000" step="100" value="${STATE.finops.employees}" />
            <div style="display:flex;justify-content:space-between;font-family:var(--font-mono);font-size:0.72rem;color:var(--ink-muted);">
              <span>100 (Growth)</span><span>1,000 (Kestrel Ref)</span><span>5,000</span><span>10,000 (Global)</span>
            </div>
          </div>

          <div class="toggle-checks">
            <label><input type="checkbox" id="opt-caching" ${STATE.finops.caching ? "checked" : ""} /> <span><strong>KV Prompt Caching</strong> (&gt;75% hit rate; cuts input tokens ~55%)</span></label>
            <label><input type="checkbox" id="opt-routing" ${STATE.finops.routing ? "checked" : ""} /> <span><strong>70/30 Model Routing</strong> (Flash/mini workhorse + Frontier escalation)</span></label>
            <label><input type="checkbox" id="opt-hibernation" ${STATE.finops.hibernation ? "checked" : ""} /> <span><strong>Firecracker Hibernation</strong> (Zero idle desktop compute burn)</span></label>
          </div>
        </div>

        <div class="finops-readout-grid" id="finops-readouts"></div>
        <div class="cost-bar-track" id="finops-bar"></div>
        <div class="cost-legend" id="finops-legend"></div>
      </section>
    </div>
  `;

  $$("[data-persona-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      STATE.activePersonaId = btn.dataset.personaId;
      renderKestrel();
    });
  });

  const slider = $("#finops-emp-slider");
  const cCache = $("#opt-caching");
  const cRoute = $("#opt-routing");
  const cHib = $("#opt-hibernation");

  const recalc = () => {
    STATE.finops.employees = Number(slider.value);
    STATE.finops.caching = cCache.checked;
    STATE.finops.routing = cRoute.checked;
    STATE.finops.hibernation = cHib.checked;
    $("#finops-emp-label").textContent = `${STATE.finops.employees.toLocaleString()} employees`;
    updateFinopsReadout();
  };

  slider.addEventListener("input", recalc);
  cCache.addEventListener("change", recalc);
  cRoute.addEventListener("change", recalc);
  cHib.addEventListener("change", recalc);
  updateFinopsReadout();
}

function updateFinopsReadout() {
  const { employees, caching, routing, hibernation } = STATE.finops;
  const t = Math.log10(employees / 100) / 2;
  const lerp = (a, b, c) => (t <= 0.5 ? a + (b - a) * (t * 2) : b + (c - b) * ((t - 0.5) * 2));

  let llm = lerp(48, 36, 28);
  let desk = lerp(24, 18, 13);
  const data = lerp(16, 11, 7);
  const ops = lerp(32, 17, 10);

  if (!caching) llm *= 1.85;
  if (!routing) llm *= 1.95;
  if (!hibernation) desk *= 2.8;

  const perEmp = Math.round(llm + desk + data + ops);
  const monthlyTotal = perEmp * employees;
  const annualTotal = monthlyTotal * 12;

  const pct = (v) => Math.max(4, Math.round((v / (llm + desk + data + ops)) * 100));

  $("#finops-readouts").innerHTML = `
    <div class="metric-tile">
      <div class="metric-val">$${perEmp}</div>
      <div class="metric-label">Modeled Cost / Employee / Month</div>
    </div>
    <div class="metric-tile">
      <div class="metric-val">$${(monthlyTotal / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 })}K</div>
      <div class="metric-label">Total Monthly Run-Rate</div>
    </div>
    <div class="metric-tile">
      <div class="metric-val">$${(annualTotal / 1e6).toFixed(2)}M</div>
      <div class="metric-label">Annualized Infrastructure Envelope</div>
    </div>
    <div class="metric-tile">
      <div class="metric-val">${caching && routing && hibernation ? "Optimized" : "Unoptimized"}</div>
      <div class="metric-label">Architecture Efficiency Posture</div>
    </div>
  `;

  $("#finops-bar").innerHTML = `
    <div class="cost-seg" style="width:${pct(llm)}%;background:#0f2942;" title="LLM Inference: $${Math.round(llm)}/emp/mo"></div>
    <div class="cost-seg" style="width:${pct(desk)}%;background:#0e7c7b;" title="Cloud Desktops: $${Math.round(desk)}/emp/mo"></div>
    <div class="cost-seg" style="width:${pct(data)}%;background:#3b82f6;" title="Vector/KG/Memory: $${Math.round(data)}/emp/mo"></div>
    <div class="cost-seg" style="width:${pct(ops)}%;background:#b45309;" title="Orchestration & Ops: $${Math.round(ops)}/emp/mo"></div>
  `;

  $("#finops-legend").innerHTML = `
    <span><i class="legend-dot" style="background:#0f2942;"></i>LLM Inference: <strong>$${Math.round(llm)}/emp</strong></span>
    <span><i class="legend-dot" style="background:#0e7c7b;"></i>Cloud Desktops: <strong>$${Math.round(desk)}/emp</strong></span>
    <span><i class="legend-dot" style="background:#3b82f6;"></i>Vector + KG + Memory: <strong>$${Math.round(data)}/emp</strong></span>
    <span><i class="legend-dot" style="background:#b45309;"></i>Orchestration &amp; Ops: <strong>$${Math.round(ops)}/emp</strong></span>
  `;
}

/* ==========================================================================
   VIEW 7: Architecture Diagrams Gallery (All 21 Blueprints)
   ========================================================================== */
function renderDiagrams() {
  const list = STATE.index.diagrams;
  const filtered =
    STATE.diagramFilter === "mandatory"
      ? list.filter((d) => d.mandatory)
      : STATE.diagramFilter === "chapter"
      ? list.filter((d) => !d.mandatory)
      : list;

  const cardsHtml = filtered
    .map(
      (d, i) => `
      <article class="diagram-card">
        <div class="diagram-thumb" data-zoom-src="${esc(d.png)}" data-zoom-alt="${esc(d.display_title)}">
          <img src="${esc(d.png)}" alt="${esc(d.display_title)}" loading="lazy" />
        </div>
        <div class="diagram-card-body">
          <div style="display:flex;justify-content:space-between;align-items:center;font-family:var(--font-mono);font-size:0.72rem;color:var(--ink-muted);">
            <span>CHAPTER ${esc(d.chapter_number)} &middot; ${esc(d.website_section)}</span>
            ${d.mandatory ? `<span class="mbadge mb-deployed">CORE BLUEPRINT</span>` : `<span class="mbadge mb-projection">CHAPTER VISUAL</span>`}
          </div>
          <h3 class="diagram-card-title">${esc(d.display_title)}</h3>
          <div class="diagram-card-actions">
            <button type="button" class="btn-ghost-xs" data-zoom-src="${esc(d.png)}" data-zoom-alt="${esc(d.display_title)}">Zoom Full Screen</button>
            <button type="button" class="btn-ghost-xs" data-copy-mmd-idx="${i}">Copy Mermaid .mmd</button>
            <a href="#chapter/${esc(d.chapter_slug)}" class="btn-ghost-xs">Read Ch ${esc(d.chapter_number)} →</a>
          </div>
        </div>
      </article>`
    )
    .join("");

  $("#app-main").innerHTML = `
    <div class="page-wrap">
      <span class="eyebrow">Visual Systems Blueprints &middot; Vector SVG + Editable Mermaid</span>
      <h1 class="page-title">Enterprise AI Agent Architecture Diagrams (${list.length} Blueprints)</h1>
      <p class="page-lead" style="margin-bottom:24px;">
        Inspect every system layer from individual personal agents and execution loops to PAOI Knowledge Graphs, Firecracker cloud desktops, and Zero-Trust security. Click any diagram to zoom full screen or copy its editable Mermaid source.
      </p>

      <div class="pill-tabs">
        <button type="button" class="pill-tab ${STATE.diagramFilter === "all" ? "active" : ""}" data-df="all">All Diagrams (${list.length})</button>
        <button type="button" class="pill-tab ${STATE.diagramFilter === "mandatory" ? "active" : ""}" data-df="mandatory">13 Core Reference Blueprints</button>
        <button type="button" class="pill-tab ${STATE.diagramFilter === "chapter" ? "active" : ""}" data-df="chapter">8 Chapter Frameworks</button>
      </div>

      <div class="diagrams-grid">${cardsHtml}</div>
    </div>
  `;

  $$("[data-df]").forEach((btn) => {
    btn.addEventListener("click", () => {
      STATE.diagramFilter = btn.dataset.df;
      renderDiagrams();
    });
  });
  $$("[data-zoom-src]").forEach((el) => {
    el.addEventListener("click", () => openLightbox(el.dataset.zoomSrc, el.dataset.zoomAlt));
  });
  $$("[data-copy-mmd-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const d = filtered[Number(btn.dataset.copyMmdIdx)];
      if (d?.mermaid) copyText(d.mermaid, `Copied ${d.id}.mmd`);
    });
  });
}

/* ==========================================================================
   Global Command Search & Diagram Lightbox
   ========================================================================== */
function openSearch() {
  const modal = $("#search-modal");
  modal.classList.remove("hidden");
  const inp = $("#global-search-input");
  inp.value = "";
  renderSearchHits("");
  setTimeout(() => inp.focus(), 20);
}

function closeSearch() {
  $("#search-modal").classList.add("hidden");
}

function renderSearchHits(query) {
  const q = query.trim().toLowerCase();
  const idx = STATE.index;
  const hits = [];

  if (!q) {
    hits.push({
      type: "Editorial Board",
      title: "4-Publishing-House Editorial Reviews (O'Reilly, HBR, MIT, Stripe Press)",
      sub: "6-Dimension Scorecard (7.9 → 9.4 / 10) & 22-Chapter Revision Log",
      href: "#reviews",
    });
    hits.push({
      type: "PDF Bookshelf",
      title: "Download Book Cover PDF + All 22 Chapter PDFs",
      sub: "Print-ready Collector's Edition PDFs with diagrams & Mastery Labs",
      href: "#library/pdfs",
    });
    idx.chapters.slice(0, 6).forEach((c) => {
      hits.push({
        type: `Chapter ${c.chapter_number}`,
        title: c.title,
        sub: c.executive_takeaway,
        href: `#chapter/${c.slug}`,
      });
    });
  } else {
    idx.chapters.forEach((c) => {
      const blob = `${c.chapter_number} ${c.title} ${c.subtitle} ${c.executive_takeaway} ${c.engineering_deep_dive} ${c.search_excerpt}`.toLowerCase();
      if (blob.includes(q)) {
        hits.push({ type: `Chapter ${c.chapter_number}`, title: c.title, sub: c.subtitle, href: `#chapter/${c.slug}` });
      }
    });
    (idx.media_library || []).forEach((m) => {
      const blob = `${m.kind} ${m.title} ${m.creator} ${m.note} ch ${m.chapter_number}`.toLowerCase();
      if (blob.includes(q)) {
        hits.push({
          type: `${m.kind.toUpperCase()} · CH ${m.chapter_number}`,
          title: m.title,
          sub: `${m.creator ? m.creator + " — " : ""}${m.note}`,
          href: m.url,
          external: true,
        });
      }
    });
    idx.tradeoffs.forEach((t) => {
      const blob = `${t.title} ${t.category} ${t.executive_question} ${t.how_to_think}`.toLowerCase();
      if (blob.includes(q)) {
        hits.push({ type: "Tradeoff", title: t.title, sub: t.executive_question, href: "#tradeoffs" });
      }
    });
    idx.kestrel_personas.forEach((p) => {
      const blob = `${p.name} ${p.role} ${p.department} ${p.initiative} ${p.personal_agent}`.toLowerCase();
      if (blob.includes(q)) {
        hits.push({ type: "Kestrel Persona", title: `${p.name} — ${p.role}`, sub: p.initiative, href: "#kestrel", personaId: p.id });
      }
    });
    idx.sources.forEach((s) => {
      const blob = `${s.id} ${s.title} ${s.publisher} ${s.key_findings}`.toLowerCase();
      if (blob.includes(q)) {
        hits.push({ type: s.id, title: s.title, sub: `${s.publisher} (${s.publication_date})`, href: s.url, external: true });
      }
    });
  }

  const container = $("#global-search-results");
  if (!hits.length) {
    container.innerHTML = `<div style="padding:20px;text-align:center;color:var(--ink-muted);font-size:0.9rem;">No matches found for “${esc(query)}”.</div>`;
    return;
  }

  container.innerHTML = hits
    .slice(0, 20)
    .map(
      (h) => `
      <a href="${esc(h.href)}" class="search-hit" ${h.external ? 'target="_blank" rel="noopener noreferrer"' : ""} ${h.personaId ? `data-hit-persona="${esc(h.personaId)}"` : ""}>
        <span class="search-hit-type">${esc(h.type)}</span>
        <span class="search-hit-title">${esc(h.title)}</span>
        <span class="search-hit-sub">${esc(h.sub)}</span>
      </a>`
    )
    .join("");

  $$(".search-hit", container).forEach((a) => {
    a.addEventListener("click", () => {
      if (a.dataset.hitPersona) STATE.activePersonaId = a.dataset.hitPersona;
      closeSearch();
    });
  });
}

function openLightbox(src, title) {
  $("#lightbox-img").src = src;
  $("#lightbox-img").alt = title || "Architecture diagram";
  $("#lightbox-title").textContent = title || "Architecture Diagram";
  $("#lightbox-open-raw").href = src;
  $("#lightbox-modal").classList.remove("hidden");
}

function closeLightbox() {
  $("#lightbox-modal").classList.add("hidden");
}

function bindLensButtons(root = document) {
  $$("[data-lens-opt]", root).forEach((btn) => {
    if (btn._lensBound) return;
    btn._lensBound = true;
    btn.addEventListener("click", () => applyLens(btn.dataset.lensOpt, true));
  });
}

/* ==========================================================================
   Scroll Progress & Bootstrap
   ========================================================================== */
window.addEventListener("scroll", () => {
  const bar = $("#reading-progress");
  if (!bar) return;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const pct = max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0;
  bar.style.width = `${pct}%`;
});

async function init() {
  applyTheme(STATE.theme);
  bindLensButtons(document);
  applyLens(STATE.lens, false);

  $("#theme-toggle-btn").addEventListener("click", () => {
    applyTheme(STATE.theme === "dark" ? "light" : "dark");
  });

  $("#mobile-nav-toggle").addEventListener("click", () => {
    const drawer = $("#mobile-nav-drawer");
    const open = !drawer.classList.toggle("hidden");
    $("#mobile-nav-toggle").setAttribute("aria-expanded", String(open));
  });

  $("#open-search-btn").addEventListener("click", openSearch);
  $("#close-search-btn").addEventListener("click", closeSearch);
  $("#search-modal").addEventListener("click", (e) => {
    if (e.target === $("#search-modal")) closeSearch();
  });
  $("#global-search-input").addEventListener("input", (e) => renderSearchHits(e.target.value));

  $("#close-lightbox-btn").addEventListener("click", closeLightbox);
  $("#lightbox-modal").addEventListener("click", (e) => {
    if (e.target === $("#lightbox-modal")) closeLightbox();
  });

  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      openSearch();
    } else if (e.key === "Escape") {
      closeSearch();
      closeLightbox();
    }
  });

  window.addEventListener("hashchange", renderRoute);

  try {
    const res = await fetch("data/site-index.json");
    STATE.index = await res.json();
    updateHeaderMasteryPill();
    await renderRoute();
  } catch (err) {
    $("#app-main").innerHTML = `<div class="loading-shell"><p>Error loading site index: ${esc(err.message)}</p></div>`;
  }
}

document.addEventListener("DOMContentLoaded", init);
