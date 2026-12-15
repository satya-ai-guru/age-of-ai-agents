/* ==========================================================================
   The Age of AI Agents — Interactive Editorial & Architecture Web App
   ========================================================================== */

const STATE = {
  index: null,
  chapterCache: new Map(),
  lens: localStorage.getItem("ai_agents_lens") || "balanced",
  theme: localStorage.getItem("ai_agents_theme") || "light",
  tradeoffFilter: "All",
  diagramFilter: "all",
  sourceTier: "All",
  sourceQuery: "",
  linkedinSection: "All",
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
  showToast._t = setTimeout(() => el.classList.add("hidden"), 2200);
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

  // In Executive lens, auto-collapse long code blocks (>8 lines) while keeping them 1-click expandable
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

  if (rerenderCurrent && getRoute().view === "overview") {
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
  $$("[data-nav]").forEach((a) => {
    a.classList.toggle("active", a.dataset.nav === view);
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
    await renderChapter(param || STATE.index.chapters[0].slug);
  } else if (view === "tradeoffs") {
    renderTradeoffs();
  } else if (view === "kestrel") {
    renderKestrel();
  } else if (view === "diagrams") {
    renderDiagrams();
  } else if (view === "sources") {
    renderSources();
  } else if (view === "linkedin") {
    renderLinkedIn();
  } else {
    renderOverview();
  }
  window.scrollTo({ top: 0, behavior: "instant" });
}

/* ==========================================================================
   VIEW 1: Overview & Guided Reading Paths
   ========================================================================== */
function renderOverview() {
  const idx = STATE.index;
  const chapByNum = new Map(idx.chapters.map((c) => [c.chapter_number, c]));
  const chapBySlug = new Map(idx.chapters.map((c) => [c.slug, c]));

  const execTrack = idx.learning_paths.executive;
  const archTrack = idx.learning_paths.architect;

  const isExec = STATE.lens === "executive";
  const isArch = STATE.lens === "architect";

  const sectionsHtml = idx.website_sections
    .map((sec, sIdx) => {
      const cards = sec.chapters
        .map((slug) => chapBySlug.get(slug))
        .filter(Boolean)
        .map((c) => {
          const previewText = isArch ? c.engineering_deep_dive : c.executive_takeaway;
          return `
            <a href="#chapter/${esc(c.slug)}" class="chapter-card" id="card-ch-${esc(c.chapter_number)}">
              <div class="chapter-card-top">
                <span class="chapter-num-tag">CHAPTER ${esc(c.chapter_number)}</span>
                <span>${c.reading_time_min} min read &middot; ${c.body_words.toLocaleString()} words</span>
              </div>
              <h3 class="chapter-card-title">${esc(c.title)}</h3>
              <p class="chapter-card-takeaway">${esc(previewText)}</p>
              <div class="chapter-card-meta">
                <span>${c.sources_cited_count} verified sources</span>
                <span style="color:var(--teal);font-weight:600;">Read chapter →</span>
              </div>
            </a>`;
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
      <section class="hero-section">
        <div class="hero-grid">
          <div>
            <span class="eyebrow ${isExec ? "eyebrow-exec" : ""}">Executive Research &amp; Architecture Library &middot; Reference Date: Dec 14, 2026</span>
            <h1 class="page-title">The Age of AI Agents: From Personal Assistants to the AI-Native Enterprise</h1>
            <p class="page-lead">
              An evidence-backed 22-chapter playbook built for <strong>Executives</strong> leading AI transformation and
              <strong>Engineering Directors &amp; Architects</strong> navigating context engineering, Permission-Aware Organizational Intelligence (PAOI),
              security, and production tradeoffs.
            </p>
            <div class="hero-actions">
              <a href="#chapter/executive-overview-age-of-ai-agents" class="btn btn-primary" id="hero-start-reading">Start Chapter 00: Executive Overview →</a>
              <a href="#tradeoffs" class="btn btn-secondary" id="hero-open-tradeoffs">Explore 10 Architectural Tradeoffs</a>
              <a href="#kestrel" class="btn btn-secondary" id="hero-open-kestrel">Interactive 1,000-Person Enterprise</a>
            </div>
          </div>

          <div class="hero-metrics">
            <div class="metric-tile">
              <div class="metric-val">${idx.stats.chapters}</div>
              <div class="metric-label">Full Chapters (${idx.stats.narrative_words.toLocaleString()} words)</div>
            </div>
            <div class="metric-tile">
              <div class="metric-val">${idx.stats.tradeoffs}</div>
              <div class="metric-label">Deep Architectural Tradeoff Briefs</div>
            </div>
            <div class="metric-tile">
              <div class="metric-val">${idx.stats.diagrams}</div>
              <div class="metric-label">Vector Architecture Diagrams (.svg &amp; .mmd)</div>
            </div>
            <div class="metric-tile">
              <div class="metric-val">${idx.stats.sources}</div>
              <div class="metric-label">Verified Live Primary Sources (2025–2026)</div>
            </div>
          </div>
        </div>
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
        <h2 class="section-heading">Complete 7-Section Curriculum (All 22 Chapters)</h2>
        <p class="section-sub">
          Currently showing <strong>${isArch ? "Engineering Deep-Dive" : "Executive Takeaway"}</strong> summaries on cards. Click any chapter to read the full dual-audience narrative.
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
   VIEW 2: Full 22-Chapter Interactive Book Reader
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
    $("#app-main").innerHTML = `<div class="loading-shell"><p>Unable to load Chapter ${esc(targetMeta.chapter_number)}: ${esc(err.message)}</p><p><a href="#overview">Return to Overview</a></p></div>`;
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
        .map(
          (c) => `
          <a href="#chapter/${esc(c.slug)}" class="sidebar-chap-link ${c.slug === chap.slug ? "active" : ""}">
            <span class="sidebar-chap-num">${esc(c.chapter_number)}</span>
            <span>${esc(c.title.split(":")[0])}</span>
          </a>`
        )
        .join("");
      return `<div class="sidebar-group"><div class="sidebar-group-title">${esc(sec.name)}</div>${links}</div>`;
    })
    .join("");

  const mobileSelectOptions = chapList
    .map((c) => `<option value="${esc(c.slug)}" ${c.slug === chap.slug ? "selected" : ""}>Ch ${c.chapter_number} — ${esc(c.title)}</option>`)
    .join("");

  const tocHtml = (chap.toc || [])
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
              <span>${chap.sources_cited_count} verified sources</span>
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
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <a href="${esc(chap.drive_folder_url)}" target="_blank" rel="noopener noreferrer" class="btn-ghost-xs">Deep Research DOCX &amp; Drive Folder ↗</a>
              </div>
            </div>
          </header>

          <div class="prose" id="chapter-prose">
            ${chap.html}
          </div>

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

  // Re-bind lens buttons inside chapter toolbar & apply lens collapsing
  bindLensButtons($("#app-main"));
  applyLens(STATE.lens, false);

  // Mobile chapter select
  const sel = $("#mobile-chap-select");
  if (sel) {
    sel.addEventListener("change", () => {
      window.location.hash = `#chapter/${sel.value}`;
    });
  }

  // Smooth TOC scroll
  $$("[data-scroll-to]").forEach((link) => {
    link.addEventListener("click", () => {
      const target = document.getElementById(link.dataset.scrollTo);
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  // Code block copy & collapse toggles
  $$("[data-toggle-code]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cid = btn.dataset.toggleCode;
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

  // Mermaid source view & copy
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

  // Diagram zoom lightbox
  $$(".diagram-zoomable").forEach((img) => {
    img.addEventListener("click", () => openLightbox(img.dataset.diagramSrc, img.dataset.diagramAlt));
  });

  // Chapter LinkedIn hook copy
  $$("[data-copy-hook]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const h = chap.linkedin_hooks[Number(btn.dataset.copyHook)];
      if (h) copyText(h, "LinkedIn hook copied");
    });
  });
}

/* ==========================================================================
   VIEW 3: Architectural Tradeoffs Playbook (10 Decisions)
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
   VIEW 4: Kestrel Systems Inc. Interactive Enterprise Explorer + FinOps Modeler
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

      <!-- Interactive FinOps Cost Modeler -->
      <section class="finops-card" id="finops-simulator">
        <span class="eyebrow">Interactive Chapter 14 FinOps Cost Modeler</span>
        <h2 class="section-heading" style="margin-bottom:6px;">Enterprise Agent Infrastructure &amp; Unit Economics Simulator</h2>
        <p class="section-sub" style="margin-bottom:16px;">
          Model how scale and architectural optimizations—<strong>KV Prompt Caching</strong>, <strong>70/30 Tiered Model Routing</strong>, and <strong>Firecracker MicroVM Hibernation</strong>—reshape monthly run-rate across 100 to 10,000 employees (illustrative model aligned with Chapter 14).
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
  // Smooth log-scale interpolation matching Chapter 14 baseline ($120 @ 100 -> $82 @ 1,000 -> $58 @ 10,000)
  const t = Math.log10(employees / 100) / 2; // 0 at 100, 0.5 at 1,000, 1.0 at 10,000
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
   VIEW 5: Architecture Diagrams Gallery (All 21 Vector Blueprints)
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
   VIEW 6: Evidence & 70 Verified Primary Sources
   ========================================================================== */
function renderSources() {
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

  $("#app-main").innerHTML = `
    <div class="page-wrap">
      <span class="eyebrow">Evidence-First Provenance &middot; 100% Live Verified URLs</span>
      <h1 class="page-title">Master Source Register (${all.length} Primary &amp; Empirical Sources)</h1>
      <p class="page-lead" style="margin-bottom:24px;">
        Every benchmark, standard (AAIF MCP, A2A, RFC 8693, OWASP ASI01–ASI10), CVE (EchoLeak), and case study metric across this website traces directly to a verified citation below.
      </p>

      <div class="filter-bar">
        <input type="search" id="sources-search-input" class="search-box-inline" placeholder="Filter by keyword, vendor, CVE, paper, or SRC ID…" value="${esc(STATE.sourceQuery)}" />
        <div class="pill-tabs" style="margin:0;">
          ${["All", "Tier 1", "Tier 2", "Tier 3"]
            .map((t) => `<button type="button" class="pill-tab ${STATE.sourceTier === t ? "active" : ""}" data-src-tier="${t}">${t}</button>`)
            .join("")}
        </div>
      </div>

      <p style="font-size:0.84rem;color:var(--ink-muted);margin:0 0 14px;">Showing <strong>${filtered.length}</strong> of ${all.length} verified sources.</p>
      <div class="sources-list">${rowsHtml}</div>
    </div>
  `;

  $("#sources-search-input").addEventListener("input", (e) => {
    STATE.sourceQuery = e.target.value;
    renderSources();
    const inp = $("#sources-search-input");
    inp.focus();
    inp.setSelectionRange(inp.value.length, inp.value.length);
  });

  $$("[data-src-tier]").forEach((btn) => {
    btn.addEventListener("click", () => {
      STATE.sourceTier = btn.dataset.srcTier;
      renderSources();
    });
  });
}

/* ==========================================================================
   VIEW 7: LinkedIn Thought-Leadership Content Studio (66 Hooks)
   ========================================================================== */
function renderLinkedIn() {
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

  $("#app-main").innerHTML = `
    <div class="page-wrap">
      <span class="eyebrow">Executive &amp; Architecture Publishing Engine</span>
      <h1 class="page-title">LinkedIn Thought-Leadership Studio (${all.length} Ready-to-Post Hooks)</h1>
      <p class="page-lead" style="margin-bottom:24px;">
        Three evidence-backed executive and engineering post hooks extracted from every chapter—each paired with its matching high-resolution architecture visual and source chapter.
      </p>

      <div class="pill-tabs">
        ${sections
          .map((s) => `<button type="button" class="pill-tab ${STATE.linkedinSection === s ? "active" : ""}" data-li-sec="${esc(s)}">${esc(s)}</button>`)
          .join("")}
      </div>

      <div class="linkedin-grid">${cardsHtml}</div>
    </div>
  `;

  $$("[data-li-sec]").forEach((btn) => {
    btn.addEventListener("click", () => {
      STATE.linkedinSection = btn.dataset.liSec;
      renderLinkedIn();
    });
  });
  $$("[data-zoom-src]").forEach((el) => {
    el.addEventListener("click", () => openLightbox(el.dataset.zoomSrc, el.dataset.zoomAlt));
  });
  $$("[data-copy-li]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = filtered[Number(btn.dataset.copyLi)];
      if (!item) return;
      const draft = `${item.hook}\n\nFrom Chapter ${item.chapter_number} ("${item.chapter_title}") of The Age of AI Agents research library.\n\n#AIAgents #EnterpriseAI #AIArchitecture #DigitalTransformation`;
      copyText(draft, `Copied ${item.id} LinkedIn draft`);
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
    .slice(0, 18)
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
    await renderRoute();
  } catch (err) {
    $("#app-main").innerHTML = `<div class="loading-shell"><p>Error loading site index: ${esc(err.message)}</p></div>`;
  }
}

document.addEventListener("DOMContentLoaded", init);
