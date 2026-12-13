"""Fresh-clone smoke test. All data and credentials are disposable."""
from contextlib import closing
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from urllib.request import build_opener, ProxyHandler
from zipfile import ZipFile
import json
import os
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

with TemporaryDirectory() as folder:
    os.environ["DQ_DATA"] = folder
    import server
    from backend.platform import experience
    from backend.reporting import workbook

    assert not server.ORIGINAL
    server.setup()
    server.setup()
    with closing(server.connect()) as db:
        assert db.execute("SELECT count(*) FROM forms").fetchone()[0] == 0
        assert db.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
        assert db.execute("SELECT count(*) FROM users").fetchone()[0] == 1
    with server.ThreadingHTTPServer(("127.0.0.1", 0), server.Handler) as httpd:
        loop = Thread(target=httpd.serve_forever, daemon=True)
        loop.start()
        opener = build_opener(ProxyHandler({}))
        def get(path):
            with opener.open(f"http://127.0.0.1:{httpd.server_port}/{path}", timeout=5) as reply:
                return reply.read()
        try:
            assert experience.VERSION.encode() in get("")
            assert json.loads(get("api/session"))["forms"] == {}
            from urllib.request import Request
            import gzip
            for path, cache in [("", "no-store"), ("api/session", "no-store"), ("app.js", "no-cache"),
                                ("app.js?v=old", "no-cache"), ("app.js?v="+experience.VERSION, "immutable")]:
                for enc in ("gzip", "gzip;q=0"):
                    req = Request(f"http://127.0.0.1:{httpd.server_port}/{path}",headers={"Accept-Encoding":enc})
                    with opener.open(req,timeout=5) as res:
                        assert cache in res.headers['Cache-Control']
                        zipped = res.headers.get('Content-Encoding')=='gzip'
                        assert zipped == (path.startswith("app.js") and enc=="gzip")
                        if zipped:
                            assert gzip.decompress(res.read())==server.ASSETS["app.js"].read_bytes()
            logo = server.ASSETS["logo.png"].read_bytes()
            assert logo.startswith(b"\x89PNG\r\n\x1a\n")
            for name in ("logo.png", "logo.svg", "api/logo"):
                with opener.open(f"http://127.0.0.1:{httpd.server_port}/{name}", timeout=5) as res:
                    assert res.headers.get_content_type() == "image/png" and res.read() == logo
            for name, source in server.ASSETS.items():
                assert get(name) == source.read_bytes(), name
        finally:
            httpd.shutdown()
            loop.join()
    header = ["问卷编号"] + [f"Q{i}" for i in range(1, 60)]
    row = ["R-001", "=1+1", "测试 & <test>"] + list(range(57))
    data = workbook.custom_export(None, header, [row])
    data = workbook.append_fields(data, ["填写时长"], [[42]])
    with ZipFile(BytesIO(data)) as book:
        assert book.testzip() is None
        sheet = book.read("xl/worksheets/sheet1.xml")
        assert b'A1:BI2' in sheet and b'<f>' not in sheet
    assert workbook.source(BytesIO(data)) == (header+["填写时长"], [row+[42]])
    print("PASS clean install, HTTP, all assets and wide Excel export")
