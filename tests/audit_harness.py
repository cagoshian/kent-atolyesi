"""Install the observer only in the browser used by a test."""
from pathlib import Path
from harness import APP


def install_audit(h, html=APP):
    source = Path(html).read_text(encoding='utf-8')
    observer = Path(__file__).with_name("traffic_audit.js").read_text(encoding="utf-8")
    taps = {
        "function tickRegion(d){": observer + "\nconst audits=new WeakMap();\n"
            "window.auditOf=d=>{if(!audits.has(d))audits.set(d,trafficAudit());return audits.get(d)};\n"
            "window.newAudit=trafficAudit;\nfunction tickRegion(d){",
        " preventContact(d);": " preventContact(d);window.auditOf(d).step(d);",
        "   occupySpace(d,c);": "   window.auditOf(d).finish(c);occupySpace(d,c);",
    }
    for old, new in taps.items():
        assert source.count(old) == 1, old
        source = source.replace(old, new)
    h.p.route("**/audit.html", lambda route: route.fulfill(body=source, content_type="text/html"))
    h.p.goto("http://localhost/audit.html")
