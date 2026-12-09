#!/usr/bin/env python3
"""Serve the site locally with clean URLs, the way Vercel does (vercel.json "cleanUrls": true).

    python3 tools/serve.py          # http://localhost:8000
    python3 tools/serve.py 4321

Pages link to /alerts, /news and so on, not alerts.html, because that is the address Google indexes.
A plain `python3 -m http.server` can't open those links; this one maps /alerts to alerts.html.
/api/* is not served (use `vercel dev` for that). Standard library only.
"""
import http.server
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class CleanUrls(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def translate_path(self, path):
        clean = path.split('?', 1)[0].split('#', 1)[0]
        if clean not in ('', '/') and not os.path.splitext(clean)[1]:
            candidate = super().translate_path(clean.rstrip('/') + '.html')
            if os.path.isfile(candidate):
                return candidate
        return super().translate_path(path)


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    print(f'Serving {ROOT} at http://localhost:{port}/ (clean URLs, no /api)')
    http.server.ThreadingHTTPServer(('', port), CleanUrls).serve_forever()
