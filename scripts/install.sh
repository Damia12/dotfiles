#!/usr/bin/env bash
# Bootstrap de dotfiles en una maquina que ya tiene las dependencias
# instaladas (ver bootstrap-fedora.sh si es una maquina realmente nueva).
#
# Instala tuckr si falta y despliega todos los grupos con `set`,
# para que corran los hooks de Hooks/*/post.sh de una.

set -euo pipefail

if ! command -v tuckr >/dev/null 2>&1; then
  if ! command -v cargo >/dev/null 2>&1; then
    echo "Falta 'cargo' (Rust) — instalalo primero (ver bootstrap-fedora.sh)." >&2
    exit 1
  fi
  echo "Instalando tuckr..."
  cargo install tuckr
fi

export PATH="$HOME/.cargo/bin:$PATH"

echo "Desplegando dotfiles con tuckr..."
tuckr set \*

# Enlace compartido de reglas globales: Antigravity lee el mismo CLAUDE.md
# que Claude Code, sin guardar symlinks dentro de Git.
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CLAUDE_MD="$REPO_DIR/Configs/claude/.claude/CLAUDE.md"
if [[ -f "$CLAUDE_MD" ]]; then
  mkdir -p "$HOME/.gemini/config"
  ln -sfn "$CLAUDE_MD" "$HOME/.gemini/config/AGENTS.md"
  echo "Enlazado ~/.gemini/config/AGENTS.md -> $CLAUDE_MD"
fi

echo "Listo. Corre 'tuckr status' para confirmar."
