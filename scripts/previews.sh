#!/bin/sh
# Optional regeneration of the bundled WebP responsive sizes (ImageMagick 6).
set -eu
cd public/assets
convert table_bg.webp -thumbnail 160x90 -quality 56 table_tiny.webp
for x in card_back.webp joker_j01_* joker_j03_* joker_j04_* joker_j05_*; do
 convert "$x" -thumbnail 220x294 -quality 72 "intro_$x"
done
