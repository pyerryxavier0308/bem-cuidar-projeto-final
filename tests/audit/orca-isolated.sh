#!/usr/bin/env bash
# Roda o Orca + Chrome numa sessão gráfica isolada (Xvfb :99 + D-Bus próprio), sem tocar no desktop do usuário.
# Uso: audit/orca-isolated.sh <pasta-de-saída>
set -u
OUT=${1:?pasta}; mkdir -p "$OUT/orca-prefs"
DIR=$(cd "$(dirname "$0")/.." && pwd)
exec dbus-run-session -- bash -c '
  set -u
  unset WAYLAND_DISPLAY XDG_SESSION_TYPE
  export DISPLAY=:99 GTK_A11Y=atspi NO_AT_BRIDGE=0 GSETTINGS_BACKEND=memory GDK_BACKEND=x11
  Xvfb :99 -screen 0 1280x1000x24 -nolisten tcp >/dev/null 2>&1 & XPID=$!
  sleep 1
  /usr/libexec/at-spi-bus-launcher --launch-immediately >/dev/null 2>&1 & ABPID=$!
  sleep 1
  orca -d speech -d braille -d main-window -d splash-window -u "'"$OUT"'/orca-prefs" --debug-file "'"$OUT"'/orca-debug.out" >/dev/null 2>&1 & OPID=$!
  sleep 5
  cd "'"$DIR"'" && node audit/orca-run.mjs "'"$OUT"'/orca-marks.json" > "'"$OUT"'/orca-steps.log" 2>&1; echo "roteiro: $?"
  sleep 2
  kill $OPID $ABPID $XPID 2>/dev/null; wait 2>/dev/null
'
