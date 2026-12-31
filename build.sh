#!/bin/sh
# Package the theme and plugin for upload in wp-admin.
set -eu
cd "$(dirname "$0")"
rm -rf dist && mkdir dist
(cd theme && zip -qr ../dist/farsightx.zip farsightx)
(cd plugin && zip -qr ../dist/farsightx-core.zip farsightx-core)
ls -l dist
