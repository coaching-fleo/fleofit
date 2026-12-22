#!/bin/bash
# Uso: monta.sh <cartella dei fotogrammi> — un file per scena, poi unione senza ricodifica e anteprima.
set -e; Q=flags=accurate_rnd+full_chroma_int+full_chroma_inp+bicubic; F="$1"; cd "$(dirname "$0")"; mkdir -p scene-video; : > scene-video/lista.txt; P=()
while read -r n da num; do
  echo "file '$n.mp4'" >> scene-video/lista.txt
  ffmpeg -nostdin -y -loglevel error -framerate 30 -start_number $da -i "$F/%05d.jpg" -frames:v $num -vf "scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709:$Q,format=yuv420p" -c:v libx264 -preset veryfast -crf 15 -threads 4 -g 30 -flags +cgop -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -video_track_timescale 30000 scene-video/$n.mp4 & P+=($!)
done <<L
1-accensione 0 150
2-presentazione 150 240
3-costruisci 390 300
4-timer 690 240
5-coach 930 210
6-chiusura 1140 180
L
for p in "${P[@]}"; do wait $p; done
ffmpeg -nostdin -y -loglevel error -f concat -safe 0 -i scene-video/lista.txt -c copy -movflags +faststart pushfit-promo-44s-4k.mp4
ffmpeg -nostdin -y -loglevel error -i pushfit-promo-44s-4k.mp4 -vf scale=1920:1080:flags=lanczos+accurate_rnd+full_chroma_int -c:v libx264 -preset veryfast -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -crf 18 -pix_fmt yuv420p -movflags +faststart pushfit-promo-44s-1080p.mp4
