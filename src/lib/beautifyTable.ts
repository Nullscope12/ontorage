/**
 * Generates a crisp, theme-aware, publication-grade HTML table widget from raw table rows.
 * Auto-detects status/priority cells and renders clean pill badges + right-aligned numbers.
 */
function esc(val: string): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderCellContent(raw: string, isLight: boolean): { html: string; align: 'left' | 'right' | 'center' } {
  const txt = String(raw ?? '').trim();
  if (!txt) return { html: `<span style="opacity:.38">—</span>`, align: 'left' };

  // Link auto-link
  if (/^https?:\/\/\S+$/i.test(txt)) {
    const label = txt.replace(/^https?:\/\/(?:www\.)?/i, '').slice(0, 32);
    return {
      html: `<a href="${esc(txt)}" target="_blank" rel="noopener noreferrer" style="color:${isLight ? '#b87014' : '#e8a84b'};text-decoration:none;font-weight:500">${esc(label)} ↗</a>`,
      align: 'left',
    };
  }

  // Status / Priority badge pills
  const low = txt.toLowerCase();
  const badgeMap: Array<[RegExp, string, string]> = [
    [/^(done|completed?|shipped|paid|ready|yes|active|high confidence|on track|approved|selected|✓)$/, isLight ? '#059669' : '#4cc38a', isLight ? 'rgba(5,150,105,0.12)' : 'rgba(76,195,138,0.16)'],
    [/^(in progress|review|investigating|scripting|medium|pending|proposed|drafted|scheduled|reading|discovery|negotiation)$/, isLight ? '#b87014' : '#e8a84b', isLight ? 'rgba(184,112,20,0.12)' : 'rgba(232,168,75,0.16)'],
    [/^(urgent|critical|blocked|rejected|broken|high|overdue|no)$/, isLight ? '#dc2626' : '#f87171', isLight ? 'rgba(220,38,38,0.10)' : 'rgba(248,113,113,0.16)'],
    [/^(todo|to do|backlog|idea|planned|queue|open|low|normal|later)$/, isLight ? '#2563eb' : '#60a5fa', isLight ? 'rgba(37,99,235,0.10)' : 'rgba(96,165,250,0.16)'],
  ];
  for (const [rx, fg, bg] of badgeMap) {
    if (rx.test(low)) {
      return {
        html: `<span style="display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;font-size:11.5px;font-weight:600;color:${fg};background:${bg};border:1px solid ${fg}38;white-space:nowrap">${esc(txt)}</span>`,
        align: 'center',
      };
    }
  }

  // Numeric / currency values right-aligned tabular-nums
  if (/^[$€£₹]?\s*-?\d[\d,]*(\.\d+)?\s*(%|\/5|\/10|s|ms|m|h|k|x)?$/i.test(txt)) {
    return {
      html: `<span style="font-variant-numeric:tabular-nums;font-weight:600">${esc(txt)}</span>`,
      align: 'right',
    };
  }

  return { html: esc(txt), align: 'left' };
}

export function beautifyTableToHtml(
  rows: string[][],
  hasHeader = true,
  isLight = false,
  title?: string
): string {
  const safeRows = rows.length ? rows : [['Item', 'Status', 'Notes'], ['Example', 'Done', 'Updated']];
  const head = hasHeader ? safeRows[0] : null;
  const body = hasHeader ? safeRows.slice(1) : safeRows;

  const bg = isLight ? '#ffffff' : '#18181d';
  const cardBorder = isLight ? 'rgba(24,24,27,0.12)' : 'rgba(255,255,255,0.12)';
  const headBg = isLight
    ? 'linear-gradient(135deg, #f6f2e9 0%, #ede6d6 100%)'
    : 'linear-gradient(135deg, #25221d 0%, #1f2027 100%)';
  const headInk = isLight ? '#261e14' : '#f4e3c1';
  const ink = isLight ? '#18181b' : '#ececef';
  const zebra = isLight ? 'rgba(24,24,27,0.025)' : 'rgba(255,255,255,0.025)';
  const hover = isLight ? 'rgba(184,112,20,0.06)' : 'rgba(232,168,75,0.07)';
  const line = isLight ? 'rgba(24,24,27,0.08)' : 'rgba(255,255,255,0.07)';
  const accent = isLight ? '#b87014' : '#e8a84b';

  const headerHtml = head
    ? `<thead><tr>${head
        .map(
          (c) =>
            `<th style="padding:12px 15px;text-align:left;font-size:11px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:${headInk};border-bottom:2px solid ${accent}55;white-space:nowrap">${esc(c)}</th>`
        )
        .join('')}</tr></thead>`
    : '';

  const bodyHtml = `<tbody>${body
    .map(
      (r, ri) =>
        `<tr style="background:${ri % 2 === 1 ? zebra : 'transparent'};transition:background 120ms" onmouseover="this.style.background='${hover}'" onmouseout="this.style.background='${ri % 2 === 1 ? zebra : 'transparent'}'">${r
          .map((cell, ci) => {
            const { html, align } = renderCellContent(cell, isLight);
            return `<td style="padding:11px 15px;text-align:${align};font-size:13px;color:${ink};border-bottom:${ri === body.length - 1 ? '0' : `1px solid ${line}`};font-weight:${ci === 0 ? 600 : 400};vertical-align:middle">${html}</td>`;
          })
          .join('')}</tr>`
    )
    .join('')}</tbody>`;

  const titleHtml = title
    ? `<div style="padding:12px 15px 0;font-size:14px;font-weight:700;color:${ink}">${esc(title)}</div>`
    : '';

  return `<div style="font-family:Inter,system-ui,sans-serif;background:${bg};border:1px solid ${cardBorder};border-radius:14px;overflow:hidden;box-shadow:0 10px 30px -16px rgba(0,0,0,0.4)">
  ${titleHtml}
  <div style="overflow-x:auto">
    <table style="width:100%;border-collapse:collapse;border-spacing:0">
      ${headerHtml ? `<thead style="background:${headBg}">${headerHtml.replace(/^<thead>|<\/thead>$/g, '')}</thead>` : ''}
      ${bodyHtml}
    </table>
  </div>
</div>`;
}
