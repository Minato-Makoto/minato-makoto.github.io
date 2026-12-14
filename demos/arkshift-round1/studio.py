"""Loopback preview for the standalone Arkshift layout study."""
import json
import os
import sys
import webbrowser
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
CATALOG = HERE.parents[1] / "_data" / "catalog.json"
LAYOUT = HERE / "layout.json"
write_lock = Lock()


class Studio(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(HERE), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def respond(self, data):
        raw = json.dumps(data, ensure_ascii=False, allow_nan=False).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/api/layout":
            return self.respond(json.loads(LAYOUT.read_text("utf-8")) if LAYOUT.exists() else None)
        if path == "/catalog.js":
            stills = sorted(p.stem for p in (HERE / "stills").glob("*.jpg"))
            raw = (b"window.PortfolioCatalog = " + CATALOG.read_bytes()
                   + b";\nwindow.previewCodes = " + json.dumps(stills).encode() + b";")
            self.send_response(200)
            self.send_header("Content-Type", "text/javascript; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)
            return
        super().do_GET()

    def do_POST(self):
        if self.path != "/api/layout":
            return self.send_error(404)
        if self.headers.get("Origin") != f"http://127.0.0.1:{self.server.server_port}":
            return self.send_error(403)
        if self.headers.get_content_type() != "application/json":
            return self.send_error(415)
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size < 128000:
                return self.send_error(413)
            layout = json.loads(self.rfile.read(size))
            if not isinstance(layout, dict) or layout.get("schema") != "arkshift.layout.v1":
                return self.send_error(400)
            nodes = json.loads(CATALOG.read_text("utf-8"))["nodes"]
            if set(layout["cards"]) != {node["id"] for node in nodes}:
                return self.send_error(400)
            if not all(isinstance(layout[k], dict) for k in ("cards", "hud", "scene", "viewport")):
                return self.send_error(400)
            layout["savedAt"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
            raw = json.dumps(layout, indent=2, ensure_ascii=False, allow_nan=False)
            with write_lock:
                tmp = LAYOUT.with_suffix(".tmp")
                tmp.write_text(raw + "\n", encoding="utf-8")
                os.replace(tmp, LAYOUT)
        except (ValueError, KeyError, TypeError):
            return self.send_error(400)
        except OSError:
            return self.send_error(500)
        self.respond({"savedAt": layout["savedAt"]})


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 8091), Studio) as server:
        print("Arkshift Studio  http://127.0.0.1:8091/    Ctrl+C to stop", flush=True)
        try:
            if "--open" in sys.argv:
                webbrowser.open("http://127.0.0.1:8091/")
            server.serve_forever()
        except KeyboardInterrupt:
            pass
