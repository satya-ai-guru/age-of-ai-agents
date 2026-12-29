#!/usr/bin/env python3
"""Compile all 22 Markdown chapters, 21 SVG/PNG/Mermaid diagrams, 70 verified sources,
66 LinkedIn hooks, 10 Architectural Tradeoffs, and 8 Kestrel Systems personas into
a clean static website data bundle under /home/antigravity/ai-agents-website/."""

import html
import json
import os
import re
import shutil
import markdown

RESEARCH_DIR = "/home/antigravity/ai-agents-research"
REPO_DIR = os.path.join(RESEARCH_DIR, "repo")
SITE_DIR = "/home/antigravity/ai-agents-website"
DATA_DIR = os.path.join(SITE_DIR, "data")
CHAPS_OUT = os.path.join(DATA_DIR, "chapters")
DIAG_OUT = os.path.join(SITE_DIR, "assets", "diagrams")

os.makedirs(CHAPS_OUT, exist_ok=True)
os.makedirs(DIAG_OUT, exist_ok=True)

MANDATORY_DIAGRAMS = {
    "01_Personal_AI_Agent_Architecture",
    "02_Agent_Internal_Execution_Loop",
    "03_Context_Engineering_Pipeline",
    "04_Agent_Memory_Architecture",
    "05_Enterprise_Knowledge_Graph",
    "06_Remote_Desktop_Agent_Architecture",
    "07_Enterprise_AI_Agent_Reference_Architecture",
    "08_Slack_Teams_Agent_Interaction",
    "09_Background_Agent_Execution_Lifecycle",
    "11_Multi_Agent_Collaboration",
    "13_Enterprise_Security_Architecture",
    "15_Human_Agent_Operating_Model",
    "16_Five_Phase_Implementation_Roadmap",
}


def slugify(text):
    s = re.sub(r"<[^>]+>", "", text)
    s = re.sub(r"[^a-zA-Z0-9\s-]", "", s).strip().lower()
    s = re.sub(r"[\s-]+", "-", s)
    return s or "section"


def strip_frontmatter(md_text):
    m = re.match(r"^---\n.*?\n---\n(.*)$", md_text, re.S)
    return m.group(1) if m else md_text


def parse_frontmatter(md_text):
    """Lightweight YAML frontmatter reader for key scalar fields."""
    m = re.match(r"^---\n(.*?)\n---\n", md_text, re.S)
    if not m:
        return {}
    fm = {}
    for line in m.group(1).splitlines():
        kv = re.match(r"^([a-zA-Z0-9_]+):\s*(.+)$", line)
        if kv:
            k, v = kv.group(1), kv.group(2).strip()
            if (v.startswith('"') and v.endswith('"')) or (v.startswith("'") and v.endswith("'")):
                v = v[1:-1]
            fm[k] = v
    return fm


def strip_static_web_widget_sections(body_md):
    """Remove static Markdown Curated Resources and Mastery Lab H2 sections when rendering web/PDF HTML,
    since the interactive web reader and PDF engine render these from structured JSON with richer UX."""
    pattern = re.compile(
        r"\n---\s*\n+##\s+[^\n]*(?:Curated\b.*?(?:Resources|Media)|Mastery\b)[^\n]*\n.*?(?=\n---\s*\n+##\s+|\n##\s+|\Z)",
        flags=re.S | re.I,
    )
    cleaned = pattern.sub("\n", body_md)
    pattern2 = re.compile(
        r"\n##\s+[^\n]*(?:Curated\b.*?(?:Resources|Media)|Mastery\b)[^\n]*\n.*?(?=\n---\s*\n+##\s+|\n##\s+|\Z)",
        flags=re.S | re.I,
    )
    cleaned = pattern2.sub("\n", cleaned)
    cleaned = re.sub(r"(\n---\s*){2,}", "\n---\n", cleaned)
    return cleaned


def render_chapter_markdown(body_md, strip_widgets=True):
    """Convert chapter Markdown into rich, dual-lens semantic HTML + extract TOC & mermaid blocks."""
    mermaid_blocks = []
    if strip_widgets:
        body_md = strip_static_web_widget_sections(body_md)

    def replace_mermaid(match):
        idx = len(mermaid_blocks)
        code = match.group(1).strip()
        mermaid_blocks.append(code)
        escaped = html.escape(code)
        return (
            f'\n<div class="mermaid-source-box" data-mermaid-idx="{idx}">'
            f'<div class="mermaid-source-bar"><span>Editable Mermaid Architecture Source</span>'
            f'<div class="mermaid-actions">'
            f'<button type="button" class="btn-ghost-xs" data-toggle-mermaid="{idx}">View Mermaid Source</button>'
            f'<button type="button" class="btn-ghost-xs" data-copy-mermaid="{idx}">Copy .mmd</button>'
            f'</div></div>'
            f'<pre class="mermaid-pre hidden" id="mermaid-pre-{idx}"><code>{escaped}</code></pre>'
            f'</div>\n'
        )

    processed = re.sub(r"```mermaid\s*\n(.*?)```", replace_mermaid, body_md, flags=re.S)

    # Fix image paths pointing into 04_Diagrams_and_Visuals/ or 02_Rendered_SVG_Visuals/ -> use crisp 220-DPI .png for universal browser rendering
    def _img_repl(m):
        alt = m.group(1)
        fname = m.group(2)
        png_name = re.sub(r"\.svg$", ".png", fname)
        return (
            f'<figure class="chapter-figure"><div class="figure-frame">'
            f'<img src="assets/diagrams/{png_name}" alt="{alt}" loading="lazy" class="diagram-zoomable" '
            f'data-diagram-src="assets/diagrams/{png_name}" data-diagram-alt="{alt}" /></div>'
            f'<figcaption>{alt} <span class="figure-hint">— Click diagram to zoom full screen</span></figcaption></figure>'
        )

    processed = re.sub(
        r"!\[([^\]]*)\]\((?:04_Diagrams_and_Visuals|02_Rendered_SVG_Visuals|03_Rendered_PNG_Visuals)/([^)]+)\)",
        _img_repl,
        processed
    )

    md_conv = markdown.Markdown(extensions=["fenced_code", "tables", "sane_lists"])
    raw_html = md_conv.convert(processed)

    # Remove leading H1 if present (the reader renders a styled hero H1 from frontmatter)
    raw_html = re.sub(r"^\s*<h1>.*?</h1>\s*", "", raw_html, count=1, flags=re.S)

    # Add semantic classes to For Executives, Under the Hood, and Up Next forward bridge blockquotes
    def style_blockquote(match):
        inner = match.group(1)
        if re.search(r"<strong>\s*For Executives:?", inner, re.I):
            inner_clean = re.sub(r"<strong>\s*For Executives:?\s*</strong>\s*", "", inner, count=1, flags=re.I)
            return f'<aside class="callout callout-exec"><div class="callout-label">For Executives</div><div class="callout-body">{inner_clean}</div></aside>'
        if re.search(r"<strong>\s*Under the Hood:?", inner, re.I):
            inner_clean = re.sub(r"<strong>\s*Under the Hood:?\s*</strong>\s*", "", inner, count=1, flags=re.I)
            return f'<aside class="callout callout-eng"><div class="callout-label">Under the Hood — Engineering &amp; Architecture</div><div class="callout-body">{inner_clean}</div></aside>'
        if re.search(r"<strong>\s*Up Next\b", inner, re.I):
            return f'<aside class="callout callout-bridge"><div class="callout-label">Narrative Bridge</div><div class="callout-body">{inner}</div></aside>'
        return f'<blockquote class="editorial-quote">{inner}</blockquote>'

    raw_html = re.sub(r"<blockquote>(.*?)</blockquote>", style_blockquote, raw_html, flags=re.S)

    # Wrap <pre><code class="language-..."> blocks in collapsible, copyable technical code containers
    code_counter = [0]

    def style_codeblock(match):
        lang_attr = match.group(1) or ""
        code_inner = match.group(2)
        m_lang = re.search(r'language-([a-zA-Z0-9_+-]+)', lang_attr)
        lang = m_lang.group(1).upper() if m_lang else "CODE"
        cid = f"code-{code_counter[0]}"
        code_counter[0] += 1
        line_count = len(code_inner.strip().splitlines())
        return (
            f'<div class="code-container" data-code-id="{cid}">'
            f'<div class="code-header">'
            f'<span class="code-lang">{lang} &middot; {line_count} lines</span>'
            f'<div class="code-actions">'
            f'<button type="button" class="btn-ghost-xs code-toggle-btn" data-toggle-code="{cid}">Collapse</button>'
            f'<button type="button" class="btn-ghost-xs" data-copy-code="{cid}">Copy</button>'
            f'</div></div>'
            f'<pre id="{cid}"><code{lang_attr}>{code_inner}</code></pre>'
            f'</div>'
        )

    raw_html = re.sub(r"<pre><code([^>]*)>(.*?)</code></pre>", style_codeblock, raw_html, flags=re.S)

    # Wrap tables in horizontal scroll containers
    raw_html = re.sub(r"<table>(.*?)</table>", r'<div class="table-scroll"><table>\1</table></div>', raw_html, flags=re.S)

    # Style maturity tags [DEPLOYED], [EMERGING], [EXPERIMENTAL], [PROJECTION], [ILLUSTRATIVE MODEL]
    def badge_maturity(html_str):
        parts = re.split(r"(<pre\b.*?</pre>|<code\b.*?</code>)", html_str, flags=re.S)
        for i in range(0, len(parts), 2):
            parts[i] = re.sub(r"\[DEPLOYED\]", '<span class="mbadge mb-deployed">DEPLOYED</span>', parts[i])
            parts[i] = re.sub(r"\[EMERGING\]", '<span class="mbadge mb-emerging">EMERGING</span>', parts[i])
            parts[i] = re.sub(r"\[EXPERIMENTAL\]", '<span class="mbadge mb-experimental">EXPERIMENTAL</span>', parts[i])
            parts[i] = re.sub(r"\[PROJECTION\]", '<span class="mbadge mb-projection">PROJECTION</span>', parts[i])
            parts[i] = re.sub(r"\[ILLUSTRATIVE MODEL\]", '<span class="mbadge mb-illustrative">ILLUSTRATIVE MODEL</span>', parts[i])
        return "".join(parts)

    raw_html = badge_maturity(raw_html)

    # Also clean backticked `[ILLUSTRATIVE MODEL]` or `[DEPLOYED]` if emitted as inline code
    raw_html = raw_html.replace("<code>[ILLUSTRATIVE MODEL]</code>", '<span class="mbadge mb-illustrative">ILLUSTRATIVE MODEL</span>')
    raw_html = raw_html.replace("<code>[DEPLOYED]</code>", '<span class="mbadge mb-deployed">DEPLOYED</span>')
    raw_html = raw_html.replace("<code>[EMERGING]</code>", '<span class="mbadge mb-emerging">EMERGING</span>')
    raw_html = raw_html.replace("<code>[EXPERIMENTAL]</code>", '<span class="mbadge mb-experimental">EXPERIMENTAL</span>')
    raw_html = raw_html.replace("<code>[PROJECTION]</code>", '<span class="mbadge mb-projection">PROJECTION</span>')

    # Open external links in new tab safely
    raw_html = re.sub(r'<a href="(https?://[^"]+)">', r'<a href="\1" target="_blank" rel="noopener noreferrer">', raw_html)

    # Add anchor IDs to h2/h3 and extract TOC
    toc = []
    seen_ids = {}

    def inject_heading_id(match):
        tag = match.group(1)
        inner = match.group(2)
        plain = html.unescape(re.sub(r"<[^>]+>", "", inner)).strip()
        base_id = slugify(plain)
        cnt = seen_ids.get(base_id, 0)
        seen_ids[base_id] = cnt + 1
        hid = base_id if cnt == 0 else f"{base_id}-{cnt}"
        toc.append({"level": int(tag[1]), "id": hid, "text": plain})
        return f'<{tag} id="{hid}">{inner}</{tag}>'

    raw_html = re.sub(r"<(h[23])>(.*?)</\1>", inject_heading_id, raw_html, flags=re.S)

    # Build clean search excerpt
    plain_text = html.unescape(re.sub(r"<[^>]+>", " ", raw_html))
    plain_text = re.sub(r"\s+", " ", plain_text).strip()

    return raw_html, toc, mermaid_blocks, plain_text[:2800]


def build_tradeoffs():
    """10 high-stakes architectural tradeoffs grounded directly in our 70-source research."""
    return [
        {
            "id": "paoi-mirror-vs-federated",
            "category": "Security & PAOI",
            "title": "Mirrored Permission Index vs. Federated Live ACL Resolution",
            "executive_question": "Should our enterprise knowledge layer copy SaaS data into a fast central index, or query live systems at request time?",
            "option_a": {
                "name": "Permission-Mirrored Central Index (e.g., Glean Pattern)",
                "strengths": ["Sub-second cross-SaaS semantic + graph ranking across 100+ apps", "Handles slow legacy APIs and complex multi-system synthesis seamlessly", "Supports rich entity resolution and organization-wide signals"],
                "risks": ["Non-zero ACL revocation lag window (minutes to 24h on long-tail connectors)", "Data residency and duplication governance overhead", "Requires continuous webhook + reconciliation engineering"]
            },
            "option_b": {
                "name": "Federated Live Query & Live Entra ACL (e.g., Microsoft Graph Pattern)",
                "strengths": ["Zero permission-revocation lag: ACL resolves live against Entra ID / IdP", "Zero data duplication outside the native tenant boundary", "Cleanest compliance posture for regulated financial/healthcare data"],
                "risks": ["Rate limits (HTTP 429) and high latency across heterogeneous non-M365 SaaS apps", "Weak cross-vendor ranking and multi-hop entity correlation", "Cannot synthesize across 5+ disparate systems without orchestration overhead"]
            },
            "how_to_think": "Use a **Hybrid PAOI Tiering Model**: run a permission-mirrored Hybrid RAG + Neo4j Knowledge Graph for high-velocity general enterprise context, BUT enforce **live request-time ReBAC checks via OpenFGA (5–20 ms P99)** and **live MCP federated reads** for Tier-1 regulated records (HR compensation, M&A, PCI payment ledgers, Legal holds) where even a 5-minute ACL lag is unacceptable.",
            "evidence": ["SRC-064", "SRC-065", "SRC-031", "SRC-035"],
            "related_chapters": ["03", "05", "07", "13"]
        },
        {
            "id": "single-vs-multi-agent",
            "category": "Orchestration",
            "title": "Single Frontier Agent vs. Multi-Agent Swarms vs. Deterministic Workflows",
            "executive_question": "When does splitting work across a team of specialized AI agents actually beat one well-equipped agent—and when does it waste budget?",
            "option_a": {
                "name": "Single Agent + Deterministic Workflow Pipeline",
                "strengths": ["Lowest token overhead and predictable latency", "Single shared state; zero inter-agent handoff loss", "Easy to trace, evaluate, and debug in production"],
                "risks": ["Context rot hits rapidly once tool outputs accumulate across diverse domains", "Single prompt tries to juggle conflicting personas and permissions", "Serial bottlenecks on parallel research or cross-departmental tasks"]
            },
            "option_b": {
                "name": "Supervisor-Worker Multi-Agent Systems (A2A / LangGraph)",
                "strengths": ["Strict context isolation per specialist (prevents context rot)", "Parallel fan-out cuts wall-clock latency on broad research/QBR tasks", "Clean security boundaries: each specialist gets downscoped RFC 8693 tools"],
                "risks": ["Kim et al. (Google/MIT) proved coordination overhead degrades accuracy on tightly coupled sequential tasks", "Cascading errors (OWASP ASI08) and 4x–15x token amplification if unconstrained", "Requires shared artifact blackboard & independent Verification/Critic loop"]
            },
            "how_to_think": "Default to a **deterministic workflow** when steps are known in advance, and a **single agent** for bounded tasks. Graduate to **multi-agent supervisor-worker topologies** ONLY when work is cleanly parallelizable, requires isolated context windows, or crosses departmental authorization boundaries—always capping hops and inserting a Verification agent.",
            "evidence": ["SRC-009", "SRC-010", "SRC-061", "SRC-062"],
            "related_chapters": ["02", "11", "14"]
        },
        {
            "id": "mcp-native-vs-code-mode",
            "category": "Integrations & FinOps",
            "title": "Native MCP Tool Calling vs. Code Execution / Code Mode",
            "executive_question": "Why do enterprise agents slow down and burn massive token budgets once connected to 50+ internal tools, and how do leaders fix it?",
            "option_a": {
                "name": "Native Direct Tool Calling (Upfront JSON Tool Schemas)",
                "strengths": ["Simple to implement; zero sandbox infrastructure required", "Every discrete tool call is directly visible to the gateway for auditing", "Works well for <15 focused tools with small JSON responses"],
                "risks": ["Loading hundreds of MCP schemas upfront consumes 100k–150k+ tokens before turn 1", "Intermediate data bounces through the LLM context window twice (huge cost + context rot)", "Multi-step loops multiply round-trip inference latency"]
            },
            "option_b": {
                "name": "Progressive Disclosure + Code Mode (Anthropic / Cloudflare Pattern)",
                "strengths": ["Slashes input tokens by 92.8%–98.7% (Anthropic: 150,000 -> 2,000 tokens)", "Intermediate payloads stay in sandbox variables (V8 isolate / Firecracker)", "One synthesized script executes filtering, joins, and loops in a single turn"],
                "risks": ["Requires hardened execution sandbox (Firecracker / V8 isolate)", "Must still enforce MCP Gateway policy & RFC 8693 ACLs on every inner API call", "Higher initial platform engineering investment"]
            },
            "how_to_think": "Use **Native MCP** for small, high-control transactional workflows (<15 tools). Adopt **Progressive Tool Discovery + Code Mode** for enterprise-wide personal and analytical agents connected to 20+ MCP servers—while ensuring every inner SDK call routes through your policy-enforcing MCP Gateway.",
            "evidence": ["SRC-012", "SRC-018", "SRC-068"],
            "related_chapters": ["02", "03", "09", "14"]
        },
        {
            "id": "vector-rag-vs-graphrag",
            "category": "Knowledge & Context",
            "title": "Vector-Only RAG vs. Hybrid Search + Enterprise Knowledge Graph (GraphRAG)",
            "executive_question": "Why does standard vector search fail on 'Who owns Project Helios and which teams depend on it?'—and is a Knowledge Graph worth the cost?",
            "option_a": {
                "name": "Hybrid Vector + BM25 Lexical Search (RRF + Reranker)",
                "strengths": ["Fast, inexpensive to index and maintain; works on raw unstructured documents", "Strong precision for exact fact lookup and single-document QA", "Scales cleanly with pgvector (<50M vectors), Qdrant, or S3 Vectors"],
                "risks": ["Multi-hop accuracy collapses across 2+ entity hops (Owner -> Program -> Risk -> Exec)", "Relational amnesia: cannot model 'Decision V2 superseded Decision V1'", "Fails on global sensemaking across 10,000+ corpus documents"]
            },
            "option_b": {
                "name": "Hybrid Search + Property Knowledge Graph (Neo4j / GraphRAG)",
                "strengths": ["Exact multi-hop traversal for ownership, dependencies, risks, and org hierarchy", "Microsoft Research showed 72–83% comprehensiveness win rates on global sensemaking", "Bi-temporal edges resolve contradictions cleanly with full provenance"],
                "risks": ["LLM-driven graph extraction carries non-trivial indexing compute cost", "Requires entity resolution discipline to avoid duplicate/drifting nodes", "Overkill for simple FAQ or static policy lookup"]
            },
            "how_to_think": "Never choose exclusively between them. Run **Hybrid Search (Dense + BM25 + RRF)** as the default fast path for unstructured documents, and route relational, ownership, dependency, and global sensemaking queries to your **Permission-Scoped Enterprise Knowledge Graph**.",
            "evidence": ["SRC-030", "SRC-049", "SRC-066"],
            "related_chapters": ["03", "05", "17"]
        },
        {
            "id": "llm-memory-vs-deterministic-logs",
            "category": "Memory Systems",
            "title": "Write-Time LLM Memory (Mem0 / Zep) vs. Deterministic Hybrid Event Logs (Postgres + FTS5)",
            "executive_question": "Should agents summarize memories with an LLM on every turn, or query structured raw event logs on demand?",
            "option_a": {
                "name": "Write-Time LLM Extraction & Graph Consolidation (Mem0, Zep/Graphiti, Letta)",
                "strengths": ["Compresses months of conversations into concise preference & semantic profiles", "Bi-temporal graph edges (Zep/Graphiti) track when facts became valid or invalidated", "Lowers read-time token load across long-horizon personal agents"],
                "risks": ["Write-time LLM extraction adds latency, inference cost, and lossy compression", "December 2026 5,000-event benchmarks showed raw FTS5/Postgres logs beating LLM extractors on exact recall", "Susceptible to OWASP ASI06 memory poisoning if untrusted content is summarized into long-term state"]
            },
            "option_b": {
                "name": "Append-Only Event Store + Deterministic Hybrid Search (Postgres / FTS5)",
                "strengths": ["Zero lossy write-time summarization; 100% verbatim auditability", "Lowest write cost and instant exact recall for IDs, dates, figures, and commitments", "Naturally resists silent extraction hallucination"],
                "risks": ["Requires stronger read-time ranking and compression budgets", "Does not automatically synthesize implicit user style preferences without periodic consolidation", "Unbounded log growth needs TTL and archival policies"]
            },
            "how_to_think": "Build a **Tiered Hybrid Memory Architecture**: keep an immutable **Postgres + FTS5 episodic event log** as your ground-truth source of recall, layer a **bi-temporal semantic graph** for entity/decision state transitions, and quarantine all untrusted external content before any write-time memory consolidation.",
            "evidence": ["SRC-026", "SRC-027", "SRC-028", "SRC-029"],
            "related_chapters": ["04", "13"]
        },
        {
            "id": "api-vs-browser-vs-desktop",
            "category": "Execution Substrate",
            "title": "Native APIs/MCP vs. Browser Automation vs. Vision Cloud Desktops",
            "executive_question": "Now that computer-use agents score 70–86% on OSWorld, should we skip API integrations and let agents click GUIs?",
            "option_a": {
                "name": "API-First / MCP Connectors (Tier 1) + Structured DOM/Playwright (Tier 2)",
                "strengths": ["10x–50x faster, deterministic, lowest token cost, crisp schema validation", "Clean OAuth 2.1 / RFC 8693 scoping and method-level audit logs", "Playwright MCP / Stagehand accessibility trees survive minor CSS shifts"],
                "risks": ["Requires connector engineering for custom internal tools", "Cannot reach legacy Citrix/SAP GUI desktop apps or partner portals lacking APIs", "External vendors may throttle or gate API tiers"]
            },
            "option_b": {
                "name": "Vision-First Computer-Use & Persistent Cloud Desktops (Tier 3)",
                "strengths": ["Universal last-mile reach across any legacy ERP, mainframe, or web portal", "Continues executing asynchronously in the cloud while employee laptops are closed", "Full WebM video replay provides human-readable compliance evidence"],
                "risks": ["Highest token/compute cost and slowest wall-clock execution", "Exposed to UI drift, session expiry, and visual indirect prompt injection (CometJacking)", "Requires ephemeral credential brokers (1Password/Vault) so LLMs never see raw passwords"]
            },
            "how_to_think": "Enforce a strict **3-Tier Execution Hierarchy**: always prefer **Tier 1 (MCP/API)**, fall back to **Tier 2 (Playwright MCP / Stagehand accessibility tree)** for web portals without APIs, and reserve **Tier 3 (Vision Cloud Desktop)** exclusively for legacy desktop GUIs and complex multi-app asynchronous workflows.",
            "evidence": ["SRC-004", "SRC-008", "SRC-032", "SRC-033", "SRC-070"],
            "related_chapters": ["06", "09", "14"]
        },
        {
            "id": "firecracker-vs-docker",
            "category": "Infrastructure & Isolation",
            "title": "Firecracker MicroVMs vs. Standard Linux/Docker Containers for Agent Sandboxes",
            "executive_question": "Why can't we just run employee code-execution and computer-use agents inside normal Kubernetes Docker pods?",
            "option_a": {
                "name": "Standard Docker / Kubernetes Containers",
                "strengths": ["Familiar DevOps tooling, tens-of-milliseconds startup, near-zero RAM overhead", "Direct GPU passthrough and easy sidecar networking", "Ideal for trusted, deterministic internal microservices"],
                "risks": ["Shares the host Linux kernel across tenants: one kernel escape compromises the node", "Dangerous for LLM-generated untrusted code or hostile web content (OWASP ASI05)", "Harder to snapshot/hibernate full desktop sessions cleanly"]
            },
            "option_b": {
                "name": "Firecracker MicroVMs (E2B / AAIF OpenSandbox / Nitro Enclaves)",
                "strengths": ["Hardware KVM kernel boundary per agent sandbox; <=125ms cold start, <=5 MiB VMM overhead", "Scales to 4,500+ concurrent microVMs on a single large host (150 launches/sec)", "Supports snapshot/hibernation so employee desktops pause with zero idle compute burn"],
                "risks": ["Requires bare-metal / nested-KVM or Nitro Enclaves hosts (or managed E2B/Daytona)", "No direct GPU passthrough inside standard Firecracker microVMs", "Slightly more complex image/rootfs lifecycle management"]
            },
            "how_to_think": "Use **Docker/Kubernetes** for your trusted control plane (API gateway, orchestrators, MCP proxy), but isolate ALL **LLM-generated code execution, untrusted document parsing, and cloud browser/desktop sessions** inside **Firecracker microVMs** (or managed E2B / OpenSandbox).",
            "evidence": ["SRC-017", "SRC-032", "SRC-063"],
            "related_chapters": ["06", "13", "14"]
        },
        {
            "id": "durable-vs-stateless",
            "category": "Operations & Reliability",
            "title": "Durable Execution Runtimes (Temporal / Restate) vs. Stateless Queues & Cron",
            "executive_question": "What happens when a background agent crashes mid-workflow, waits 18 hours for CFO approval, or retries a financial API call?",
            "option_a": {
                "name": "Stateless Cron Jobs + Message Queues (SQS / Celery / Lambda)",
                "strengths": ["Simple to bootstrap for short (<30s) single-step read digests", "Minimal operational surface area in early Phase 1–2 pilots", "Native serverless pay-per-millisecond billing"],
                "risks": ["Crash mid-run restarts from step 1, burning duplicate LLM tokens and risking double-charges", "Holding long human-in-the-loop approval waits ties up workers or spawns fragile state machines", "No deterministic replay for post-incident debugging"]
            },
            "option_b": {
                "name": "Durable Execution (Temporal + LangGraph Plugin / Restate / Inngest)",
                "strengths": ["Checkpoints every LLM reasoning step and tool call; automatic crash recovery without re-running completed steps", "Zero-compute human-in-the-loop waits lasting hours or days via workflow signals", "Native idempotency keys, saga compensation, and time-of-use token refresh"],
                "risks": ["Requires deterministic workflow-vs-activity separation discipline", "Additional cluster or managed cloud service (Temporal Cloud) to operate", "Must pair with hard token/USD circuit breakers to stop runaway retry loops"]
            },
            "how_to_think": "Use **stateless functions** only for trivial sub-15-second read webhooks. Mandate **Durable Execution (Temporal / Restate / LangGraph checkpointers)** for every multi-step background job, proactive monitor, or workflow containing human approval pauses or mutating side effects.",
            "evidence": ["SRC-044", "SRC-045", "SRC-013"],
            "related_chapters": ["02", "10", "14"]
        },
        {
            "id": "centralized-vs-federated-platform",
            "category": "Enterprise Architecture",
            "title": "Centralized Monolith vs. Federated Departmental Agents vs. Hybrid Paved Road",
            "executive_question": "How do CIOs empower 8 departments to build specialized agents without creating 1,000 unowned shadow agents?",
            "option_a": {
                "name": "Pure Centralized Platform (IT Builds Everything) OR Pure Federated (Wild West)",
                "strengths": ["Pure Centralized guarantees uniform security and zero sprawl", "Pure Federated maximizes local departmental speed and domain fit"],
                "risks": ["Pure Centralized bottlenecks on central IT, driving employees to shadow AI", "Pure Federated recreates the 2026 '1 million unowned agents in M365' governance crisis (SRC-022)", "Duplicated connectors, fractured context, and inconsistent evals"]
            },
            "option_b": {
                "name": "Hybrid 'Paved Road' Control Plane + Federated Domain Builders",
                "strengths": ["Central platform team owns Identity (Entra Agent ID/RFC 8693), MCP Gateway, PAOI KG, FinOps, OTel Observability, and Kill Switches", "Departments build domain skills & workflows on top (like Uber's 5,000+ skills marketplace)", "Every agent automatically inherits audit trails, DLP, and eval pipelines"],
                "risks": ["Requires clear RACI boundaries between Platform CoE and Departmental AI Champions", "Needs governance-as-code promotion gates so experimental skills cannot reach prod unverified"]
            },
            "how_to_think": "Adopt the **Hybrid Paved Road**: centralize the **control plane** (Identity, ReBAC, MCP Gateway, Observability, Kill Switches) and federate the **application plane** (departmental workflows and skills)—matching Microsoft IT's *Start Light, Scale Intentionally* and Uber's shared skills marketplace.",
            "evidence": ["SRC-022", "SRC-023", "SRC-050"],
            "related_chapters": ["07", "15", "16"]
        },
        {
            "id": "service-accounts-vs-rfc8693",
            "category": "Identity & Zero Trust",
            "title": "Shared Service Accounts vs. RFC 8693 Delegated Token Exchange + ReBAC",
            "executive_question": "Why are static admin API keys catastrophic for AI agents, and how does an agent safely act on an employee's behalf?",
            "option_a": {
                "name": "Shared Service Accounts / Static Admin API Keys",
                "strengths": ["Trivial 10-minute prototype setup", "Avoids configuring OAuth 2.1 token exchange flows"],
                "risks": ["Catastrophic blast radius: one indirect prompt injection (like EchoLeak) exfiltrates the entire company", "Violates least privilege and OWASP ASI03 (Identity & Privilege Abuse)", "Audit logs show 'bot-service-account' instead of which human authorized which agent"]
            },
            "option_b": {
                "name": "Distinct Agent NHI + RFC 8693 Downscoped Token Exchange + OpenFGA ReBAC",
                "strengths": ["Every token carries BOTH `sub` (Human Principal) and `act` (Agent Workload ID) with 5-min TTL", "Monotonic authority ceiling: multi-agent handoffs can ONLY narrow scope, never widen it", "Terminating the employee's SSO session instantly revokes all active agent tokens"],
                "risks": ["Requires modern IdP (Okta/Entra Agent ID) + Token Vault + MCP OAuth 2.1 compliance", "Background jobs must re-verify principal authorization at execution time (Time-of-Use)"]
            },
            "how_to_think": "Static service credentials are **strictly prohibited** in production agentic systems. Every agent must hold a distinct Non-Human Identity (Entra Agent ID / SPIFFE) and exchange the human's session for a **short-lived, task-downscoped RFC 8693 token** checked at runtime by **OpenFGA ReBAC**.",
            "evidence": ["SRC-018", "SRC-034", "SRC-036", "SRC-037", "SRC-038", "SRC-067"],
            "related_chapters": ["07", "09", "11", "13"]
        }
    ]


def build_kestrel_personas():
    """Interactive 8-persona Kestrel Systems Inc. (1,000-employee) Explorer dataset."""
    return [
        {
            "id": "maya-lin",
            "name": "Maya Lin",
            "role": "Staff Technical Program Manager",
            "department": "Product & Program Management (75 staff)",
            "initiative": "Project Helios — Payment Modernization Owner",
            "personal_agent": "Helios-TPM Personal Agent (Persistent + Hibernating Cloud Desktop)",
            "collaborating_agents": ["Engineering Delivery Agent", "Risk & Compliance Monitor", "Finance Variance Agent"],
            "authorized_systems": ["Slack Enterprise Grid", "Jira (Project Helios)", "GitHub (Read-Only PRs/Releases)", "Confluence (Eng/PM Spaces)", "Google Calendar & Gmail", "Enterprise Knowledge Graph (Program Subgraph)"],
            "blocked_by_paoi": ["HR Compensation & Performance Records", "Unannounced M&A Board Memos", "Raw PCI Cardholder Data Tables", "Direct Production Deploy / Financial Wire Execution"],
            "background_jobs": [
                "07:30 AM Daily Personal Briefing (Calendar + Mail + Jira/GitHub Delta + Risk Digest)",
                "Continuous Project Helios Dependency & Slip Watcher (Kafka -> Slack Block Kit alert)",
                "Friday 08:00 AM Weekly Engineering Status Draft & TPM Follow-Up Queue (HITL Approval)"
            ],
            "workflow_trace": [
                {"step": "07:30 AM", "actor": "Personal Agent (Cron)", "action": "Acquires fresh 5-min RFC 8693 token (`sub=maya.lin`, `act=agent.maya`, `scope=read:jira,github,slack,cal`). Assembles unified 5-system context via Hybrid Search + Neo4j KG."},
                {"step": "07:31 AM", "actor": "OpenFGA ReBAC Engine", "action": "Evaluates 48 retrieved chunks & 14 KG nodes in 11ms P99. Trims 2 restricted M&A board notes before LLM prompt assembly."},
                {"step": "07:32 AM", "actor": "Personal Agent -> Slack", "action": "Posts concise Morning Briefing with 3 cited risks: Legacy Batch API slip (+14 days), pending Decision DEC-412 (Dual-Rail Cutover), and 2 meeting dossiers."},
                {"step": "10:15 AM", "actor": "Maya -> Slack Approval", "action": "Maya clicks [Approve TPM Follow-ups] on Block Kit card. Temporal workflow wakes from zero-compute sleep, issues idempotent Slack DMs to 3 TPMs, and updates Confluence status."}
            ],
            "related_chapters": ["01", "02", "03", "05", "07", "08", "10"]
        },
        {
            "id": "marcus-chen",
            "name": "Marcus Chen",
            "role": "Principal Software Architect",
            "department": "Engineering & IT (300 staff)",
            "initiative": "Core Payments & Ledger-v3 Squad (10 Engineers)",
            "personal_agent": "Marcus-Arch Personal Agent + Claude Code Enterprise Workspace",
            "collaborating_agents": ["10 Engineer Personal Agents", "PR Architecture Review Agent", "Automated QA/Test Agent", "Priya's SRE Observability Agent"],
            "authorized_systems": ["GitHub Enterprise (Core Payments Repos)", "Jira Engineering Boards", "Datadog / OpenTelemetry Traces", "AWS Sandbox & Staging (Read-Only Prod)", "Confluence RFCs & ADRs"],
            "blocked_by_paoi": ["Production AWS Root / IAM Mutation", "Salesforce Commercial Pricing & Contracts", "Workday HR Employee Files", "SAP General Ledger Writes"],
            "background_jobs": [
                "Nightly Cross-Squad PR Architectural Drift & Dependency Check",
                "Pre-Standup 10-Engineer Blocker Synthesis (aggregates 10 personal agents via A2A)",
                "Automated RFC Security & OWASP ASI01–ASI10 Checklist Pre-Review"
            ],
            "workflow_trace": [
                {"step": "08:45 AM", "actor": "Squad Coordinator Agent", "action": "Sends A2A read-only status queries to 10 engineer personal agents under Marcus's manager scope; identifies 2 blocked ISO 20022 settlement PRs."},
                {"step": "09:10 AM", "actor": "Code Execution Sandbox", "action": "Spins up Firecracker v1.18 microVM in 118ms, runs contract regression tests across Ledger-v3 via MCP Code Mode (96% fewer tokens than raw log dump)."},
                {"step": "11:30 AM", "actor": "PR Review Agent", "action": "Flags an un-scoped service account token in PR #4812 (OWASP ASI03 violation) and suggests RFC 8693 middleware fix with line-level patch."},
                {"step": "02:00 PM", "actor": "Marcus (Human Decision)", "action": "Reviews synthesized architecture trade-offs, approves PR merge gate, and leads 15-minute high-signal design review with zero manual status gathering."}
            ],
            "related_chapters": ["02", "06", "07", "09", "11", "12", "15"]
        },
        {
            "id": "jordan-mercer",
            "name": "Jordan Mercer",
            "role": "Chief Executive Officer",
            "department": "Executive Leadership (25 staff)",
            "initiative": "Enterprise QBR & AI-Native Transformation Sponsor",
            "personal_agent": "Executive Chief-of-Staff Agent (Cross-Departmental A2A Orchestrator)",
            "collaborating_agents": ["Finance FP&A Agent", "Sales Pipeline Agent", "Engineering Delivery Agent", "Support CX Agent", "Verification/Critic Agent"],
            "authorized_systems": ["Board & Executive OKR Dashboards", "Snowflake Executive KPI Views", "All Departmental Summary Subgraphs (KG)", "Slack #exec-leadership", "Google Workspace Executive Drive"],
            "blocked_by_paoi": ["Attorney-Client Privileged Litigation Drafts (scoped to GC)", "Raw Individual Employee Private Agent Memories", "Direct ERP/Production System Writes (Read-Only Executive Posture)"],
            "background_jobs": [
                "Monday 07:00 AM Enterprise Pulse (ARR, NRR, Helios SLA, Incident & Cash Burn)",
                "Quarterly Board QBR Multi-Agent Compilation with Automated Verification Loop",
                "Real-Time Strategic Risk Escalation Digest (only Tier-1 cross-dept thresholds)"
            ],
            "workflow_trace": [
                {"step": "T+0s", "actor": "Jordan -> Slack DM", "action": "\"Prepare the Q4 Enterprise Business Review: highlight Project Helios readiness, net margin impact, pipeline risks, and top 3 board decisions.\""},
                {"step": "T+4s", "actor": "Chief-of-Staff Orchestrator", "action": "Dispatches parallel A2A AgentCard tasks to 9 departmental agents using structured Blackboard pointers (prevents context rot)."},
                {"step": "T+42s", "actor": "Verification / Critic Agent", "action": "Detects a $1.4M discrepancy between Sales CRM forecast and Finance SAP recognized revenue; loops back to Finance + Sales agents to reconcile with exact citations."},
                {"step": "T+95s", "actor": "Executive Writing Agent", "action": "Delivers board-ready QBR narrative + cited KPI appendix + 3 explicit decision options (DEC-412, hiring envelope, Q1 AI FinOps cap) directly in Slack & Google Drive."}
            ],
            "related_chapters": ["00", "05", "07", "11", "16", "20"]
        },
        {
            "id": "sophia-lindqvist",
            "name": "Sophia Lindqvist",
            "role": "Chief Financial Officer",
            "department": "Finance & FP&A (75 staff)",
            "initiative": "AI FinOps Governance & Project Helios Margin Sponsor",
            "personal_agent": "CFO Strategic Finance Agent",
            "collaborating_agents": ["SAP Variance Monitor Agent", "Ramp Spend & Procurement Agent", "AI Token FinOps Agent"],
            "authorized_systems": ["SAP S/4HANA ERP (Read + Approval)", "Snowflake Financial Warehouse", "Ramp Corporate Spend", "Enterprise AI Token FinOps Telemetry", "Board Audit Workspace"],
            "blocked_by_paoi": ["Autonomous Wire Transfer Execution (Dual-Signoff Segregation of Duties)", "Source Code Repository Commits", "Private Employee Slack DMs"],
            "background_jobs": [
                "Nightly SAP vs. Forecast Variance Anomaly Scan (>2.5% threshold alerts)",
                "Daily AI Platform FinOps Tracker (monitoring $82/emp/mo target & cache hit rates)",
                "Monthly Close Reconciliation & Audit Evidence Packager"
            ],
            "workflow_trace": [
                {"step": "06:00 AM", "actor": "Finance Variance Agent", "action": "Scans overnight SAP S/4HANA postings + Ramp spend; detects 14% spike in cloud sandbox compute from un-hibernated dev VMs."},
                {"step": "08:00 AM", "actor": "AI FinOps Agent", "action": "Correlates spike via OpenTelemetry GenAI traces to 2 engineering teams missing prompt-cache prefix alignment; quantifies $4,800/mo recoverable waste."},
                {"step": "08:15 AM", "actor": "CFO Personal Agent", "action": "Prepares 1-page variance brief + Project Helios +180 bps ISO 20022 margin sensitivity model for Sophia's 9:00 AM sync with Dr. Aris Thorne."},
                {"step": "09:30 AM", "actor": "Sophia (Approval Gate)", "action": "Approves automated budget guardrail update (`max_daily_tokens` alert) while keeping dual human sign-off mandatory on all vendor POs >$25K."}
            ],
            "related_chapters": ["10", "12", "14", "16", "19"]
        },
        {
            "id": "aris-thorne",
            "name": "Dr. Aris Thorne",
            "role": "CIO & Chief AI Officer",
            "department": "Executive Leadership & Platform CoE",
            "initiative": "Enterprise Agent Control Plane & PAOI Governance",
            "personal_agent": "AI Control Plane Operations Agent",
            "collaborating_agents": ["OWASP Security Posture Agent", "Eval & Drift Monitor Agent", "Vendor & Standards Radar Agent"],
            "authorized_systems": ["Enterprise Agent Inventory (Entra Agent ID)", "OpenFGA Policy Audit Logs", "OpenTelemetry / Langfuse Eval Dashboards", "ServiceNow Change & Incident Ops", "Global Kill Switch Console"],
            "blocked_by_paoi": ["Unlogged Policy Overrides (Requires CISO Dual-Approval)", "Private Personal Agent Memories Without Legal Hold"],
            "background_jobs": [
                "Continuous Shadow-Agent Discovery & Unowned-Agent Quarantine Scan",
                "Weekly Automated Eval Regression Suite across 50+ Departmental Skills",
                "Real-Time OWASP ASI01–ASI10 Anomaly & Kill-Switch Readiness Check"
            ],
            "workflow_trace": [
                {"step": "11:02 AM", "actor": "Behavioral Anomaly Detector", "action": "Flags an external vendor email attempting an EchoLeak-style indirect prompt injection against a Sales personal agent."},
                {"step": "11:02 AM", "actor": "Egress DLP & MCP Gateway", "action": "Automatically blocks unauthorized outbound markdown image fetch and downgrades the agent session to strict read-only mode in <180ms."},
                {"step": "11:05 AM", "actor": "Security Audit Trail", "action": "Logs full cryptographic trace (Human `sub`, Agent `act`, blocked payload, OpenFGA check) into immutable SIEM & notifies Aris + InfoSec."},
                {"step": "01:00 PM", "actor": "Dr. Thorne (Governance)", "action": "Reviews Phase 4 Exit Gate scorecard (100% agents on Entra Agent ID, 0 unowned shadow agents, 98.7% MCP Code Mode adoption) ahead of Board Audit Committee."}
            ],
            "related_chapters": ["07", "13", "14", "16", "17"]
        },
        {
            "id": "priya-nair",
            "name": "Priya Nair",
            "role": "Site Reliability Engineering Lead",
            "department": "Engineering & IT (300 staff)",
            "initiative": "Production Resilience & Incident Automation",
            "personal_agent": "SRE On-Call & Observability Agent",
            "collaborating_agents": ["Deployment Risk Agent", "Postmortem Synthesis Agent", "PagerDuty Triage Agent"],
            "authorized_systems": ["Datadog / Prometheus / OTel Traces", "PagerDuty & ServiceNow Incidents", "GitHub Recent Deploy Commits (Read)", "Kubernetes Cluster Diagnostics (Read-Only)", "Runbook Knowledge Base"],
            "blocked_by_paoi": ["Autonomous Production Rollback Without On-Call Human Confirmation", "Customer PII Database Dump", "Firewall / IAM Production Writes"],
            "background_jobs": [
                "Real-Time PagerDuty Event-Triggered Triage (correlates logs, traces & recent deploys in <25s)",
                "Continuous Error-Budget & Latency Regression Watcher for Project Helios",
                "Post-Incident Blameless Postmortem Draft & Action-Item Tracker"
            ],
            "workflow_trace": [
                {"step": "02:14 AM", "actor": "PagerDuty Webhook", "action": "Triggers SRE Agent on Ledger-v3 P99 latency spike (>950ms)."},
                {"step": "02:14 AM", "actor": "SRE Agent (Read-Only)", "action": "Queries OTel spans, Kubernetes pod events, and last 3 GitHub merges in parallel; isolates root cause to connection-pool exhaustion in commit `a94f21c`."},
                {"step": "02:15 AM", "actor": "Slack #inc-4092 Card", "action": "Pages Priya with complete diagnostic dossier + pre-validated rollback PR and `[Approve Rollback]` Adaptive/Block Kit button."},
                {"step": "02:17 AM", "actor": "Priya (Human-in-Loop)", "action": "Verifies evidence, clicks Approve; rollback executes cleanly with full audit log. MTTR drops from 48 minutes to 4 minutes."}
            ],
            "related_chapters": ["08", "10", "12", "14"]
        },
        {
            "id": "hannah-brooks",
            "name": "Hannah Brooks",
            "role": "Enterprise Account Executive",
            "department": "Sales (150 staff)",
            "initiative": "Strategic FinTech Accounts ($18M Pipeline)",
            "personal_agent": "AE Revenue Teammate Agent",
            "collaborating_agents": ["Account Intelligence Agent", "Proposal & RFP Drafting Agent", "Deal Desk Finance Agent"],
            "authorized_systems": ["Salesforce CRM (Own Accounts Only via ReBAC)", "Gong Call Transcripts (Own Deals)", "Approved Product & Pricing Knowledge Base", "Gmail & Calendar", "Public SEC/News Research MCP"],
            "blocked_by_paoi": ["Other AEs' Confidential Accounts & Pipeline", "Unapproved Custom Discount Commitments (>15% requires VP Sales + Finance)", "Internal Engineering Security Vulnerability Trackers"],
            "background_jobs": [
                "T-30 Min Pre-Call Customer Intelligence Dossier (SEC filings, open Support tickets, prior Gong commitments)",
                "Post-Call Automated CRM Hygiene & Next-Step Follow-Up Draft (HITL Send)",
                "Weekly At-Risk Renewal & Deal Velocity Early Warning"
            ],
            "workflow_trace": [
                {"step": "09:30 AM", "actor": "Account Intel Agent", "action": "Builds pre-call dossier for Acme Bank CFO meeting: synthesizes Q3 10-Q payment initiatives, 2 open Support tickets, and Helios ISO 20022 proof points."},
                {"step": "10:45 AM", "actor": "Post-Call Agent", "action": "Extracts 4 buyer objections & MEDDPICC fields from Gong transcript; prepares Salesforce update and personalized follow-up email draft."},
                {"step": "10:50 AM", "actor": "Hannah (Human Trust)", "action": "Edits 2 sentences to match personal tone, approves CRM sync and email send—saving 75 minutes of admin work per customer call."},
                {"step": "03:00 PM", "actor": "Deal Desk A2A Check", "action": "Routes 18% multi-year volume discount request via A2A to Finance Deal Desk agent; automatically flags required VP Sales + CFO approval."}
            ],
            "related_chapters": ["01", "08", "12", "15"]
        },
        {
            "id": "nadia-al-mansoor",
            "name": "Nadia Al-Mansoor",
            "role": "General Counsel",
            "department": "Leadership, Legal & Compliance (25 staff)",
            "initiative": "Contract Risk, EU AI Act & Regulatory Readiness",
            "personal_agent": "Legal & Regulatory Intelligence Agent",
            "collaborating_agents": ["Contract Redline Triage Agent", "Regulatory Change Monitor", "Audit Evidence Agent"],
            "authorized_systems": ["Enterprise CLM & Clause Playbook", "Regulatory & EU AI Act / PCI-DSS Feeds", "Immutable Agent Audit Logs (Read)", "Legal Hold & Compliance Vault"],
            "blocked_by_paoi": ["Autonomous Binding Legal Sign-Off (Strictly Human-Controlled)", "External Counsel Transmission Without Attorney Review"],
            "background_jobs": [
                "First-Pass Third-Party MSA / DPA Clause Deviation Detection Against Kestrel Playbook",
                "Weekly Global Regulatory Change Digest (EU AI Act, NIST NCCoE, PCI-DSS, State Privacy)",
                "Continuous SOC2 / ISO 42001 Agent Audit-Trail Completeness Verification"
            ],
            "workflow_trace": [
                {"step": "09:00 AM", "actor": "Contract Triage Agent", "action": "Ingests 64-page enterprise banking MSA; flags 5 non-standard indemnity and AI data-training clauses with exact playbook redline proposals."},
                {"step": "09:12 AM", "actor": "Knowledge Graph Lookup", "action": "Verifies whether customer's requested data-residency clause conflicts with Kestrel's EU Firecracker sandbox region (Project Helios)."},
                {"step": "09:30 AM", "actor": "Nadia (Attorney Judgment)", "action": "Reviews highlighted risk clauses in 15 minutes instead of 4 hours, approves redlines, and retains 100% final legal accountability."},
                {"step": "04:00 PM", "actor": "Audit Evidence Agent", "action": "Compiles cryptographic RFC 8693 + OpenFGA compliance evidence package for external SOC2 Type II auditors."}
            ],
            "related_chapters": ["12", "13", "15", "20"]
        }
    ]


def main():
    with open(os.path.join(REPO_DIR, "website_manifest.json"), "r", encoding="utf-8") as f:
        wm = json.load(f)
    with open(os.path.join(RESEARCH_DIR, "sources_registry.json"), "r", encoding="utf-8") as f:
        sources = json.load(f)

    editorial_path = os.path.join(RESEARCH_DIR, "editorial_review", "editorial_review.json")
    with open(editorial_path, "r", encoding="utf-8") as f:
        editorial = json.load(f)

    resources_labs_path = os.path.join(RESEARCH_DIR, "editorial_review", "all_resources_and_labs.json")
    with open(resources_labs_path, "r", encoding="utf-8") as f:
        resources_labs = json.load(f)

    # 1. Copy all 21 unique SVG, PNG, and capture MMD sources into site assets
    diagrams_catalog = {}
    for chap in wm["chapters"]:
        cdir = os.path.join(REPO_DIR, chap["folder"])
        vis_dirs = [
            os.path.join(cdir, "04_Diagrams_and_Visuals"),
            os.path.join(cdir, "01_Editable_Mermaid_Sources"),
            os.path.join(cdir, "02_Rendered_SVG_Visuals"),
            os.path.join(cdir, "03_Rendered_PNG_Visuals"),
        ]
        for vd in vis_dirs:
            if not os.path.isdir(vd):
                continue
            for fn in sorted(os.listdir(vd)):
                src_p = os.path.join(vd, fn)
                if not os.path.isfile(src_p):
                    continue
                stem, ext = os.path.splitext(fn)
                if ext in (".svg", ".png"):
                    shutil.copy2(src_p, os.path.join(DIAG_OUT, fn))
                if ext in (".svg", ".png", ".mmd"):
                    entry = diagrams_catalog.setdefault(stem, {
                        "id": stem,
                        "title": stem.replace("_", " "),
                        "mandatory": stem in MANDATORY_DIAGRAMS,
                        "chapter_number": chap["chapter_number"],
                        "chapter_slug": chap["slug"],
                        "chapter_title": chap["title"],
                        "website_section": chap["website_section"],
                        "svg": f"assets/diagrams/{stem}.svg",
                        "png": f"assets/diagrams/{stem}.png",
                        "mermaid": "",
                    })
                    # Prefer owning chapter (not Ch 18 mirror)
                    if chap["chapter_number"] != "18":
                        entry["chapter_number"] = chap["chapter_number"]
                        entry["chapter_slug"] = chap["slug"]
                        entry["chapter_title"] = chap["title"]
                        entry["website_section"] = chap["website_section"]
                    if ext == ".mmd" and not entry["mermaid"]:
                        with open(src_p, "r", encoding="utf-8") as mf:
                            entry["mermaid"] = mf.read().strip()

    # Clean diagram titles (remove leading number prefix nicely)
    diagrams_list = []
    for stem in sorted(diagrams_catalog.keys()):
        d = diagrams_catalog[stem]
        parts = stem.split("_", 1)
        pretty = parts[1].replace("_", " ") if len(parts) > 1 and parts[0].isdigit() else stem.replace("_", " ")
        d["display_title"] = pretty
        diagrams_list.append(d)

    # 2. Render all 22 chapters to individual JSON payloads + enrich index
    chapters_index = []
    linkedin_feed = []
    media_library = []
    total_live_words = 0

    for chap in wm["chapters"]:
        ch_num = chap["chapter_number"]
        md_path = os.path.join(REPO_DIR, chap["markdown_file"])
        with open(md_path, "r", encoding="utf-8") as f:
            raw_md = f.read()

        fm = parse_frontmatter(raw_md)
        body_md = strip_frontmatter(raw_md)
        live_words = len(re.findall(r"\b\w+\b", body_md))
        total_live_words += live_words
        reading_min = max(5, round(live_words / 225))

        rl = resources_labs.get(ch_num, {})
        has_structured_rl = bool(rl.get("resources") and rl.get("mastery_lab"))
        html_body, toc, mermaid_blocks, search_excerpt = render_chapter_markdown(
            body_md, strip_widgets=has_structured_rl
        )

        # Normalize primary diagram SVG/PNG filename
        diag_svg_rel = ""
        diag_png_rel = ""
        if chap.get("diagram_svg"):
            diag_svg_rel = "assets/diagrams/" + os.path.basename(chap["diagram_svg"])
        if chap.get("diagram_png"):
            diag_png_rel = "assets/diagrams/" + os.path.basename(chap["diagram_png"])

        data_rel = f"data/chapters/ch-{ch_num}.json"
        pdf_rel = f"assets/pdfs/Chapter_{ch_num}_{chap['slug']}.pdf"
        ed_rev = editorial.get("chapter_reviews", {}).get(ch_num, {})
        res_obj = rl.get("resources", {"videos": [], "blogs": [], "papers": []})
        lab_obj = rl.get("mastery_lab", {"scenario_challenges": [], "readiness_diagnostic": {}, "workshop_prompts": []})

        chap_meta = {
            "chapter_number": ch_num,
            "slug": chap["slug"],
            "data_file": data_rel,
            "pdf_file": pdf_rel,
            "edition": fm.get("edition", "2nd Editorial Edition"),
            "author": fm.get("author", "Satya Gunampalli"),
            "title": fm.get("title") or chap["title"],
            "subtitle": fm.get("subtitle") or chap["subtitle"],
            "website_section": chap["website_section"],
            "reading_time_min": reading_min,
            "body_words": live_words,
            "dossier_words": chap["dossier_words"],
            "executive_takeaway": chap["executive_takeaway"],
            "engineering_deep_dive": chap["engineering_deep_dive"],
            "diagram_svg": diag_svg_rel,
            "diagram_png": diag_png_rel,
            "drive_folder_url": chap["drive_folder_url"],
            "linkedin_hooks": chap["linkedin_hooks"],
            "sources_cited_count": chap["sources_cited_count"],
            "resources_count": len(res_obj.get("videos", [])) + len(res_obj.get("blogs", [])) + len(res_obj.get("papers", [])),
            "mastery_count": len(lab_obj.get("scenario_challenges", [])) + len(lab_obj.get("workshop_prompts", [])),
            "rewrite_mandates_count": len(ed_rev.get("rewrite_mandates", [])),
            "toc": toc,
            "search_excerpt": search_excerpt,
        }
        chapters_index.append(chap_meta)

        # Write full chapter payload
        full_payload = dict(chap_meta)
        full_payload["html"] = html_body
        full_payload["mermaid_blocks"] = mermaid_blocks
        full_payload["resources"] = res_obj
        full_payload["mastery_lab"] = lab_obj
        full_payload["editorial_review"] = ed_rev
        with open(os.path.join(CHAPS_OUT, f"ch-{ch_num}.json"), "w", encoding="utf-8") as cf:
            json.dump(full_payload, cf, ensure_ascii=False)

        # Collect LinkedIn Studio entries
        for h_idx, hook in enumerate(chap.get("linkedin_hooks", []), 1):
            linkedin_feed.append({
                "id": f"LI-{ch_num}-{h_idx}",
                "chapter_number": ch_num,
                "chapter_slug": chap["slug"],
                "chapter_title": chap_meta["title"],
                "website_section": chap["website_section"],
                "hook": hook,
                "diagram_svg": diag_svg_rel or "assets/diagrams/07_Enterprise_AI_Agent_Reference_Architecture.svg",
                "diagram_png": diag_png_rel or "assets/diagrams/07_Enterprise_AI_Agent_Reference_Architecture.png",
                "drive_folder_url": chap["drive_folder_url"],
            })

        # Collect book-wide Curated Media Library entries
        for kind_key, kind_label in [("videos", "video"), ("blogs", "blog"), ("papers", "paper")]:
            for item in res_obj.get(kind_key, []):
                media_library.append({
                    "chapter_number": ch_num,
                    "chapter_slug": chap["slug"],
                    "chapter_title": chap_meta["title"],
                    "website_section": chap["website_section"],
                    "kind": kind_label,
                    "title": item.get("title", ""),
                    "creator": item.get("creator", ""),
                    "date": item.get("date", ""),
                    "url": item.get("url", ""),
                    "note": item.get("note", ""),
                })

    # 3. Write master site-index.json
    site_index = {
        "project": wm["project"],
        "edition": "2nd Editorial Edition",
        "reference_date": wm["reference_date"],
        "drive_root_url": wm["drive_root_url"],
        "cover_pdf": "assets/pdfs/Book_Cover_The_Age_of_AI_Agents.pdf",
        "author": {
            "name": "Satya Gunampalli",
            "title": "AI Transformation Leader · Founder, G5InfoTech",
            "email": "satya@G5infotech.com",
            "profile_url": "https://satya-ai-guru.github.io/profile/",
            "photo": "assets/brand/satya-gunampalli.jpg",
            "logo": "assets/brand/g5infotech_logo.png",
            "cover_art": "assets/brand/book-cover-art.jpg",
            "bio": "Enterprise AI Transformation Leader, Architect, and Founder of G5InfoTech. Advises C-suite leaders, CIOs, and Engineering Directors on moving from isolated AI pilots to governed, Permission-Aware Organizational Intelligence (PAOI) and enterprise-scale agentic operating models.",
        },
        "stats": {
            "chapters": len(chapters_index),
            "narrative_words": total_live_words,
            "dossier_words": wm["total_deep_research_dossier_words"],
            "diagrams": len(diagrams_list),
            "mandatory_diagrams": sum(1 for d in diagrams_list if d["mandatory"]),
            "sources": len(sources),
            "curated_resources": len(media_library),
            "curated_videos": sum(1 for m in media_library if m["kind"] == "video"),
            "curated_blogs": sum(1 for m in media_library if m["kind"] == "blog"),
            "curated_papers": sum(1 for m in media_library if m["kind"] == "paper"),
            "mastery_labs": len(chapters_index),
            "pdfs": len(chapters_index) + 1,
            "linkedin_hooks": len(linkedin_feed),
            "tradeoffs": 10,
            "kestrel_personas": 8,
            "editorial_houses": len(editorial.get("board_members", [])),
        },
        "editorial_review": {
            "metadata": editorial.get("metadata", {}),
            "board_members": editorial.get("board_members", []),
            "manuscript_scorecard": editorial.get("manuscript_scorecard", {}),
            "cross_cutting_findings": editorial.get("cross_cutting_findings", []),
            "chapter_summaries": {
                k: {
                    "title": v.get("title", ""),
                    "mandates_count": len(v.get("rewrite_mandates", [])),
                    "rewrite_mandates": v.get("rewrite_mandates", []),
                }
                for k, v in editorial.get("chapter_reviews", {}).items()
            },
        },
        "learning_paths": {
            "executive": {
                "title": "Executive AI Transformation Track",
                "subtitle": "For CEOs, CIOs, CFOs & Transformation Leaders",
                "description": "Focuses on organizational operating models, real-world ROI & Klarna/Uber lessons, governance risk (EchoLeak/OWASP), FinOps scaling, and the 24-month 5-phase roadmap.",
                "chapters": ["00", "01", "07", "12", "13", "15", "16", "19", "20"]
            },
            "architect": {
                "title": "Engineering Director & Architect Track",
                "subtitle": "For VPs of Engineering, Staff/Principal Architects & Platform Leads",
                "description": "Goes wire-level into execution loops, Context Rot, hybrid memory, Neo4j GraphRAG, Firecracker v1.18 sandboxes, MCP Code Mode (98.7% savings), Temporal durability, A2A scaling, and RFC 8693 + OpenFGA ReBAC.",
                "chapters": ["00", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "13", "14", "17", "18"]
            }
        },
        "website_sections": wm["website_sections"],
        "chapters": chapters_index,
        "tradeoffs": build_tradeoffs(),
        "kestrel_personas": build_kestrel_personas(),
        "diagrams": diagrams_list,
        "sources": sources,
        "media_library": media_library,
        "linkedin_feed": linkedin_feed,
    }

    with open(os.path.join(DATA_DIR, "site-index.json"), "w", encoding="utf-8") as f:
        json.dump(site_index, f, ensure_ascii=False)

    print("BUILT 2ND EDITION WEBSITE DATA BUNDLE:")
    print(f"  Chapters compiled:  {len(chapters_index)} ({total_live_words:,} live narrative words)")
    print(f"  Diagrams copied:    {len(diagrams_list)} (.svg + .png in {DIAG_OUT})")
    print(f"  Curated media:      {len(media_library)} ({site_index['stats']['curated_videos']} videos, {site_index['stats']['curated_blogs']} blogs, {site_index['stats']['curated_papers']} papers)")
    print(f"  Editorial board:    {len(editorial.get('board_members', []))} houses, {len(editorial.get('cross_cutting_findings', []))} cross-cutting fixes")
    print(f"  Tradeoffs built:    {len(site_index['tradeoffs'])}")
    print(f"  Kestrel personas:   {len(site_index['kestrel_personas'])}")
    print(f"  Verified sources:   {len(sources)}")
    print(f"  LinkedIn hooks:     {len(linkedin_feed)}")
    print(f"  site-index.json:    {os.path.getsize(os.path.join(DATA_DIR, 'site-index.json')):,} bytes")


if __name__ == "__main__":
    main()
