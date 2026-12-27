#!/bin/bash
# bash segmen.sh <nomor 0..n-1> <jumlah>   -> segmen/seg_XX.mp4   (melanjutkan bila terputus)
set -e; cd "$(dirname "$0")"; I=$1; J=$2; T=${TOTAL:-1619}
A=$((T*I/J)); B=$((T*(I+1)/J-1)); X=$(printf %02d "$I"); mkdir -p segmen "frames/$X"
RESUME=1 node render.mjs "frames/$X" "$A-$B"
[ "$(ls "frames/$X"/f*.jpg | wc -l)" = "$((B-A+1))" ] || { echo "jumlah frame kurang di segmen $X"; exit 1; }
ffmpeg -v error -y -framerate 30 -start_number "$A" -i "frames/$X/f%04d.jpg" -vf "scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p" -c:v libx264 -preset slow -crf 15 -g 30 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv "segmen/seg_$X.mp4"
echo "segmen $X: frame $A-$B"
