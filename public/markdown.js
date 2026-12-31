// Lightweight, XSS-safe Markdown renderer for Orin AI
(() => {
  const escHtml = (s) =>
    String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const safeUrl = (url) => {
    const u = String(url || "").trim();
    if (/^(https?:\/\/|mailto:)/i.test(u)) return escHtml(u);
    return "#";
  };

  function renderCodeBlock(lang, code) {
    const cleanLang = (lang || "text").replace(/[^a-zA-Z0-9_+#.-]/g, "") || "text";
    const escaped = escHtml(code.replace(/\n$/, ""));
    return (
      `<div class="code-block">` +
      `<div class="code-head">` +
      `<span class="code-lang">${escHtml(cleanLang)}</span>` +
      `<button type="button" class="copy-code-btn" data-copy-code>` +
      `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>` +
      `<span>Copy</span></button></div>` +
      `<pre><code class="lang-${escHtml(cleanLang)}">${escaped}</code></pre>` +
      `</div>`
    );
  }

  function formatInline(text) {
    const codes = [];
    // Stash inline code first
    let s = text.replace(/`([^`\n]+)`/g, (_, c) => {
      const idx = codes.push(`<code>${escHtml(c)}</code>`) - 1;
      return `\u0000IC${idx}\u0000`;
    });

    s = escHtml(s);

    // Links [text](url)
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
      return `<a href="${safeUrl(url)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
    });

    // Bare URLs (not inside href="...")
    s = s.replace(/(^|[\s(>])(https?:\/\/[^\s<)]+)/g, (m, pre, url) => {
      const trimmed = url.replace(/[.,;!?]+$/, "");
      const tail = url.slice(trimmed.length);
      return `${pre}<a href="${safeUrl(trimmed)}" target="_blank" rel="noopener noreferrer">${trimmed}</a>${tail}`;
    });

    // Bold + italic
    s = s.replace(/\*\*\*([^*\n]+)\*\*\*/g, "<strong><em>$1</em></strong>");
    s = s.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/__([^_\n]+)__/g, "<strong>$1</strong>");
    s = s.replace(/(^|[^\*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
    s = s.replace(/(^|[^\w])_([^_\n]+)_(?=[^\w]|$)/g, "$1<em>$2</em>");
    s = s.replace(/~~([^~\n]+)~~/g, "<del>$1</del>");

    // Restore inline code
    s = s.replace(/\u0000IC(\d+)\u0000/g, (_, i) => codes[Number(i)]);
    return s;
  }

  function isTableRow(line) {
    return /^\s*\|?.+\|.+\|?\s*$/.test(line);
  }

  function isTableDivider(line) {
    return /^\s*\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?\s*$/.test(line);
  }

  function splitTableRow(line) {
    return line
      .trim()
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((cell) => cell.trim());
  }

  function renderMarkdown(raw) {
    if (!raw) return "";
    const text = String(raw).replace(/\r\n/g, "\n");
    const blocks = [];

    // Extract fenced code blocks (including unclosed trailing block while streaming)
    const stashed = text.replace(/```([\w+#.-]*)[ \t]*\n?([\s\S]*?)(```|$)/g, (_, lang, code) => {
      const idx = blocks.push(renderCodeBlock(lang, code)) - 1;
      return `\n\u0000CB${idx}\u0000\n`;
    });

    const lines = stashed.split("\n");
    const out = [];
    let i = 0;

    while (i < lines.length) {
      const startIdx = i;
      const line = lines[i];

      // Blank line
      if (!line.trim()) {
        i++;
        continue;
      }

      // Stashed code block
      const cbMatch = line.trim().match(/^\u0000CB(\d+)\u0000$/);
      if (cbMatch) {
        out.push(blocks[Number(cbMatch[1])]);
        i++;
        continue;
      }

      // Horizontal rule
      if (/^\s*([-*_])\s*\1\s*\1(\s*\1)*\s*$/.test(line)) {
        out.push("<hr />");
        i++;
        continue;
      }

      // Heading (also handles mid-stream heading like "## ")
      const hMatch = line.match(/^(#{1,6})\s+(.*)$/);
      if (hMatch) {
        const lvl = hMatch[1].length;
        if (hMatch[2].trim()) {
          out.push(`<h${lvl}>${formatInline(hMatch[2].trim())}</h${lvl}>`);
        }
        i++;
        continue;
      }

      // Blockquote
      if (/^\s*>\s?/.test(line)) {
        const qLines = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
          qLines.push(lines[i].replace(/^\s*>\s?/, ""));
          i++;
        }
        out.push(`<blockquote>${renderMarkdown(qLines.join("\n"))}</blockquote>`);
        continue;
      }

      // Table
      if (i + 1 < lines.length && isTableRow(line) && isTableDivider(lines[i + 1])) {
        const headers = splitTableRow(line);
        const aligns = splitTableRow(lines[i + 1]).map((cell) => {
          if (cell.startsWith(":") && cell.endsWith(":")) return "center";
          if (cell.endsWith(":")) return "right";
          return "left";
        });
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim() && isTableRow(lines[i])) {
          rows.push(splitTableRow(lines[i]));
          i++;
        }
        let html = '<div class="table-wrap"><table><thead><tr>';
        headers.forEach((h, idx) => {
          html += `<th style="text-align:${aligns[idx] || "left"}">${formatInline(h)}</th>`;
        });
        html += "</tr></thead><tbody>";
        rows.forEach((r) => {
          html += "<tr>";
          headers.forEach((_, idx) => {
            html += `<td style="text-align:${aligns[idx] || "left"}">${formatInline(r[idx] || "")}</td>`;
          });
          html += "</tr>";
        });
        html += "</tbody></table></div>";
        out.push(html);
        continue;
      }

      // Unordered list (including task checkboxes)
      if (/^\s*[-*•]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
          let content = lines[i].replace(/^\s*[-*•]\s+/, "");
          const taskMatch = content.match(/^\[([ xX])\]\s+(.*)$/);
          if (taskMatch) {
            const checked = taskMatch[1].toLowerCase() === "x" ? " checked" : "";
            items.push(`<li class="task"><input type="checkbox" disabled${checked} /> ${formatInline(taskMatch[2])}</li>`);
          } else {
            items.push(`<li>${formatInline(content)}</li>`);
          }
          i++;
        }
        out.push(`<ul>${items.join("")}</ul>`);
        continue;
      }

      // Ordered list
      if (/^\s*\d+\.\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
          items.push(`<li>${formatInline(lines[i].replace(/^\s*\d+\.\s+/, ""))}</li>`);
          i++;
        }
        out.push(`<ol>${items.join("")}</ol>`);
        continue;
      }

      // Regular paragraph (stop at block boundaries)
      const pLines = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^\u0000CB\d+\u0000$/.test(lines[i].trim()) &&
        !/^(#{1,6})\s+/.test(lines[i]) &&
        !/^\s*>\s?/.test(lines[i]) &&
        !/^\s*[-*•]\s+/.test(lines[i]) &&
        !/^\s*\d+\.\s+/.test(lines[i]) &&
        !/^\s*([-*_])\s*\1\s*\1(\s*\1)*\s*$/.test(lines[i]) &&
        !(i + 1 < lines.length && isTableRow(lines[i]) && isTableDivider(lines[i + 1]))
      ) {
        pLines.push(formatInline(lines[i]));
        i++;
      }
      if (pLines.length) {
        out.push(`<p>${pLines.join("<br />")}</p>`);
      }

      // Mathematical guarantee: ALWAYS advance i so streaming tokens can NEVER freeze the browser
      if (i === startIdx) {
        out.push(`<p>${formatInline(line)}</p>`);
        i++;
      }
    }

    return out.join("");
  }

  window.renderMarkdown = renderMarkdown;
  window.escapeHtml = escHtml;
})();
