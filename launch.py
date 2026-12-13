"""Open the local survey site, starting a background server if necessary."""
import json
import subprocess
import sys
import time
import webbrowser
from pathlib import Path
from urllib.request import build_opener,ProxyHandler

folder=Path(__file__).resolve().parent
url='http://127.0.0.1:8765/'
def running():
    try:
        with build_opener(ProxyHandler({})).open(url+'api/session',timeout=2) as r:
            return 'forms' in json.load(r)
    except (ValueError,OSError):
        return False

if not running():
    p=subprocess.Popen([sys.executable,'-B','server.py'],cwd=folder,creationflags=subprocess.CREATE_NO_WINDOW)
    for i in range(30):
        time.sleep(.2)
        if running():
            break
        if p.poll() is not None:
            break
    if not running():
        raise SystemExit('启动失败，请确认 8765 端口可用，并在终端运行 python -B server.py 查看原因。')
if '--no-open' not in sys.argv:
    webbrowser.open(url)
print(url)
