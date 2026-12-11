/**
 * Build the landing page from the design source `content/homepage.html`.
 *
 *   node scripts/build-homepage.mjs      (or: npm run homepage)
 *
 * Re-run this whenever a new homepage design is uploaded. It writes:
 *   app/homepage.css        the design's CSS, scoped under `.landing-page` so
 *                           its global selectors (body, h2, section, nav...)
 *                           don't leak into the app. `html`/`:root` stay global,
 *                           @keyframes stay verbatim.
 *   app/homepage.body.html  the design's <body> markup without its <script>
 *                           (the behaviour lives in app/home-script.tsx), with
 *                           the call-to-action links wired to /signup and /login.
 *
 * Every link rewrite must match exactly once; if a new design changes the
 * markup the build fails loudly instead of silently shipping dead buttons.
 */
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
// normalise Windows line endings so the exact-match rewrites below are stable
const src = fs.readFileSync(path.join(root, "content", "homepage.html"), "utf8").replace(/\r\n/g, "\n");

/* ---------------------------------------------------------------- CSS --- */

const css = src.match(/<style>([\s\S]*?)<\/style>/)[1];

function prefixSelector(sel) {
  return sel
    .split(",")
    .map((s) => {
      s = s.trim();
      if (!s) return s;
      if (s === ":root") return s;
      if (s === "html") return s; // scroll-behavior stays global
      if (s === "body") return ".landing-page";
      if (s.startsWith("html ") || s.startsWith("body "))
        return ".landing-page " + s.replace(/^(html|body)\s+/, "");
      return ".landing-page " + s;
    })
    .join(", ");
}

function processRules(cssText) {
  let out = "";
  let i = 0;
  while (i < cssText.length) {
    const brace = cssText.indexOf("{", i);
    if (brace === -1) {
      out += cssText.slice(i);
      break;
    }
    const prelude = cssText.slice(i, brace);
    let depth = 1;
    let j = brace + 1;
    while (j < cssText.length && depth > 0) {
      if (cssText[j] === "{") depth++;
      else if (cssText[j] === "}") depth--;
      j++;
    }
    const body = cssText.slice(brace + 1, j - 1);

    if (/^\s*@keyframes/.test(prelude)) {
      out += prelude + "{" + body + "}";
    } else if (/^\s*@media/.test(prelude)) {
      out += prelude + "{" + processRules(body) + "}";
    } else if (prelude.trim().startsWith("@")) {
      out += prelude + "{" + body + "}";
    } else {
      out += prefixSelector(prelude) + "{" + body + "}";
    }
    i = j;
  }
  return out;
}

/** Additions the app needs on top of the design (kept minimal and on-brand). */
const EXTRA_CSS = `
/* --- app additions (scripts/build-homepage.mjs) --- */
/* the marquee references a 'tick' animation the design never defines */
@keyframes tick{to{transform:translateX(-50%)}}
/* header: Sign in + Get started responsive navbar */
.landing-page .btn{white-space:nowrap}
.landing-page .hdr-cta{display:flex;align-items:center;gap:8px;flex-shrink:0}
.landing-page .btn-ghost{min-height:40px;padding:0 18px;font-size:.95rem;border-color:transparent;color:var(--muted);white-space:nowrap}
.landing-page .btn-ghost:hover{color:var(--text);background:rgba(255,255,255,.06)}
@media (max-width:540px){
  .landing-page .bar{gap:8px}
  .landing-page .brand{font-size:1.15rem;gap:8px}
  .landing-page .mark{width:36px;height:30px}
  .landing-page .hdr-cta{gap:6px}
  .landing-page .btn-ghost{min-height:36px;padding:0 10px;font-size:.88rem}
  .landing-page .hdr-cta .btn-main{min-height:38px;padding:0 6px 0 14px;font-size:.88rem;gap:8px}
  .landing-page .hdr-cta .btn-main::after{width:26px;height:26px;font-size:.85rem}
}
@media (max-width:380px){
  .landing-page .bar{gap:4px}
  .landing-page .brand{font-size:1.05rem;gap:6px}
  .landing-page .mark{width:32px;height:26px}
  .landing-page .hdr-cta{gap:4px}
  .landing-page .btn-ghost{padding:0 6px;font-size:.82rem}
  .landing-page .hdr-cta .btn-main{padding:0 4px 0 10px;font-size:.82rem;gap:6px}
  .landing-page .hdr-cta .btn-main::after{width:24px;height:24px;font-size:.8rem}
}
/* waitlist form in the finale */
.landing-page .wl{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;max-width:520px;margin:0 auto}
.landing-page .wl input[type=email]{flex:1 1 240px;min-height:46px;padding:0 20px;border-radius:999px;border:1px solid var(--line);background:rgba(255,255,255,.06);color:var(--text);font:inherit;font-size:.98rem}
.landing-page .wl input[type=email]::placeholder{color:var(--muted)}
.landing-page .wl input[type=email]:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.landing-page .wl button[disabled]{opacity:.6;cursor:progress;transform:none}
.landing-page .wl-sr,.landing-page .wl-hp{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0;padding:0}
.landing-page .wl-status{min-height:1.5em;margin:16px auto 0;max-width:30em}
.landing-page .wl-status[data-state=ok]{color:var(--soft)}
.landing-page .wl-note{margin:6px auto 0;font-size:.85rem;color:var(--muted)}
.landing-page .wl-note a{color:inherit}
/* the app's global .card adds an accent hairline; the landing cards have none */
.landing-page .card::before{display:none}
`;

const scoped = processRules(css) + EXTRA_CSS;
fs.writeFileSync(path.join(root, "app", "homepage.css"), scoped);

/* --------------------------------------------------------------- BODY --- */

let body = src.match(/<body>([\s\S]*?)<\/body>/)[1];
body = body.replace(/<script>[\s\S]*?<\/script>/g, "").trim() + "\n";

/** Replace `from` with `to`, requiring exactly `count` matches. */
function rewrite(label, from, to, count = 1) {
  const n = body.split(from).length - 1;
  if (n !== count) {
    throw new Error(
      `[build-homepage] "${label}": expected ${count} match(es), found ${n}. ` +
        `The homepage design changed; update the rewrite in scripts/build-homepage.mjs.`
    );
  }
  body = body.split(from).join(to);
}

// Header CTA -> Sign in + Get early access. Sign-up is closed while Edge
// runs a waitlist; the hero and finale keep the design's early-access copy.
rewrite(
  "header CTA",
  `<a class="btn btn-main" href="#start">Get early access</a>\n  </div>\n</header>`,
  `<div class="hdr-cta"><a class="btn btn-ghost" href="/login">Sign in</a><a class="btn btn-main" href="#start">Get early access</a></div>\n  </div>\n</header>`
);
// Finale CTA -> waitlist form (app/api/waitlist, behaviour in app/home-script.tsx)
rewrite(
  "finale CTA",
  `<a class="btn btn-main" href="mailto:hello@example.com?subject=Early%20access">Get early access</a>`,
  `<form class="wl" id="waitlist" action="/api/waitlist" method="post">` +
    `<label class="wl-sr" for="wl-email">Email address</label>` +
    `<input id="wl-email" name="email" type="email" autocomplete="email" required maxlength="254" placeholder="you@example.com">` +
    `<input class="wl-hp" name="company" tabindex="-1" autocomplete="off" aria-hidden="true">` +
    `<input type="hidden" name="source" value="">` +
    `<button class="btn btn-main" type="submit">Get early access</button>` +
    `</form>` +
    `<p class="wl-status" id="wl-status" role="status" aria-live="polite"></p>` +
    `<p class="wl-note">We'll only email you about Edge's early access. <a href="/privacy">Privacy</a></p>`
);
// Footer column
rewrite(
  "footer links",
  `<li><a href="#start">Join the list</a></li>`,
  `<li><a href="#start">Join the list</a></li><li><a href="/login">Sign in</a></li>`
);

fs.writeFileSync(path.join(root, "app", "homepage.body.html"), body);

console.log(
  `Wrote app/homepage.css (${scoped.length} bytes) and app/homepage.body.html (${body.length} bytes)`
);
