// Inline styles so the page is a single file that opens anywhere, offline or attached to an email.
export const styles = `
:root {
  --bg: #f7f4ee;
  --surface: #fffdf9;
  --text: #24221f;
  --muted: #6b665d;
  --line: #e4ddd0;
  --accent: #2f6b4f;
  --accent-soft: #e3efe7;
  --warn-bg: #fff3d6;
  --warn-text: #7a5300;
  --header-bg: #23402f;
  --header-text: #f4f1ea;
  --header-muted: #b9c9bd;
  color-scheme: light;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #171a18;
    --surface: #1f2321;
    --text: #e8e5df;
    --muted: #a39e94;
    --line: #333833;
    --accent: #7fc29d;
    --accent-soft: #23352b;
    --warn-bg: #3a2f14;
    --warn-text: #f0cf80;
    --header-bg: #13261b;
    --header-text: #eef0ea;
    --header-muted: #9fb5a6;
    color-scheme: dark;
  }
}

* { box-sizing: border-box; }
html { scroll-behavior: smooth; scroll-padding-top: 1.5rem; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font: 17px/1.65 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
}
a { color: var(--accent); text-underline-offset: 0.18em; }
code {
  font: 0.88em ui-monospace, SFMono-Regular, Menlo, monospace;
  background: var(--accent-soft);
  padding: 0.1em 0.35em;
  border-radius: 4px;
}

.page-header { background: var(--header-bg); color: var(--header-text); }
.page-header-inner { max-width: 72rem; margin: 0 auto; padding: 3rem 1rem 2.25rem; }
.page-header h1 {
  font: 600 clamp(2rem, 5vw, 3rem)/1.1 "Iowan Old Style", "Palatino Linotype", Georgia, serif;
  margin: 0.25rem 0 1rem;
  letter-spacing: -0.01em;
  text-wrap: balance;
}
.eyebrow {
  margin: 0;
  font-size: 0.78rem;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--header-muted);
}
.source { margin: 0; font-size: 0.9rem; color: var(--header-muted); }
.source a { color: var(--header-text); }
.source code { background: rgb(255 255 255 / 0.1); color: var(--header-text); }
.source-warning {
  display: inline-block;
  margin: 0.75rem 0 0;
  padding: 0.3rem 0.7rem;
  border-radius: 6px;
  font-size: 0.85rem;
  background: var(--warn-bg);
  color: var(--warn-text);
}

.layout {
  max-width: 72rem;
  margin: 0 auto;
  padding: 2rem 1rem 4rem;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 2rem;
}
@media (min-width: 900px) {
  .layout { grid-template-columns: 15rem minmax(0, 1fr); gap: 3rem; }
  .toc { position: sticky; top: 1.5rem; align-self: start; max-height: calc(100vh - 3rem); overflow: auto; }
}

.toc details { border-left: 2px solid var(--line); padding-left: 1rem; }
.toc summary {
  cursor: pointer;
  font-size: 0.78rem;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--muted);
  margin-bottom: 0.5rem;
}
.toc ol { list-style: none; margin: 0; padding: 0; }
.toc li { margin: 0.35rem 0; font-size: 0.95rem; line-height: 1.35; }
.toc a { color: var(--text); text-decoration: none; }
.toc a:hover { color: var(--accent); text-decoration: underline; }

.content { max-width: 44rem; }
.content > p:first-child { font-size: 1.2rem; line-height: 1.55; }
.content h2 {
  font: 600 1.75rem/1.2 "Iowan Old Style", "Palatino Linotype", Georgia, serif;
  margin: 3rem 0 1rem;
  padding-top: 1.5rem;
  border-top: 1px solid var(--line);
}
.content h3 { font-size: 1.15rem; margin: 2rem 0 0.5rem; color: var(--accent); }
.content h4 { font-size: 1rem; margin: 1.5rem 0 0.5rem; }
.content p, .content ul, .content ol { margin: 0 0 1rem; }
.content ul { padding-left: 1.25rem; }
.content li { margin: 0.3rem 0; }
.content li::marker { color: var(--accent); }
.content strong { font-weight: 650; }
.content blockquote {
  margin: 1.5rem 0;
  padding: 0.75rem 1rem;
  background: var(--accent-soft);
  border-left: 3px solid var(--accent);
  border-radius: 0 6px 6px 0;
}
.content table { width: 100%; border-collapse: collapse; margin: 1.5rem 0; font-size: 0.95rem; display: block; overflow-x: auto; }
.content th, .content td { text-align: left; padding: 0.55rem 0.75rem; border-bottom: 1px solid var(--line); }
.content th { font-weight: 600; color: var(--muted); }
.content pre { background: var(--surface); border: 1px solid var(--line); border-radius: 8px; padding: 1rem; overflow-x: auto; }
.content pre code { background: none; padding: 0; }

@media print {
  body { background: #fff; color: #000; font-size: 11pt; }
  .page-header { background: none; color: #000; border-bottom: 1px solid #ccc; }
  .page-header-inner { padding: 0 0 1rem; }
  .eyebrow, .source, .source a, .source code { color: #444; background: none; }
  .toc { display: none; }
  .layout { display: block; padding: 1rem 0; }
  .content { max-width: none; }
  .content h2 { break-after: avoid; }
}
`;
