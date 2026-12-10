"""lint_reel.py <reel_dir> — rules every reel must pass before it renders (plan.sh validate runs it).

Full creative freedom inside these lines. They exist for determinism (Remotion renders frames out of order, in
parallel), for the accuracy contract (FORMAT.md: numbers come from data.json, beats from the voice, TeX via String.raw),
and for the brand's content rules.
"""
import json, os, re, sys

d = sys.argv[1].rstrip("/"); problems = []
files = {f: open(os.path.join(d, f)).read() for f in os.listdir(d) if f.endswith((".tsx", ".ts"))}
for need in ("script.json", "compute.py", "Reel.tsx"):
    if not os.path.exists(os.path.join(d, need)): problems.append(f"{need} is missing")
ALLOWED = re.compile(r"^(react|remotion|\.\./\.\./kit|\./[A-Za-z0-9_\-]+|\./(data|vo|script)\.json)$")
BANNED = [
    (r"\bfetch\s*\(|XMLHttpRequest|WebSocket|navigator\.|localStorage|sessionStorage", "no network or browser storage"),
    (r"\beval\s*\(|new\s+Function\s*\(|\bimport\s*\(", "no eval / dynamic code"),
    (r"Math\.random|Date\.now|new\s+Date\s*\(|performance\.now", "not deterministic: use rand(seed) and frame time"),
    (r"setTimeout|setInterval|requestAnimationFrame|useEffect|useLayoutEffect", "no timers/effects: every frame is a pure function of time"),
    (r"https?://", "no external URLs"),
    (r"\brequire\s*\(|process\.|child_process", "no Node APIs"),
    (r"dangerouslySetInnerHTML", "no raw HTML (maths goes through <Tex>)"),
    (r"katex", "use the kit's <Tex>, not katex directly"),
]
for name, src in files.items():
    for m in re.finditer(r"""(?:import|export)\s[^;]*?from\s+['"]([^'"]+)['"]|import\s+['"]([^'"]+)['"]""", src):
        mod = m.group(1) or m.group(2)
        if not ALLOWED.match(mod): problems.append(f'{name}: import "{mod}" not allowed (react, remotion, ../../kit, ./data.json, ./vo.json, ./script.json, local ./files)')
    for pat, why in BANNED:
        for m in re.finditer(pat, src): problems.append(f'{name}: "{m.group(0)}" — {why}')
    # TeX must be String.raw`…` (a plain string silently loses backslashes: "\;" renders as ";")
    for m in re.finditer(r"""tex=(\{\s*)?(['"])((?:(?!\2).)*\\(?:(?!\2).)*)\2""", src):
        problems.append(f'{name}: tex={m.group(2)}{m.group(3)[:30]}… — write TeX as tex={{String.raw`…`}}')
reel = files.get("Reel.tsx", "")
if not re.search(r"export\s+const\s+Reel\b", reel): problems.append("Reel.tsx: must `export const Reel`")
if not re.search(r"export\s+const\s+DURATION\b", reel): problems.append("Reel.tsx: must `export const DURATION` (seconds)")
if not re.search(r"export\s+const\s+END_AT\b", reel) or not re.search(r"endAt=\{END_AT\}", reel):
    problems.append("Reel.tsx: must `export const END_AT` and pass it as <TeachShell endAt={END_AT}> (the still tools need it)")
if not re.search(r"export\s+const\s+REVEAL_AT\b", reel): problems.append("Reel.tsx: must `export const REVEAL_AT` (seconds, or null if the title never swaps)")
if re.search(r"reveal=\{\{", reel) and not re.search(r"reveal=\{\{\s*at:\s*REVEAL_AT\b", reel):
    problems.append("Reel.tsx: the title reveal must use REVEAL_AT (reveal={{ at: REVEAL_AT, text: … }}) so transitions are known")
if "<TeachShell" not in reel: problems.append("Reel.tsx: wrap the scene in <TeachShell> (title, captions, mark, end card, voice)")
if "./data.json" not in reel: problems.append("Reel.tsx: import the computed values from ./data.json (FORMAT.md accuracy contract)")
if "./vo.json" not in reel or "beats(" not in reel: problems.append("Reel.tsx: key beats to the voice: import ./vo.json and use beats(vo)")
# hand-typed coordinates for labels: <Label ... at={[1, 2]}> literal pairs are numbers that bypassed compute.py
for name, src in files.items():
    for m in re.finditer(r"<Label[^>]*\bat=\{\[\s*-?[\d.]+\s*,\s*-?[\d.]+\s*\]\}[^>]*>\s*[^<{]*[A-Za-z0-9]", src):
        problems.append(f"{name}: a <Label> with a typed position and typed text — print labels from data.json values")
script = json.load(open(os.path.join(d, "script.json"))) if os.path.exists(os.path.join(d, "script.json")) else {"lines": []}
# title / reveal: script.json is the source of truth (captions, thumbnails, history, platform text all read it), so the
# literal text on <TeachShell title="…" reveal={{ … text: '…' }}> must be the same string
for what, pat in (("title", r"""<TeachShell\b[^>]*?\btitle=\{?\s*(['"`])((?:(?!\1).)*)\1"""),
                  ("reveal", r"""reveal=\{\{[^}]*?\btext:\s*(['"`])((?:(?!\1).)*)\1""")):
    m = re.search(pat, reel, re.S)
    if m and script.get(what) is not None and m.group(2) != script[what]:
        problems.append(f'Reel.tsx: the {what} "{m.group(2)}" differs from script.json\'s "{script[what]}" — make them the same text')
# content rules (same as the outreach bot)
copy = " ".join(l["text"] for l in script.get("lines", [])) + " " + script.get("title", "") + " " + script.get("reveal", "")
for pat, why in [(r"\b(only|just)\s+\d+\s+(spots?|left|hours?)\b|\blimited time\b|\bact now\b|\bhurry\b", "manufactured urgency"),
                 (r"\b\d[\d,]*\+?\s+(users|students|learners)\b|\bthousands of (students|users)\b", "user/scale counts are never mentioned"),
                 (r"memora\s*(\.|dot)\s*com|\bwww\.", "never read the address out: it's on the end card"),
                 (r"\bsubscribe\b|\bfollow (us|for)\b|\blink in (the )?bio\b|\bin this video\b|\bsmash\b", "no CTA or filler in the voice (FORMAT.md)")]:
    for m in re.finditer(pat, copy, re.I): problems.append(f'script: "{m.group(0)}" — {why}')
def stage_tags(src):
    """each <Stage3D ...> opening tag, whole: braces are tracked, so an arrow function's '>' inside {} doesn't end it"""
    out = []
    for m in re.finditer(r"<Stage3D\b", src):
        depth, i = 0, m.end()
        while i < len(src) and not (src[i] == ">" and depth == 0):
            depth += src[i] == "{"; depth -= src[i] == "}"; i += 1
        out.append(src[m.start():i + 1])
    return out

# 3D (FORMAT.md "3D"): every reel draws its subject with the kit's 3D layer; a flat topic has exactly one 3D moment.
# The hook and the look (FORMAT.md, 2026-12-10): a cold open, and the title block read from script.json.
# RESTORE=1 (re-rendering a post archived before these rules) skips only these rules; any other value keeps them.
if os.environ.get("RESTORE") != "1":
    if not re.search(r"export\s+const\s+COLD_OPEN\s*=\s*coldOpen\(", reel):
        problems.append('Reel.tsx: open cold (FORMAT.md "The hook"): export const COLD_OPEN = coldOpen(vo, <payoff time from beats>)')
    elif not re.search(r"<TeachShell\b[^>]*\bcoldOpen=\{COLD_OPEN\}", reel, re.S):
        problems.append("Reel.tsx: pass coldOpen={COLD_OPEN} to <TeachShell>")
    if not re.search(r"import\s+\w+\s+from\s+['\"]\./script\.json['\"]", reel) or not re.search(r"<TeachShell\b[^>]*\bscript=\{\w+\}", reel, re.S):
        problems.append("Reel.tsx: import S from './script.json' and pass script={S} to <TeachShell>: the title block "
                        "(kicker, title, subtitle, series) comes from the script")
    # the cold open hands the shell's children a frozen frame; a hook called in the component that renders <TeachShell>
    # reads the real frame, so the open would show the hook-time picture (empty), not the payoff
    for m in re.finditer(r"<TeachShell\b", reel):
        start = max(reel.rfind("\nexport const ", 0, m.start()), reel.rfind("\nconst ", 0, m.start()))
        end = min([i for i in (reel.find("\nexport const ", m.start()), reel.find("\nconst ", m.start())) if i >= 0] or [len(reel)])
        body = re.sub(r"/\*.*?\*/|(?<!:)//[^\n]*", "", reel[start:end], flags=re.S)
        hooks = sorted(set(re.findall(r"\b(useCurrentFrame|useMoment|useT)\s*\(", body)))
        if hooks:
            problems.append(f"Reel.tsx: the component that renders <TeachShell> calls {', '.join(hooks)}: move the drawing into a "
                            "Scene component (const Scene: React.FC = () => {...}) and render <TeachShell ...><Scene /></TeachShell>, "
                            "or the cold open can't freeze it")
    slug = script.get("topic") or os.path.basename(os.path.abspath(d))   # a repeat post (<topic>-<n>) names its topic in script.json
    topics_path = os.environ.get("TOPICS_JSON") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "topics.json")
    try: visual = next((t.get("visual") for t in json.load(open(topics_path))["topics"] if t.get("slug") == slug), None)
    except (OSError, ValueError, KeyError): visual = None
    alls = "\n".join(files.values())
    if "<Stage3D" not in reel:
        problems.append("Reel.tsx: draw the subject with the kit's 3D layer (<Stage3D> + Solid/Arrow3D/Tube/Ball/Surface; FORMAT.md \"3D\")")
    code = re.sub(r"/\*.*?\*/|(?<!:)//[^\n]*", "", alls, flags=re.S)   # comments may mention it; code may not
    for m in re.finditer(r"\buseFrame\b", code): problems.append('"useFrame" — the 3D camera and motion are pure functions of the frame (kit Stage3D), never useFrame')
    if visual != "3d":
        n = len(re.findall(r"\bmoment=\{MOMENT\}", reel))
        if not re.search(r"export\s+const\s+MOMENT\b", reel):
            problems.append(f'Reel.tsx: a flat topic ("{slug}" is {visual or "not in topics.json"}) has one 3D moment: export const MOMENT = {{ at, dur }} (from beats) and pass moment={{MOMENT}} to <Stage3D>')
        elif n != 1:
            problems.append(f"Reel.tsx: pass moment={{MOMENT}} to exactly one <Stage3D> (found {n}): one 3D moment per reel")
        elif not any("moment={MOMENT}" in tag and "end={END_AT}" in tag for tag in stage_tags(reel)):
            problems.append("Reel.tsx: the <Stage3D> with moment={MOMENT} also takes end={END_AT}, so the swing is over before the end card")

if problems:
    print("LINT FAILED"); [print("  - " + p) for p in problems]; sys.exit(1)
print(f"lint ok ({len(files)} file(s))")
