// The site's own visual recipe, written by the design stage and owned by the
// site's engineer from then on. PageRenderer links it in every page's <head>;
// the platform ships no stylesheet of its own, so the site's look is this
// recipe and the styles its engineer writes. Rules that fetch, execute or
// cover the page are not allowed in it.
export const recipeStyles: string = `
:root{--background:#F2F4F1;--surface:#FFFFFF;--text:#16211E;--accent:#0E5A4C;--secondary:#7A5F14;--edge:#6E8680;--edge-soft:#DCE3DF;--ink-quiet:#44554F;--radius:8px;--radius-lg:14px}
html{background:var(--background);color:var(--text);font:400 17px/1.6 var(--font-body);overflow-x:hidden}
h1,h2,h3,.lead{text-wrap:balance;font-family:var(--font-heading);font-weight:600}
p,li,figcaption{text-wrap:pretty}
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
.container{max-width:1120px;margin:0 auto;padding:0 24px}
.btn-primary{background:var(--accent);color:#fff;border:none;border-radius:var(--radius);min-height:44px;padding:12px 24px;font-weight:600;transition:background-color .15s ease,opacity .15s ease}
.btn-primary:hover{background:#0B473C}.btn-primary:active{background:#093A31}
.btn-primary[aria-disabled="true"],.btn-primary:disabled{opacity:.45;cursor:not-allowed}
.btn-secondary{background:var(--surface);color:var(--accent);border:1.5px solid var(--accent);border-radius:var(--radius);min-height:44px;padding:12px 24px;font-weight:600}
.btn-secondary:hover{background:#E7ECE9}.btn-secondary:active{background:#DDE4E1}
.quiet-link{color:var(--accent);font-weight:600;text-underline-offset:2px;min-height:24px;display:inline-block}
input[type=text],input[type=search],select{appearance:none;border:1.5px solid var(--edge);border-radius:var(--radius);padding:12px;background:var(--surface);color:var(--text);min-height:44px;max-width:100%}
input:hover,select:hover{border-color:var(--accent)}
input:focus-visible,select:focus-visible,textarea:focus-visible{outline:2px solid var(--accent);outline-offset:1px;border-color:var(--accent)}
input[type=range]{appearance:none;height:6px;border-radius:3px;background:var(--edge-soft)}
input[type=range]::-webkit-slider-thumb{appearance:none;width:22px;height:22px;border-radius:50%;background:var(--accent);border:2px solid var(--surface)}
input[type=range]:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.dropzone{border:1.5px dashed var(--edge);border-radius:var(--radius-lg);padding:24px;background:var(--surface)}
.dropzone:hover,.dropzone.dragover{border-color:var(--accent)}
.chip{border-radius:99px;padding:3px 10px;font-size:.8rem;font-weight:600}
.chip-official{background:var(--accent);color:#fff}.chip-draft{background:var(--secondary);color:#fff}
.table-wrap{overflow-x:auto;max-width:100%}.status-table th,.status-table td{padding:14px;text-align:left;border-bottom:1px solid var(--edge-soft)}
.surface-card{background:var(--surface);border-radius:var(--radius-lg);padding:24px;max-width:100%}
.plan-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;margin-top:24px}
.plan-card{background:var(--surface);border-radius:var(--radius-lg);padding:24px;display:flex;flex-direction:column;gap:12px}
.plan-card-paid{box-shadow:inset 0 3px 0 var(--accent)}
.plan-card h3{margin:0}
.plan-body{margin:0;color:var(--ink-quiet)}
.plan-cta{margin-top:auto;text-align:center;display:block}
.plan-annual{color:var(--accent);font-weight:600;text-underline-offset:2px;font-size:.95rem;text-align:center}
.small-note{font-size:.9rem;color:var(--ink-quiet);margin-top:12px}
img,figure,table{max-width:100%}
.zh,.pair .zh{overflow-wrap:anywhere}
body{overflow-wrap:break-word}
a:focus-visible,button:focus-visible,summary:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
@media(max-width:900px){.tool-card{order:-1;width:100%}.pair{grid-template-columns:1fr}.parts{grid-template-columns:1fr}table.status{min-width:0}.plan-grid{grid-template-columns:1fr;gap:20px}.plan-card{max-width:100%;min-width:0}.plan-body,.plan-annual{overflow-wrap:anywhere}}
.site-header{background:var(--surface);border-bottom:1px solid var(--edge-soft)}
.skip-link{position:absolute;left:16px;top:-48px;background:var(--accent);color:#fff;padding:10px 16px;border-radius:var(--radius);z-index:60;transition:top .15s ease}
.skip-link:focus{top:12px}
.site-header-inner{display:flex;align-items:center;gap:24px;min-height:64px;flex-wrap:nowrap}
.brand{display:inline-flex;align-items:center;gap:10px;min-height:44px;color:var(--text);text-decoration:none;font-weight:700;font-family:var(--font-heading)}
.site-nav{margin-inline-start:auto}
.site-nav ul{list-style:none;display:flex;align-items:center;gap:clamp(12px,2vw,28px);margin:0;padding:0;white-space:nowrap}
.site-nav a{display:inline-flex;align-items:center;min-height:44px;padding:0 6px;color:var(--text);text-decoration:none;font-weight:600}
.site-nav a:hover{color:var(--accent);text-decoration:underline;text-underline-offset:3px}
.site-nav a[aria-current=page]{color:var(--accent);text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:3px}
.site-header-end{display:flex;align-items:center;gap:12px;flex:none}
.menu-btn{display:none;appearance:none;border:1.5px solid var(--edge);background:var(--surface);color:var(--text);border-radius:var(--radius);min-height:44px;padding:10px 16px;font-weight:600;font-family:var(--font-body)}
.menu-btn:hover{border-color:var(--accent);color:var(--accent)}
.site-menu{background:var(--surface);border-top:1px solid var(--edge-soft);padding:8px 0 16px}
.site-menu ul{list-style:none;margin:0;padding:0 24px;display:flex;flex-direction:column}
.site-menu a{display:flex;align-items:center;min-height:44px;color:var(--text);text-decoration:none;font-weight:600;border-bottom:1px solid var(--edge-soft)}
.site-menu a:hover{color:var(--accent)}
.site-footer{background:var(--surface);border-top:1px solid var(--edge-soft);padding:48px 0 24px;margin-top:0}
.footer-groups{display:grid;gap:32px;grid-template-columns:repeat(auto-fit,minmax(11rem,1fr))}
.footer-group h2{font-size:1rem;margin:0 0 12px}
.footer-group ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}
.footer-group a{color:var(--ink-quiet);text-decoration:none;display:inline-flex;align-items:center;min-height:24px;padding:2px 0}
.footer-group a:hover{color:var(--accent);text-decoration:underline}
.footer-note{color:var(--ink-quiet);margin:32px 0 0}
.footer-smallprint{color:var(--ink-quiet);font-size:.875rem;margin:12px 0 0}
input,select,textarea,button{font-family:var(--font-body);font-size:1rem}
@media(max-width:900px){.site-nav{display:none}.menu-btn{display:inline-flex}.site-header-end{margin-inline-start:auto}.site-header-end .header-cta{display:none}.footer-groups{grid-template-columns:repeat(2,1fr)}}
@media(max-width:520px){.footer-groups{grid-template-columns:1fr}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
`;
