"""Run a browser-side diagnostic or scenario using a JSON value as its argument."""
import argparse
import json
from pathlib import Path
from harness import browser_session

DIR = Path(__file__).resolve().parent / "diagnostics"
def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scenario", choices=sorted(p.stem for p in DIR.glob("*.js")))
    parser.add_argument("args", nargs="?", default="{}", help="JSON argument")
    parser.add_argument("--project", type=Path, help="optional existing project JSON")
    parser.add_argument("--prepare", choices=["sim", "city"], help="enter simulation or city mode before diagnostic")
    ns = parser.parse_args()
    with browser_session("diagnose_" + ns.scenario) as h:
        if ns.project:
            h.E("d=>loadDoc(parseDoc(d))", json.loads(ns.project.read_text(encoding="utf-8")))
        if ns.prepare:
            h.E("sim.enter()")
        if ns.prepare == "city":
            h.sa("city")
        result = h.E((DIR / (ns.scenario + ".js")).read_text(encoding="utf-8"), json.loads(ns.args))
        print(json.dumps(result, ensure_ascii=False, indent=2))
        if h.errors:
            raise RuntimeError(h.errors)

if __name__ == "__main__":
    main()
