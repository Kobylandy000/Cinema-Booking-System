"""Run the included React build and Flask on a single local port."""
import argparse
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parent
os.chdir(ROOT)


def dependencies():
    win = (
        sys.platform == "win32"
        and sys.version_info[:2] == (3, 13)
        and sys.maxsize > 2**32
        and "ARM" not in os.environ.get("PROCESSOR_ARCHITECTURE", "")
    )
    spec = ROOT / ("offline.txt" if win else "requirements.txt")
    dest = ROOT / (".packages-" + sys.implementation.cache_tag)
    flag = dest / hashlib.sha256(spec.read_bytes()).hexdigest()
    if not flag.exists():
        cmd = [
            sys.executable, "-m", "pip", "install",
            "--disable-pip-version-check", "--no-compile",
            "--upgrade", "--target", str(dest), "-r", str(spec),
        ]
        if win:
            cmd += ["--no-index", "--find-links", str(ROOT / "wheels"), "--require-hashes"]
        subprocess.run(cmd, check=True)
        flag.touch()
    sys.path.insert(0, str(dest))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--dev', action='store_true', help='Watch the frontend source. Refresh after a rebuild.')
    parser.add_argument('--test', action='store_true')
    parser.add_argument('--reset-admin', action='store_true')
    parser.add_argument('--port', type=int)
    args = parser.parse_args()
    dependencies()
    if args.test:
        tests = unittest.defaultTestLoader.discover('backend', pattern='test_*.py', top_level_dir='.')
        raise SystemExit(0 if unittest.TextTestRunner(verbosity=2).run(tests).wasSuccessful() else 1)
    from backend.app import create_app, connect
    from backend.seed import reset_admin
    from werkzeug.serving import make_server
    if args.dev or not Path("dist/index.html").exists():
        npm = shutil.which('npm.cmd' if os.name == 'nt' else 'npm')
        if not Path('node_modules/vite').exists():
            subprocess.run([npm, 'ci'], check=True)
        subprocess.run([npm, 'run', 'build'], check=True)
    app = create_app()
    if args.reset_admin:
        with connect(app.config['DATABASE']) as db:
            reset_admin(db)
        return
    for port in ([args.port] if args.port else range(5173, 5194)):
        try:
            server = make_server("127.0.0.1", port, app, threaded=True)
            break
        except (OSError, SystemExit):
            if args.port:
                raise
    else:
        raise SystemExit("No free port. Try python run.py --port 5200")
    from backend.media import warm_cache
    warm_cache(app)
    watcher = None
    if args.dev:
        watcher = subprocess.Popen(['node', 'node_modules/vite/bin/vite.js', 'build', '--watch'])
    print(f"\nKesh   http://127.0.0.1:{server.server_port}   (Ctrl+C to stop)\n", flush=True)
    try:
        server.serve_forever()
    finally:
        if watcher:
            watcher.terminate()
        server.server_close()


if __name__ == "__main__":
    main()