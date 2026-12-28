#!/bin/sh
# job arm run
S=${S:?set S to a work folder holding kit-with and kit-without}
d=$S/runs/$1-$2-$3; mkdir -p "$d/work"; cd "$d/work" || exit 1
case $1 in
 bikes) p="Make a one-page website for my sister's bicycle repair shop, Speiche, in Leipzig. She fixes everyday bikes, lends you one while yours is in the shop, and is closed on Mondays. Put it in index.html, everything in that one file.";;
 party) p="Our choir is having a summer party. Make a small page where people can see who is bringing what, add themselves, change it and remove it. Keep it in the browser's storage. Put it in index.html, everything in that one file.";;
 veg) p="I need a sign-up page for my weekly vegetable box: name, email, address, small or large box, which day. The form doesn't have to send anywhere yet. Put it in index.html, everything in that one file.";;
esac
claude -p --model sonnet --setting-sources project --no-session-persistence --plugin-dir "$S/kit-$2" --tools "Read,Write,Edit,Glob,Grep,Skill" --permission-mode acceptEdits --add-dir "$S/kit-$2" --verbose --output-format stream-json "$p Nobody can answer questions, so decide yourself." </dev/null > ../log.jsonl 2> ../err.txt
