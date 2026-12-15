#!/bin/sh
# Security test of `scripts/fleetio download` (chunk 11 review): only Fleetio's file CDN, only a
# file directly inside a Vantage run's temp dir in the system temp folder, no symlink. Every case
# here must be refused (exit 2) before any request is made. Run from the project root:
#   sh tests/fleetio-download.sh
set -u
cd "$(dirname "$0")/.."
fails=0
TMPROOT="$(getconf DARWIN_USER_TEMP_DIR 2>/dev/null || echo "${TMPDIR:-/tmp}")"
RUN="$(mktemp -d "${TMPROOT%/}/vantage-run-test-XXXXXX")"
OUTSIDE="$(mktemp -d "${TMPROOT%/}/fleeto-outside-XXXXXX")"
printf x > "$RUN/copy"
printf x > "$OUTSIDE/target"
mkdir -p "$OUTSIDE/vantage-run-fake" && printf x > "$OUTSIDE/vantage-run-fake/copy"
ln -s "$OUTSIDE/target" "$RUN/link"
GOOD_URL="https://d8g9nhlfs6lwh.cloudfront.net/abc?policy=x"

refused() { # name, args...
  name="$1"; shift
  out="$(env -i PATH=/usr/bin:/bin HOME="$HOME" ./scripts/fleetio download "$@" 2>&1)"; code=$?
  if [ "$code" -eq 2 ]; then echo "ok   $name"; else echo "FAIL $name (exit $code: $out)"; fails=$((fails + 1)); fi
}

refused "foreign host"                  "https://example.com/x" "$RUN/copy"
refused "look-alike host"               "https://d8g9nhlfs6lwh.cloudfront.net.evil.com/x" "$RUN/copy"
refused "other cloudfront host"         "https://abc.cloudfront.net/x" "$RUN/copy"
refused "plain http"                    "http://d8g9nhlfs6lwh.cloudfront.net/x" "$RUN/copy"
refused "credentials in the URL"        "https://u:p@d8g9nhlfs6lwh.cloudfront.net/x" "$RUN/copy"
refused "metadata address"              "https://169.254.169.254/latest/meta-data" "$RUN/copy"
refused "URL as an option"              "-o" "$RUN/copy"
refused "path outside the temp folder"  "$GOOD_URL" "$PWD/README.md"
refused "fragment elsewhere"            "$GOOD_URL" "$OUTSIDE/vantage-run-fake/copy"
refused "relative path"                 "$GOOD_URL" "vantage-run-x/copy"
refused "path as an option"             "$GOOD_URL" "-rf"
refused "dot-dot path"                  "$GOOD_URL" "$RUN/../$(basename "$OUTSIDE")/target"
refused "symlink out of the run dir"    "$GOOD_URL" "$RUN/link"
refused "missing file"                  "$GOOD_URL" "$RUN/nope"

# nothing outside was written
[ "$(cat "$OUTSIDE/target")" = "x" ] || { echo "FAIL the symlink target changed"; fails=$((fails + 1)); }
rm -rf "$RUN" "$OUTSIDE"
[ "$fails" -eq 0 ] && echo "all refused" || { echo "$fails case(s) not refused"; exit 1; }
