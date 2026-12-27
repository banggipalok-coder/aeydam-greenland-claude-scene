#!/bin/bash
# gabungkan segmen/*.mp4 + work/mix.wav -> out/greenlandshark.mp4 tanpa encode ulang gambar, lalu periksa
set -e; cd "$(dirname "$0")"; mkdir -p out; [ -f work/mix.wav ] || bash suara.sh
rm -f segmen/daftar.txt; for f in segmen/seg_*.mp4; do echo "file '$(basename "$f")'" >> segmen/daftar.txt; done
ffmpeg -v error -y -f concat -safe 0 -i segmen/daftar.txt -i work/mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart out/greenlandshark.mp4
N=$(ffprobe -v error -count_packets -select_streams v -show_entries stream=nb_read_packets -of csv=p=0 out/greenlandshark.mp4 | tr -d ,)
ffprobe -v error -show_entries format=duration:stream=codec_name,width,height,r_frame_rate -of compact out/greenlandshark.mp4
[ "$N" = "${TOTAL:-1619}" ] || { echo "GAGAL: $N frame, seharusnya ${TOTAL:-1619}"; exit 1; }
echo "OK: $N frame"; ffmpeg -hide_banner -i out/greenlandshark.mp4 -vf "freezedetect=n=0.0005:d=0.4,blackdetect=d=0.05" -an -f null - 2>&1 | grep -E "freeze_start|black_start" || echo "tidak ada frame beku/hitam"
ffmpeg -v error -y -i out/greenlandshark.mp4 -vf "fps=1,scale=180:-1,tile=10x8" -frames:v 1 out/lembar-cek.jpg
