"""Give every file in the repository the time of the last commit that changed it. A clone does not keep file times, and the site reads its "updated" date from them.
Needs the whole history. Run it only in a fresh clone: python3 site/tools/git_times.py, and python3 site/tools/git_times.py kit for the plugin"""
import os
import subprocess
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../..", *sys.argv[1:2])


def git(*args):
    return subprocess.run(["git", *args], cwd=ROOT, check=True, capture_output=True, text=True).stdout


if git("rev-parse", "--is-shallow-repository").strip() == "true":
    raise SystemExit("git_times: the history is cut off, so the times would be wrong (fetch-depth: 0)")

times, when = {}, 0
for part in git("log", "-z", "--format=commit %ct", "--name-only").replace("\n", "\0").split("\0"):
    if part.startswith("commit ") and part[7:].isdigit():
        when = int(part[7:])
    elif part:
        times[part] = max(when, times.get(part, 0))

files = [f for f in git("ls-files", "-z").split("\0") if f]
missing = [f for f in files if f not in times]
if missing:
    raise SystemExit(f"git_times: no commit found for {missing[:5]}")
for file in files:
    os.utime(os.path.join(ROOT, file), (times[file], times[file]), follow_symlinks=False)
print(f"git_times: {len(files)} files")
