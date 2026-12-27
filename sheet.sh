#!/bin/bash
# lembar kontak: bash sheet.sh <folder> <keluaran.jpg> [kolom] [lebar]
montage "$1"/f*.jpg -tile "${3:-6}"x -geometry "${4:-300}"x+4+4 -background black "$2"
