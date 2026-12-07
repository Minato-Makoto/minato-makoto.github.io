"""Local Art-Direction Studio Server for Minato Makoto Portfolio Demos.

Serves D:\\github\\minato-makoto.github.io over HTTP and provides:
  - GET  /api/design-state  -> returns demos/design-state.json (or {} if none)
  - POST /api/design-state  -> writes formatted JSON to demos/design-state.json
"""
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import sys

ROOT_DIR = Path(__file__).resolve().parents[1]
STATE_FILE = Path(__file__).resolve().parent / "design-state.json"
HISTORY_DIR = Path(__file__).resolve().parent / "state-snapshots"


class StudioRequestHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT_DIR), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path == "/api/design-state":
            if STATE_FILE.exists():
                raw = STATE_FILE.read_bytes()
            else:
                raw = b"{}"
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)
            return
        super().do_GET()

    def do_POST(self):
        path = self.path.split("?", 1)[0]
        if path == "/api/design-state":
            try:
                length = int(self.headers.get("Content-Length", "0"))
                body = self.rfile.read(length).decode("utf-8")
                payload = json.loads(body)
                if not isinstance(payload, dict):
                    raise ValueError("JSON root must be an object")

                now_iso = datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")
                payload["_savedAt"] = now_iso

                formatted = json.dumps(payload, ensure_ascii=False, indent=2) + "\n"
                STATE_FILE.write_text(formatted, encoding="utf-8")

                HISTORY_DIR.mkdir(parents=True, exist_ok=True)
                stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
                (HISTORY_DIR / f"design-state-{stamp}.json").write_text(formatted, encoding="utf-8")

                resp = json.dumps({
                    "ok": True,
                    "savedAt": now_iso,
                    "path": str(STATE_FILE)
                }, ensure_ascii=False).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(resp)))
                self.end_headers()
                self.wfile.write(resp)
            except Exception as exc:
                err = json.dumps({"ok": False, "error": str(exc)}).encode("utf-8")
                self.send_response(400)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(err)))
                self.end_headers()
                self.wfile.write(err)
            return

        self.send_response(404)
        self.end_headers()


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8090
    server = ThreadingHTTPServer(("127.0.0.1", port), StudioRequestHandler)
    print(f"Studio server listening on http://127.0.0.1:{port} -> {STATE_FILE}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
