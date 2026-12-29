#!/usr/bin/env python3
"""Stripe-Press-grade Headless Chrome PDF Publishing Engine for
'The Age of AI Agents: From Personal AI Assistants to the AI-Native Enterprise'
by Satya Gunampalli.

Generates:
  1. assets/pdfs/Book_Cover_The_Age_of_AI_Agents.pdf (Full Collector's Edition Cover Page)
  2. assets/pdfs/Chapter_XX_<Slug>.pdf for all 22 chapters (each with branded chapter cover,
     Satya Gunampalli author portrait, G5 InfoTech mark, embedded architecture diagram,
     styled prose/callouts/tables/code, curated resources, and printable Mastery Lab workbook!)
"""

import base64
import concurrent.futures
import html
import json
import os
import subprocess
import tempfile

SITE_DIR = "/home/antigravity/ai-agents-website"
DATA_DIR = os.path.join(SITE_DIR, "data")
BRAND_DIR = os.path.join(SITE_DIR, "assets", "brand")
PDF_OUT = os.path.join(SITE_DIR, "assets", "pdfs")
CHROME_BIN = "/usr/bin/google-chrome"

os.makedirs(PDF_OUT, exist_ok=True)


def b64_uri(path, mime):
    with open(path, "rb") as f:
        return f"data:{mime};base64,{base64.b64encode(f.read()).decode('ascii')}"


COVER_ART_URI = b64_uri(os.path.join(BRAND_DIR, "book-cover-art.jpg"), "image/jpeg")
SATYA_URI = b64_uri(os.path.join(BRAND_DIR, "satya-gunampalli.jpg"), "image/jpeg")
LOGO_URI = b64_uri(os.path.join(BRAND_DIR, "g5infotech_logo.png"), "image/png")


def chrome_print_pdf(html_str, out_pdf_path):
    with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False, encoding="utf-8") as tf:
        tf.write(html_str)
        tmp_html = tf.name
    try:
        cmd = [
            CHROME_BIN,
            "--headless=new",
            "--disable-gpu",
            "--no-sandbox",
            "--disable-dev-shm-usage",
            "--no-pdf-header-footer",
            f"--print-to-pdf={out_pdf_path}",
            f"file://{tmp_html}",
        ]
        subprocess.run(cmd, capture_output=True, text=True, check=True, timeout=60)
    finally:
        if os.path.exists(tmp_html):
            os.remove(tmp_html)


def build_cover_pdf():
    out_pdf = os.path.join(PDF_OUT, "Book_Cover_The_Age_of_AI_Agents.pdf")
    cover_html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
  @page {{ size: 8.5in 11in; margin: 0; }}
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  body {{
    width: 8.5in; height: 11in; overflow: hidden;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    background: #0b192c; color: #f8fafc; position: relative;
  }}
  .bg-art {{
    position: absolute; inset: 0;
    background: url("{COVER_ART_URI}") center/cover no-repeat;
  }}
  .scrim {{
    position: absolute; inset: 0;
    background: linear-gradient(180deg,
      rgba(9,20,36,0.92) 0%,
      rgba(9,20,36,0.58) 38%,
      rgba(9,20,36,0.22) 60%,
      rgba(9,20,36,0.94) 84%,
      rgba(9,20,36,0.98) 100%);
  }}
  .content {{
    position: relative; z-index: 2; height: 100%;
    padding: 0.7in 0.75in 0.65in;
    display: flex; flex-direction: column; justify-content: space-between;
  }}
  .top-row {{
    display: flex; justify-content: space-between; align-items: center;
    border-bottom: 1px solid rgba(217, 119, 6, 0.45);
    padding-bottom: 14px;
  }}
  .edition-tag {{
    font-size: 9.5pt; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase;
    color: #f59e0b;
  }}
  .g5-logo {{ height: 34px; background: rgba(255,255,255,0.95); padding: 4px 10px; border-radius: 6px; }}
  .title-block {{ margin-top: 0.35in; }}
  .kicker {{
    font-size: 10pt; font-weight: 600; letter-spacing: 0.12em; text-transform: uppercase;
    color: #5eead4; margin-bottom: 14px;
  }}
  h1 {{
    font-family: Georgia, "Times New Roman", serif;
    font-size: 44pt; line-height: 1.06; font-weight: 700; letter-spacing: -0.02em;
    color: #ffffff; margin-bottom: 18px;
  }}
  .subtitle {{
    font-family: Georgia, "Times New Roman", serif;
    font-size: 17pt; line-height: 1.38; color: #dbeafe; max-width: 6.4in;
  }}
  .stats-strip {{
    margin-top: 26px; display: inline-flex; gap: 18px;
    padding: 10px 18px; border-radius: 8px;
    background: rgba(15, 41, 66, 0.78); border: 1px solid rgba(94, 234, 212, 0.35);
    font-size: 9.5pt; color: #e2e8f0; font-weight: 600;
  }}
  .bottom-block {{
    display: flex; align-items: center; justify-content: space-between; gap: 22px;
    border-top: 1px solid rgba(255,255,255,0.2); padding-top: 22px;
  }}
  .author-lockup {{ display: flex; align-items: center; gap: 18px; }}
  .author-photo {{
    width: 96px; height: 96px; border-radius: 50%; object-fit: cover;
    border: 3px solid #f59e0b; box-shadow: 0 8px 24px rgba(0,0,0,0.45);
  }}
  .author-by {{ font-size: 8.5pt; letter-spacing: 0.14em; text-transform: uppercase; color: #93c5fd; font-weight: 700; }}
  .author-name {{ font-family: Georgia, serif; font-size: 22pt; font-weight: 700; color: #ffffff; margin: 2px 0; }}
  .author-role {{ font-size: 9.5pt; color: #cbd5e1; }}
  .author-contact {{ font-size: 8.8pt; color: #5eead4; margin-top: 4px; font-weight: 600; }}
  .endorsement {{
    text-align: right; max-width: 2.3in; font-size: 8.2pt; line-height: 1.45; color: #cbd5e1;
  }}
  .endorsement strong {{ color: #fbbf24; display: block; margin-bottom: 3px; font-size: 8.5pt; }}
</style>
</head>
<body>
  <div class="bg-art"></div>
  <div class="scrim"></div>
  <div class="content">
    <div>
      <div class="top-row">
        <span class="edition-tag">2nd Editorial Edition &middot; December 2026</span>
        <img src="{LOGO_URI}" alt="G5 InfoTech" class="g5-logo" />
      </div>
      <div class="title-block">
        <div class="kicker">Executive Strategy &amp; Enterprise Systems Architecture</div>
        <h1>The Age of<br/>AI Agents</h1>
        <p class="subtitle">From Personal AI Assistants to the AI-Native Enterprise — Architecture, Permission-Aware Intelligence, Tradeoffs &amp; Transformation Playbook</p>
        <div class="stats-strip">
          <span>22 Chapters</span> &middot;
          <span>21 Architecture Blueprints</span> &middot;
          <span>198 Curated Resources</span> &middot;
          <span>22 Interactive Mastery Labs</span>
        </div>
      </div>
    </div>
    <div class="bottom-block">
      <div class="author-lockup">
        <img src="{SATYA_URI}" alt="Satya Gunampalli" class="author-photo" />
        <div>
          <div class="author-by">Written By</div>
          <div class="author-name">Satya Gunampalli</div>
          <div class="author-role">AI Transformation Leader &middot; Founder, G5InfoTech</div>
          <div class="author-contact">satya@G5infotech.com &middot; satya-ai-guru.github.io/age-of-ai-agents</div>
        </div>
      </div>
      <div class="endorsement">
        <strong>Executive &amp; Systems Playbook</strong>
        Grounded in 70 verified primary sources, 198 curated resources, and the 1,000-employee Kestrel Systems enterprise reference architecture.
      </div>
    </div>
  </div>
</body>
</html>"""
    chrome_print_pdf(cover_html, out_pdf)
    print(f"  [PDF COVER] {out_pdf} ({os.path.getsize(out_pdf):,} bytes)")
    return out_pdf


def build_chapter_pdf(chap_meta):
    ch_num = chap_meta["chapter_number"]
    slug = chap_meta["slug"]
    data_path = os.path.join(SITE_DIR, chap_meta["data_file"])
    with open(data_path, "r", encoding="utf-8") as f:
        chap = json.load(f)

    # Inline diagram images as base64 data URIs so headless Chrome renders 100% crisply
    body_html = chap["html"]
    # Replace relative assets/diagrams/xxx.png with file:// absolute paths
    abs_diag_prefix = f"file://{os.path.join(SITE_DIR, 'assets', 'diagrams')}/"
    body_html = body_html.replace('src="assets/diagrams/', f'src="{abs_diag_prefix}')

    # Strip interactive UI buttons (Copy, Collapse, View Mermaid) for clean print PDF
    import re
    body_html = re.sub(r'<div class="mermaid-source-box".*?</div>\s*</div>\s*<pre.*?/pre>\s*</div>', "", body_html, flags=re.S)
    body_html = re.sub(r'<div class="mermaid-source-box"[^>]*>.*?</div>\s*</div>', "", body_html, flags=re.S)
    body_html = re.sub(r'<div class="code-actions">.*?</div>', "", body_html, flags=re.S)
    body_html = re.sub(r'<span class="figure-hint">.*?</span>', "", body_html, flags=re.S)

    # Build clean printable Curated Deep-Dive Resources section (YouTube, Blogs, White Papers)
    res_html = ""
    res_obj = chap.get("resources") or {}
    res_groups = [
        ("YouTube Talks & Executive Briefings", res_obj.get("videos", [])),
        ("Engineering & Strategy Blogs", res_obj.get("blogs", [])),
        ("White Papers, Academic Papers & Official Specs", res_obj.get("papers", [])),
    ]
    if any(items for _, items in res_groups):
        blocks = []
        for g_title, items in res_groups:
            if not items:
                continue
            li_html = "".join(
                f'<li><a href="{html.escape(it.get("url",""))}"><strong>{html.escape(it.get("title",""))}</strong></a>'
                f'{" — " + html.escape(it.get("creator","")) if it.get("creator") else ""}'
                f'{" (" + html.escape(it.get("date","")) + ")" if it.get("date") else ""}'
                f'<br/><span class="res-note">{html.escape(it.get("note",""))}</span></li>'
                for it in items
            )
            blocks.append(f'<div class="pdf-res-group"><h3>{g_title}</h3><ul class="pdf-res-list">{li_html}</ul></div>')
        res_html = f'<section class="pdf-res-section"><h2>Curated Deep-Dive Resources (Videos, Blogs &amp; White Papers)</h2>{"".join(blocks)}</section>'

    # Build clean printable Mastery Lab summary block if present in chap JSON
    lab_html = ""
    lab = chap.get("mastery_lab")
    if lab:
        scens = lab.get("scenario_challenges", [])
        diag = lab.get("readiness_diagnostic") or {}
        prompts = lab.get("workshop_prompts", [])
        scen_rows = "".join(
            f'<div class="lab-q"><div class="lab-q-head">{html.escape(sc.get("lens",""))} Scenario Challenge</div>'
            f'<p class="lab-scen">{html.escape(sc.get("scenario",""))}</p>'
            f'<p class="lab-prompt"><strong>Question:</strong> {html.escape(sc.get("question",""))}</p>'
            f'<ol type="A" class="lab-opts">' + "".join(f"<li>{html.escape(o)}</li>" for o in sc.get("options", [])) + "</ol>"
            f'<div class="lab-key"><strong>Answer Key &amp; Debrief:</strong> Option {chr(65 + int(sc.get("correct_index", 0)))} — {html.escape(sc.get("debrief",""))}</div></div>'
            for sc in scens
        )
        diag_stmts = diag.get("statements", [])
        diag_html = ""
        if diag_stmts:
            presc = diag.get("prescriptions") or {}
            diag_items = "".join(
                f'<li><strong>[ &nbsp; ]</strong> {html.escape(st.get("statement",""))} <em>({html.escape(st.get("why_it_matters",""))})</em></li>'
                for st in diag_stmts
            )
            diag_html = (
                f'<div class="lab-q"><div class="lab-q-head">Organizational Readiness Diagnostic (4-Point Audit)</div>'
                f'<ul class="pdf-diag-list">{diag_items}</ul>'
                f'<div class="lab-key"><strong>Scoring Guide:</strong><br/>'
                f'&bull; {html.escape(presc.get("low",""))}<br/>'
                f'&bull; {html.escape(presc.get("mid",""))}<br/>'
                f'&bull; {html.escape(presc.get("high",""))}</div></div>'
            )
        wp_rows = "".join(
            f'<div class="lab-q"><div class="lab-q-head">Whiteboard Workshop ({html.escape(wp.get("audience",""))})</div>'
            f'<p class="lab-prompt">{html.escape(wp.get("prompt",""))}</p>'
            f'<div class="lab-key"><strong>Principal Reference Answer:</strong> {html.escape(wp.get("model_answer",""))}</div></div>'
            for wp in prompts
        )
        lab_html = f'<section class="pdf-lab-section"><h2>Interactive Mastery Lab &amp; Leadership Answer Key</h2><p class="lab-intro">Practice these scenario challenges interactively online at <em>satya-ai-guru.github.io/age-of-ai-agents</em>, or use this printable key to facilitate executive and architecture team workshops.</p>{scen_rows}{diag_html}{wp_rows}</section>'

    pdf_name = f"Chapter_{ch_num}_{slug}.pdf"
    out_pdf = os.path.join(PDF_OUT, pdf_name)

    page_html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
  @page {{
    size: letter;
    margin: 0.72in 0.75in 0.75in;
  }}
  @page :first {{
    margin: 0.5in 0.65in 0.65in;
  }}
  * {{ box-sizing: border-box; }}
  body {{
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    font-size: 9.8pt; line-height: 1.6; color: #1a202c; margin: 0;
  }}
  .chap-cover {{
    background: linear-gradient(135deg, #0b192c 0%, #163252 100%);
    color: #ffffff; border-radius: 10px; padding: 26px 30px; margin-bottom: 20px;
    border-bottom: 4px solid #d97706;
  }}
  .cover-top {{
    display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;
    font-size: 8.2pt; letter-spacing: 0.1em; text-transform: uppercase; color: #5eead4; font-weight: 700;
  }}
  .cover-logo {{ height: 24px; background: rgba(255,255,255,0.95); padding: 3px 8px; border-radius: 4px; }}
  .chap-cover h1 {{
    font-family: Georgia, "Times New Roman", serif;
    font-size: 22pt; line-height: 1.18; margin: 0 0 8px; color: #ffffff;
  }}
  .chap-cover .sub {{
    font-family: Georgia, serif; font-size: 10.8pt; line-height: 1.45; color: #dbeafe; margin: 0 0 18px;
  }}
  .author-bar {{
    display: flex; align-items: center; justify-content: space-between; gap: 14px;
    padding-top: 12px; border-top: 1px solid rgba(255,255,255,0.18);
  }}
  .author-left {{ display: flex; align-items: center; gap: 10px; }}
  .author-left img {{
    width: 38px; height: 38px; border-radius: 50%; object-fit: cover; border: 2px solid #f59e0b;
  }}
  .author-left div {{ font-size: 8.5pt; line-height: 1.3; color: #e2e8f0; }}
  .author-left strong {{ color: #ffffff; font-size: 9.2pt; }}
  .edition-badge {{
    font-size: 7.6pt; color: #fbbf24; font-weight: 600; text-align: right;
  }}
  .dual-box {{
    display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 20px;
  }}
  .dcard {{
    padding: 12px 14px; border-radius: 7px; border: 1px solid #e2e8f0; font-size: 8.7pt; line-height: 1.48;
  }}
  .dcard-exec {{ background: #fdf8f2; border-left: 3.5px solid #9a3412; }}
  .dcard-eng {{ background: #f0f9f8; border-left: 3.5px solid #0e7c7b; }}
  .dcard-lbl {{
    font-size: 7.2pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 4px;
  }}
  .dcard-exec .dcard-lbl {{ color: #9a3412; }}
  .dcard-eng .dcard-lbl {{ color: #0e7c7b; }}

  h2 {{
    font-family: Georgia, serif; font-size: 14pt; color: #0f2942;
    margin: 22px 0 8px; padding-bottom: 4px; border-bottom: 1.5px solid #cbd5e1;
    page-break-after: avoid;
  }}
  h3 {{
    font-family: Georgia, serif; font-size: 11.2pt; color: #1e3a5f;
    margin: 15px 0 5px; page-break-after: avoid;
  }}
  p {{ margin: 0 0 9px; }}
  ul, ol {{ margin: 0 0 10px; padding-left: 18px; }}
  li {{ margin-bottom: 3.5px; }}
  a {{ color: #0e7c7b; text-decoration: none; word-break: break-word; }}
  code {{
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 8.2pt; background: #f1f5f9; padding: 1px 4px; border-radius: 3px; color: #0f2942;
  }}
  .callout {{
    padding: 12px 15px; border-radius: 7px; margin: 14px 0; border: 1px solid #e2e8f0;
    break-inside: avoid; font-size: 9.2pt;
  }}
  .callout-exec {{ background: #fdf8f2; border-left: 4px solid #9a3412; }}
  .callout-eng {{ background: #f0f9f8; border-left: 4px solid #0e7c7b; }}
  .callout-label {{
    font-size: 7.4pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 5px;
  }}
  .callout-exec .callout-label {{ color: #9a3412; }}
  .callout-eng .callout-label {{ color: #0e7c7b; }}
  .editorial-quote {{
    margin: 14px 0; padding: 10px 15px; border-left: 3px solid #94a3b8;
    background: #f8fafc; font-style: italic; color: #334155;
  }}
  .code-container {{
    margin: 12px 0; border: 1px solid #cbd5e1; border-radius: 6px; overflow: hidden;
    background: #f8fafc; break-inside: avoid;
  }}
  .code-header {{
    background: #e2e8f0; padding: 4px 10px; font-size: 7.5pt; font-weight: 700; color: #334155;
    font-family: ui-monospace, monospace;
  }}
  .code-container pre {{
    margin: 0; padding: 10px 12px; font-size: 7.6pt; line-height: 1.42;
    white-space: pre-wrap; word-break: break-word; overflow-x: hidden;
  }}
  .code-container pre code {{ background: transparent; padding: 0; font-size: inherit; }}
  .chapter-figure {{ margin: 16px 0; text-align: center; break-inside: avoid; }}
  .figure-frame {{ border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px; background: #ffffff; }}
  .chapter-figure img {{ max-width: 100%; max-height: 4.5in; height: auto; display: block; margin: 0 auto; }}
  .chapter-figure figcaption {{ font-size: 8pt; color: #64748b; margin-top: 5px; font-style: italic; }}
  .table-scroll {{ margin: 12px 0; }}
  table {{ width: 100%; border-collapse: collapse; font-size: 8.2pt; line-height: 1.4; }}
  th {{ background: #0f2942; color: #ffffff; text-align: left; padding: 6px 8px; font-weight: 600; }}
  td {{ padding: 6px 8px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }}
  tr:nth-child(even) td {{ background: #f8fafc; }}
  .mbadge {{
    display: inline-block; font-size: 6.8pt; font-weight: 700; padding: 1px 5px; border-radius: 3px;
    font-family: ui-monospace, monospace; border: 1px solid #cbd5e1; background: #f1f5f9; color: #0f2942;
  }}
  .mb-deployed {{ background: #ecfdf5; color: #047857; border-color: #a7f3d0; }}
  .mb-emerging {{ background: #f0fdfa; color: #0e7c7b; border-color: #99f6e4; }}
  .mb-experimental {{ background: #fef3eb; color: #9a3412; border-color: #fed7aa; }}
  .mb-illustrative {{ background: #fef9c3; color: #854d0e; border-color: #fde047; }}
  .callout-bridge {{ background: #f1f5f9; border-left: 4px solid #0f2942; }}
  .callout-bridge .callout-label {{ color: #0f2942; }}

  .pdf-res-section {{ margin-top: 20px; page-break-before: auto; }}
  .pdf-res-group {{ margin-bottom: 10px; break-inside: avoid; }}
  .pdf-res-list {{ list-style: disc; padding-left: 18px; font-size: 8.5pt; line-height: 1.48; }}
  .pdf-res-list li {{ margin-bottom: 6px; }}
  .res-note {{ color: #475569; font-size: 8.1pt; }}
  .pdf-diag-list {{ list-style: none; padding-left: 0; font-size: 8.4pt; margin: 6px 0 8px; }}
  .pdf-diag-list li {{ margin-bottom: 5px; }}

  .pdf-lab-section {{ margin-top: 22px; page-break-before: always; }}
  .lab-intro {{ font-size: 8.8pt; color: #475569; margin-bottom: 14px; }}
  .lab-q {{
    border: 1px solid #cbd5e1; border-radius: 7px; padding: 11px 14px; margin-bottom: 12px;
    background: #ffffff; break-inside: avoid;
  }}
  .lab-q-head {{
    font-size: 7.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em;
    color: #0e7c7b; margin-bottom: 4px;
  }}
  .lab-scen {{ font-size: 8.8pt; color: #334155; font-style: italic; margin-bottom: 6px; }}
  .lab-prompt {{ font-size: 9pt; color: #0f172a; margin-bottom: 6px; }}
  .lab-opts {{ font-size: 8.5pt; color: #334155; margin-bottom: 8px; }}
  .lab-key {{
    background: #f0f9f8; border-left: 3px solid #0e7c7b; padding: 7px 10px; border-radius: 4px;
    font-size: 8.3pt; color: #1e293b;
  }}
  .pdf-footer-colophon {{
    margin-top: 24px; padding-top: 10px; border-top: 1px solid #cbd5e1;
    font-size: 7.8pt; color: #64748b; display: flex; justify-content: space-between;
  }}
</style>
</head>
<body>
  <div class="chap-cover">
    <div class="cover-top">
      <span>The Age of AI Agents &middot; Chapter {html.escape(ch_num)} &middot; {html.escape(chap_meta["website_section"])}</span>
      <img src="{LOGO_URI}" alt="G5 InfoTech" class="cover-logo" />
    </div>
    <h1>{html.escape(chap_meta["title"])}</h1>
    <p class="sub">{html.escape(chap_meta["subtitle"])}</p>
    <div class="author-bar">
      <div class="author-left">
        <img src="{SATYA_URI}" alt="Satya Gunampalli" />
        <div>
          <strong>Satya Gunampalli</strong><br/>
          AI Transformation Leader &middot; Founder, G5InfoTech &middot; satya@G5infotech.com
        </div>
      </div>
      <div class="edition-badge">
        2nd Editorial Edition (Dec 2026)<br/>
        {chap_meta["reading_time_min"]} min read &middot; {chap_meta["body_words"]:,} words
      </div>
    </div>
  </div>

  <div class="dual-box">
    <div class="dcard dcard-exec">
      <div class="dcard-lbl">Executive Takeaway</div>
      <div>{html.escape(chap_meta["executive_takeaway"])}</div>
    </div>
    <div class="dcard dcard-eng">
      <div class="dcard-lbl">Engineering &amp; Architecture Scope</div>
      <div>{html.escape(chap_meta["engineering_deep_dive"])}</div>
    </div>
  </div>

  <main>
    {body_html}
    {res_html}
    {lab_html}
  </main>

  <div class="pdf-footer-colophon">
    <span>&copy; 2026 Satya Gunampalli &middot; The Age of AI Agents (2nd Editorial Edition)</span>
    <span>Interactive Site: satya-ai-guru.github.io/age-of-ai-agents</span>
  </div>
</body>
</html>"""

    chrome_print_pdf(page_html, out_pdf)
    sz_kb = round(os.path.getsize(out_pdf) / 1024, 1)
    print(f"  [PDF CH {ch_num}] {pdf_name} ({sz_kb:,.1f} KB)", flush=True)
    return ch_num, pdf_name, sz_kb


def main():
    idx_path = os.path.join(DATA_DIR, "site-index.json")
    with open(idx_path, "r", encoding="utf-8") as f:
        idx = json.load(f)

    print("Generating Book Cover PDF + 22 Chapter PDFs via Headless Chrome...")
    cover_pdf = build_cover_pdf()
    cover_kb = round(os.path.getsize(cover_pdf) / 1024, 1)
    idx["cover_pdf_kb"] = cover_kb

    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
        results = list(ex.map(build_chapter_pdf, idx["chapters"]))

    size_map = {ch_num: sz_kb for ch_num, _, sz_kb in results}
    total_kb = cover_kb
    for c in idx["chapters"]:
        kb = size_map.get(c["chapter_number"], 0)
        c["pdf_size_kb"] = kb
        total_kb += kb

    with open(idx_path, "w", encoding="utf-8") as f:
        json.dump(idx, f, ensure_ascii=False)

    print(f"\nCOMPLETE: Built Book Cover PDF + {len(results)}/22 Chapter PDFs in {PDF_OUT} (Total: {total_kb/1024:.2f} MB)")


if __name__ == "__main__":
    main()
