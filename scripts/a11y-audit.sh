#!/usr/bin/env bash
# Serve axe-core from the dev server so it can be run against any page.
#
# There is no headless browser in this project, so the audit is driven from
# the browser console rather than from CI. Run this, open the page you want
# to check, paste the snippet, then run `npm run audit:a11y -- --clean`.
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ "${1:-}" == "--clean" ]]; then
  rm -f public/axe.min.js
  echo "Removed public/axe.min.js."
  exit 0
fi

cp node_modules/axe-core/axe.min.js public/axe.min.js
cat <<'EOF'

axe-core is now served at /axe.min.js.

Open a page and paste this into the browser console:

  const s = document.createElement('script');
  s.src = '/axe.min.js';
  s.onload = async () => console.table(
    (await axe.run(document, { resultTypes: ['violations'] })).violations
      .map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, help: v.help }))
  );
  document.head.appendChild(s);

When you are done:  npm run audit:a11y -- --clean

EOF
