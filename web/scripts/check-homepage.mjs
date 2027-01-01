/**
 * Check that the committed landing page matches its design source (#120).
 *
 *   npm run homepage:check        (from web/, or add -w @edge/web from the root)
 *
 * Rebuilds app/homepage.css and app/homepage.body.html from
 * content/homepage.html with scripts/build-homepage.mjs, then asks git
 * whether either output now differs from what is committed. If one does,
 * someone edited an output by hand or changed the design without
 * rebuilding, so this exits with 1. Like `npm run homepage`, it rewrites
 * both files, so an uncommitted edit to them is replaced.
 *
 * Line endings: the build reads the source with Windows line endings
 * normalised and writes LF, and git compares the normalised content. A
 * Windows checkout (core.autocrlf) therefore passes when nothing really
 * changed.
 *
 * Runs in CI (.github/workflows/ci.yml, frontend job).
 */
import { execFileSync } from "node:child_process";

const OUTPUTS = ["app/homepage.css", "app/homepage.body.html"];

execFileSync(process.execPath, ["scripts/build-homepage.mjs"], { stdio: "inherit" });

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
// `git diff` compares content after line-ending normalisation. (`git status`
// flags an LF rewrite of a CRLF Windows checkout even when nothing changed.)
// ls-files catches an output whose deletion was committed and that the build
// has just recreated, which `git diff` can't see.
const changed = [
  git("diff", "--name-only", "--", ...OUTPUTS),
  git("ls-files", "--others", "--exclude-standard", "--", ...OUTPUTS),
]
  .filter(Boolean)
  .join("\n");

if (changed) {
  console.error(`\nThe built homepage doesn't match content/homepage.html:\n${changed}\n`);
  execFileSync("git", ["--no-pager", "diff", "--stat", "--", ...OUTPUTS], { stdio: "inherit" });
  console.error(
    "\nRun `npm run homepage` in web/ and commit app/homepage.css and app/homepage.body.html." +
      "\nDon't edit those two files by hand: change content/homepage.html and rebuild.\n"
  );
  process.exit(1);
}

console.log("Homepage matches its design source.");
