"""Decides whether a staged change may go live without the owner. Prints safe= and reason= lines for GitHub Actions.

Only everyday app files may change. Anything near API keys, page security, other websites or this automation waits for the owner.
"""
import re
import subprocess

ALLOWED = re.compile(r"js/(?!local\.js$|offline\.js$|boot\.js$)[\w-]+\.js|app\.css|README\.md|HANDOFF\.md")
RISKY = [
    (r"\bLocal\b|LocalAI|viaKey|x-api-key|sk-ant|['\"]ai['\"]", "it touches how API keys are handled"),
    (r"\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|RTCPeer|importScripts|\bimport\s*\(", "it adds a connection to another site"),
    (r"location\s*=(?!=)|location\s*\.\s*(assign|replace|href\s*=(?!=))|window\s*\.\s*open|https?://|url\s*\(\s*['\"]?//", "it adds a link or page change"),
    (r"\beval\b|new\s+Function|\bFunction\s*\(|\.constructor\b|document\.write|insertAdjacentHTML|createElement\s*\(\s*['\"](script|iframe|object|embed|link|form)|<\s*(script|iframe|object|embed|form\s+action)", "it adds code that can run other code"),
    (r"indexedDB|deleteDatabase|serviceWorker|localStorage|caches\b|Store\.be\b", "it changes how saved data is stored"),
]
MAX_LINES = 500


def git(*args):
    return subprocess.run(["git", *args], check=True, capture_output=True, text=True).stdout


def judge():
    entries = [e for e in git("diff", "--cached", "--raw", "--no-renames", "-z").split("\0") if e]
    changes = list(zip(entries[::2], entries[1::2]))
    if not changes:
        return "there is no change"
    for meta, path in changes:
        old, new, _, _, status = meta.lstrip(":").split()
        if status[0] != "M":
            return "it adds or removes a file"
        if not ALLOWED.fullmatch(path):
            return "it changes a protected file"
        if old != new:
            return "it changes a file's type"
    lines = 0
    for added, removed, _ in (l.split("\t") for l in git("diff", "--cached", "--numstat", "--no-renames").splitlines()):
        if added == "-":
            return "it changes a file that is not text"
        lines += int(added) + int(removed)
    if lines > MAX_LINES:
        return "it is a large change"
    # Lines in this app are long, so compare what is new in each file rather than whole lines: count each risky match before and after.
    for _, path in changes:
        if not path.endswith((".js", ".css")):
            continue
        before, after = git("show", f"HEAD:{path}"), git("show", f":{path}")
        for pattern, reason in RISKY:
            if sorted(context(pattern, before)) != sorted(context(pattern, after)):
                return reason
    return ""


def context(pattern, text):
    """Each risky match with the code right around it, so editing one counts as a change even if the number stays the same."""
    return [re.sub(r"\s+", " ", text[max(0, m.start() - 60):m.end() + 160]) for m in re.finditer(pattern, text)]


reason = judge()
print(f"safe={'false' if reason else 'true'}")
print(f"reason={reason}")
