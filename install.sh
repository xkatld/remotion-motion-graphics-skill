#!/usr/bin/env bash
set -euo pipefail

# ─────────────────────────────────────────────────────────────
#  Hakimi 4 Video Workflow — setup script
#
#  Default target: .agents/skills/ (shared by Gemini Antigravity & Pi Agent)
#
#  Options:
#    --target <agents|pi|gemini|claude>   Install target (default: agents)
#    --global, -g                         Install into global user directory
#    [project-name]                       Folder name when scaffolding Remotion
# ─────────────────────────────────────────────────────────────

REPO_URL="https://github.com/xkatld/hakimi-4-video-workflow.git"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET="agents"
GLOBAL=0
DIR="hakimi-4-video-workflow"

while [ $# -gt 0 ]; do
  case "$1" in
    --target)
      TARGET="${2:-}"
      shift 2
      ;;
    --global|-g)
      GLOBAL=1
      shift
      ;;
    *)
      DIR="$1"
      shift
      ;;
  esac
done

bold() { printf '\033[1m%s\033[0m\n' "$1"; }

bold "▸ Hakimi 4 Video Workflow — setup"

if ! command -v node >/dev/null 2>&1; then
  echo "✗ Node.js is required. Install it from https://nodejs.org and re-run."
  exit 1
fi

if [ "$GLOBAL" -eq 0 ]; then
  if [ -f package.json ] && grep -q '"remotion"' package.json; then
    bold "▸ Existing Remotion project detected"
  else
    if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
      echo "✗ You are inside a git repository, so a new project can't be scaffolded here."
      echo "  Either cd to an existing Remotion project, pass --global, or run outside any repo."
      exit 1
    fi
    bold "▸ Scaffolding a new Remotion project in ./${DIR}"
    npx create-video@latest --yes --blank --no-tailwind "$DIR" </dev/null
    cd "$DIR"
  fi
fi

case "$TARGET" in
  agents)
    DEST=$([ "$GLOBAL" -eq 1 ] && echo "${HOME}/.agents/skills" || echo ".agents/skills")
    ;;
  pi)
    DEST=$([ "$GLOBAL" -eq 1 ] && echo "${HOME}/.pi/agent/skills" || echo ".pi/skills")
    ;;
  gemini)
    DEST=$([ "$GLOBAL" -eq 1 ] && echo "${HOME}/.gemini/config/skills" || echo ".agents/skills")
    ;;
  claude)
    DEST=$([ "$GLOBAL" -eq 1 ] && echo "${HOME}/.claude/skills" || echo ".claude/skills")
    ;;
  *)
    echo "✗ Unknown target: ${TARGET} (expected: agents, pi, gemini, claude)"
    exit 1
    ;;
esac

mkdir -p "$DEST"

if [ -d "${SCRIPT_DIR}/skills" ]; then
  bold "▸ Copying skills from local repository (${SCRIPT_DIR}/skills)"
  cp -R "${SCRIPT_DIR}/skills/." "$DEST/"
else
  TMP_DIR="$(mktemp -d)"
  trap 'rm -rf "$TMP_DIR"' EXIT
  bold "▸ Cloning skills from ${REPO_URL}"
  git clone --depth 1 "$REPO_URL" "$TMP_DIR/repo"
  cp -R "$TMP_DIR/repo/skills/." "$DEST/"
fi

echo ""
bold "✓ All set."
echo "  Target:  ${TARGET} ($( [ "$GLOBAL" -eq 1 ] && echo "global" || echo "project" ))"
echo "  Path:    ${DEST}"
echo "  Preview: npx remotion studio"
