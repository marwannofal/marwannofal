// The preview uses the same ordered cards, descriptions and links as README.md.
export function makePreview(user, rows, src) {
  const pane = (theme) => `<article class="${theme}" aria-label="${theme} theme">
    <header><b>${user} / README.md</b><span>${theme}</span></header>
    <div class="readme">${rows
      .map(
        (row) =>
          `<div class="row">${row
            .map(({ key, alt, href, width }) => {
              const img = `<img src="${src('profile/cards/' + key + '-' + theme + '.svg')}" alt="${alt}">`;
              return href
                ? `<a href="${href}" style="width:${width}%" target="_blank" rel="noopener noreferrer">${img}</a>`
                : `<div style="width:${width}%">${img}</div>`;
            })
            .join('')}</div>`
      )
      .join('\n')}</div>
  </article>`;
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${user} · README preview</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#eaeef2;color:#1f2328;font:14px system-ui,sans-serif}
nav,header,.row,.modes{display:flex;align-items:center;justify-content:space-between}
nav{padding:14px max(16px,3vw);gap:12px;background:#fff;border-bottom:1px solid #d0d7de;position:sticky;top:0;z-index:1;flex-wrap:wrap}
strong{display:flex;align-items:center;gap:14px;font-size:16px}
strong:before{content:"";width:8px;height:8px;margin:0 6px 6px 0;border-radius:2px;background:#9a0b10;box-shadow:10px 0 #e1141a,0 10px #f08a80,10px 10px #f7c6bf}
.modes{background:#eaeef2;border-radius:8px;padding:4px;gap:3px}
label{cursor:pointer;padding:7px 14px;font-weight:600;border-radius:5px}
input{position:absolute;opacity:0;width:1px;height:1px}
label:has(:checked){background:#fff;box-shadow:0 1px 3px #0002}
label:has(:focus-visible){outline:2px solid #e1141a}
main{display:flex;justify-content:center;align-items:flex-start;gap:22px;padding:24px 12px 60px}
article{background:#fff;border:1px solid #d0d7de;border-radius:12px;max-width:946px;min-width:0;width:100%}
header{padding:18px 24px;font:14px ui-monospace,monospace}
header span{text-transform:capitalize}
.dark{background:#0d1117;color:#f0f6fc;border-color:#30363d}
.readme{padding:0 min(2.2vw,24px) min(2.2vw,24px)}
.row{align-items:stretch;margin-bottom:clamp(5px,1vw,16px)}
.row:last-child{margin:0}
img{width:100%;height:auto;display:block}
body:has(#light:checked) .dark,body:has(#dark:checked) .light{display:none}
body:has(#dark:checked){background:#010409}
@media(max-width:1240px){main{flex-direction:column;align-items:center}}
@media(max-width:540px){nav{justify-content:center;padding:10px}main{padding:12px 3px}header{font-size:11px;padding:14px}}
</style>
<nav><strong>README preview</strong>
<div class="modes" role="radiogroup" aria-label="Preview theme">
<label><input type="radio" id="light" name="mode">Light</label>
<label><input type="radio" id="dark" name="mode">Dark</label>
<label><input type="radio" id="both" name="mode" checked>Both</label>
</div></nav>
<main>${pane('light')}${pane('dark')}</main>
</html>\n`;
}
