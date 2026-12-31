"""Builds "Code Review Desk.html" from src/ : the shell, the built-in checklist, then every
src/css/*.css and src/js/*.js in name order.

    python build.py           write Code Review Desk.html
    python build.py --check   exit 1 if Code Review Desk.html doesn't match src/ (someone edited the built file)

Edit the files in src/, never Code Review Desk.html: it is regenerated. The result is still one
self-contained HTML file, so nothing changes for the people using it.
"""
import glob, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "Code Review Desk.html")

def read(p):
    with open(p, "rb") as f:
        return f.read().decode("utf-8")

def build():
    shell = read(os.path.join(HERE, "src", "shell.html"))
    css = "".join(read(p) for p in sorted(glob.glob(os.path.join(HERE, "src", "css", "*.css"))))
    js = "".join(read(p) for p in sorted(glob.glob(os.path.join(HERE, "src", "js", "*.js"))))
    checklist = read(os.path.join(HERE, "src", "checklist.json"))
    json.loads(checklist)                       # a typo here would leave every new checklist empty
    if "</script" in checklist.lower() or "</script" in js.lower().replace("<\\/script", ""):
        sys.exit("a </script> inside the checklist or the code would end the page early: write it as <\\/script>")
    parts = {"/*@@CSS@@*/\n": css, "@@CHECKLIST@@\n": checklist, "/*@@JS@@*/\n": js}
    for mark in parts:
        if shell.count(mark) != 1:
            sys.exit(f"src/shell.html must contain {mark.strip()} exactly once")
    for mark, text in parts.items():
        shell = shell.replace(mark, text)
    return shell

if __name__ == "__main__":
    html = build()
    if "--check" in sys.argv:
        same = os.path.exists(OUT) and read(OUT) == html
        print("Code Review Desk.html matches src/" if same else "Code Review Desk.html differs from src/ : run build.py (and don't edit the built file)")
        sys.exit(0 if same else 1)
    with open(OUT, "wb") as f:
        f.write(html.encode("utf-8"))
    print(f"built Code Review Desk.html: {len(html.splitlines())} lines, {len(html.encode('utf-8')) // 1024} KB")
