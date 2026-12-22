#!/usr/bin/env bash
# Checks that a running storefront shows the products of the test server.
# Usage: check-storefront.sh <storefront url>
set -euo pipefail

url=$1
curl --silent --output /dev/null --retry 30 --retry-delay 1 --retry-all-errors "$url"

check() {
  local page
  page=$(curl --silent --show-error --fail --location "$url$1")
  if [[ $page == *"$2"* ]]; then
    echo "OK: $1 shows \"$2\""
  else
    echo "Error: $1 does not show \"$2\"" >&2
    return 1
  fi
}

check /en/product/headphones 'Wireless headphones'
check /en/product/headphones '118.80'
check /en/collection/home 'Desk Lamp'
check '/en/search?q=headphones' '118.80'
