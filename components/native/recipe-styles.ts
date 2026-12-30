// The site's own visual recipe, written by the design stage and owned by the
// site's engineer from then on. PageRenderer links it in every page's <head>.
// The page's geometry is the platform's layout kit (app/frame.css); the site's
// look is this recipe and the styles its engineer writes. Rules that fetch,
// execute or cover the page are not allowed in it.
export const recipeStyles: string = ":root{--background:#16324a;--surface:#21425e;--text:#f4efe6;--accent:#f0d7a2;--secondary:#e0c48a;--on-accent:#1c1408;--accent-ink:#f4efe6;--heading-font:\"Libre Baskerville\",Georgia,serif;--font:Figtree,\"Segoe UI\",sans-serif;--radius:14px}html,body{background:var(--background);color:var(--text);font-family:var(--font)}h1,h2,h3{font-family:var(--heading-font);font-weight:700}.ss-primary{background:var(--accent);color:var(--on-accent);min-height:48px;border-radius:10px}.ss-primary:hover{background:#e0c48a}.ss-primary:focus-visible{outline:3px solid var(--secondary);outline-offset:2px}.ss-primary[aria-disabled=true]{opacity:.55}button:disabled{opacity:.5}";
