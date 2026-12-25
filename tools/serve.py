"""Local server that never lets the browser keep old files.

http://localhost:8130/?debug&record also measures the hand tracking (tools/record.js) and saves the numbers, never a picture, in .claude/hands.json.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HOME = ("http://localhost:8130", "http://127.0.0.1:8130")


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        path, _, query = self.path.partition("?")
        if path != "/" or "record" not in query.split("&"):
            return super().do_GET()
        page = (ROOT / "index.html").read_text(encoding="utf-8").replace("</body>", '<script type="module" src="tools/record.js"></script></body>').encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(page)))
        self.end_headers()
        self.wfile.write(page)

    def do_POST(self):
        size = int(self.headers.get("Content-Length") or 0)
        if self.path != "/hands-log" or self.headers.get("Origin") not in HOME or not 0 < size < 20_000_000:
            return self.send_error(403)
        out = ROOT / ".claude" / "hands.json"
        out.parent.mkdir(exist_ok=True)
        out.write_bytes(self.rfile.read(size))
        self.send_response(204)
        self.end_headers()


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 8130), partial(Handler, directory=ROOT)).serve_forever()
