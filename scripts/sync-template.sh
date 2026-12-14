#!/usr/bin/env bash
# Merge updates from the template repository into this repository.
#
# Run this on main with no uncommitted changes, then push:
#
#   scripts/sync-template.sh
#   git push
#
# The first run adds a "template" remote. Every run fetches the template's main branch and
# merges whatever is new. If a merge conflicts, the script stops and git lists the files:
# resolve them, run "git commit", then push.
#
# TEMPLATE_URL and TEMPLATE_BRANCH override the defaults.
set -euo pipefail

TEMPLATE_URL="${TEMPLATE_URL:-git@github.com:AdamSalma/tauri-react-template.git}"
TEMPLATE_BRANCH="${TEMPLATE_BRANCH:-main}"
UPSTREAM="template/$TEMPLATE_BRANCH"

cd "$(git rev-parse --show-toplevel)"

if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "error: there are uncommitted changes. Commit or discard them, then run this again." >&2
  exit 1
fi

if ! git remote get-url template >/dev/null 2>&1; then
  git remote add template "$TEMPLATE_URL"
fi

git fetch --quiet template "$TEMPLATE_BRANCH"

if git merge-base --is-ancestor "$UPSTREAM" HEAD; then
  echo "Already up to date with $UPSTREAM."
  exit 0
fi

if git merge-base HEAD "$UPSTREAM" >/dev/null 2>&1; then
  merge=(git merge --no-edit "$UPSTREAM")
else
  # Only needed when this repository does not share history with the template.
  merge=(git merge --no-edit --allow-unrelated-histories "$UPSTREAM")
fi

if ! "${merge[@]}"; then
  echo "Merge conflicts. Resolve the files listed above, run 'git commit', then push." >&2
  exit 1
fi

echo "Merged $UPSTREAM. Review the result, then run 'git push'."
