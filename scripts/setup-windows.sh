#!/usr/bin/env bash
# Sets up the tools for building the Windows app from Linux or WSL2 and for showing its window on
# Windows. Run it once per machine. Details: docs/WINDOWS-DEVELOPMENT.md
#
#   npm run setup:windows
#       installs the tools and skips the Microsoft download
#   npm run setup:windows -- --accept-microsoft-license
#       also downloads the x86_64 Microsoft CRT and Windows SDK that cargo-xwin needs
#
# That download is covered by Microsoft's license: https://go.microsoft.com/fwlink/?LinkId=2086102
# Passing --accept-microsoft-license means you accept that license.
#
# Verified on Ubuntu 20.04 under WSL2 with Rust 1.100.1, cargo-xwin 0.25.0 and LLVM 18.
set -euo pipefail

TARGET=x86_64-pc-windows-msvc
CARGO_XWIN_VERSION=0.25.0
LLVM_VERSION=18
LICENSE_URL='https://go.microsoft.com/fwlink/?LinkId=2086102'

accept_license=no
for arg in "$@"; do
  case "$arg" in
    --accept-microsoft-license) accept_license=yes ;;
    -h | --help)
      sed -n '2,11p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "setup-windows: unknown option: $arg" >&2
      exit 2
      ;;
  esac
done

step() { printf '\n== %s\n' "$1"; }
die() {
  printf 'setup-windows: %s\n' "$1" >&2
  exit 1
}

[ "$(uname -s)" = Linux ] || die "run this on Linux or in WSL2."
command -v apt-get > /dev/null 2>&1 || die "apt-get was not found. This script needs Debian or Ubuntu."
command -v rustup > /dev/null 2>&1 || die "rustup was not found. Install Rust from https://rustup.rs first."

SUDO=""
if [ "$(id -u)" -ne 0 ]; then
  command -v sudo > /dev/null 2>&1 || die "run as root, or install sudo."
  SUDO="sudo"
fi

step "LLVM $LLVM_VERSION: clang-cl, lld-link, llvm-rc and llvm-lib"
$SUDO apt-get update
$SUDO env DEBIAN_FRONTEND=noninteractive apt-get install -y \
  "clang-$LLVM_VERSION" "lld-$LLVM_VERSION" "llvm-$LLVM_VERSION"

LLVM_BIN="/usr/lib/llvm-$LLVM_VERSION/bin"
[ -x "$LLVM_BIN/clang" ] || die "$LLVM_BIN/clang is missing after the install."

# Ubuntu does not put these names on PATH, and the older LLVM that ships by default is too old for
# the Windows resource compiler, so link the LLVM 18 tools into /usr/local/bin, which comes first.
link_tool() {
  local dest="/usr/local/bin/$1"
  local src="$LLVM_BIN/$2"
  if [ -e "$dest" ] && [ ! -L "$dest" ]; then
    die "$dest exists and is not a symlink. Move it aside and rerun."
  fi
  $SUDO ln -sfn "$src" "$dest"
  echo "linked $dest -> $src"
}
link_tool clang-cl clang
link_tool lld-link lld-link
link_tool llvm-rc llvm-rc
link_tool llvm-lib llvm-lib

step "Rust target $TARGET"
rustup target add "$TARGET"

step "cargo-xwin $CARGO_XWIN_VERSION"
if command -v cargo-xwin > /dev/null 2>&1; then
  echo "already installed: $(cargo-xwin --version)"
else
  cargo install --locked --version "$CARGO_XWIN_VERSION" cargo-xwin
fi

step "Microsoft CRT and Windows SDK (x86_64 only)"
CACHE_DIR="${XWIN_CACHE_DIR:-${XDG_CACHE_HOME:-$HOME/.cache}/cargo-xwin/xwin}"
if [ -f "$CACHE_DIR/DONE" ]; then
  echo "already cached in $CACHE_DIR"
elif [ "$accept_license" = yes ]; then
  XWIN_ARCH=x86_64 cargo xwin cache xwin < /dev/null
else
  echo "not downloaded. The files are covered by Microsoft's license: $LICENSE_URL"
  echo "Run this script again with --accept-microsoft-license to accept it and download them."
fi

step "Check"
clang-cl --version | head -n 1
lld-link --version | head -n 1
if rustup target list --installed | grep -qx "$TARGET"; then
  echo "Rust target $TARGET: installed"
fi
if [ -f "$CACHE_DIR/DONE" ]; then
  echo "SDK cache: ready ($CACHE_DIR)"
  echo
  echo "Setup finished. Next: npm run dev:windows"
else
  echo "SDK cache: not downloaded"
  echo
  echo "Setup finished except the SDK. Next: npm run setup:windows -- --accept-microsoft-license"
fi
