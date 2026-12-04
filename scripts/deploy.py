#!/usr/bin/env python3
"""Upload dist/ to the FTP server (FTPS when available).

Credentials come from .deploy.env (never committed):
    FTP_HOST=...  FTP_USER=...  FTP_PASS=...  FTP_REMOTE_DIR=   (empty = root)

Usage:
    python3 scripts/deploy.py            # upload dist/ (overwrites, never deletes)
    python3 scripts/deploy.py --dry-run  # only list what would be uploaded
    python3 scripts/deploy.py --all      # upload everything, ignoring the cache
"""
import ftplib
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
CACHE = ROOT / ".deploy-cache.json"  # path -> md5 of last uploaded version


def load_env() -> dict:
    env = {}
    for line in (ROOT / ".deploy.env").read_text().splitlines():
        if "=" in line and not line.lstrip().startswith("#"):
            k, v = line.split("=", 1)
            env[k.strip()] = v.strip()
    return env


def connect(env) -> ftplib.FTP:
    try:
        ftp = ftplib.FTP_TLS(env["FTP_HOST"], timeout=60)
        ftp.login(env["FTP_USER"], env["FTP_PASS"])
        ftp.prot_p()
    except ftplib.all_errors:
        ftp = ftplib.FTP(env["FTP_HOST"], timeout=60)
        ftp.login(env["FTP_USER"], env["FTP_PASS"])
    ftp.encoding = "utf-8"
    return ftp


def ensure_dir(ftp: ftplib.FTP, path: str, made: set):
    parts = [p for p in path.split("/") if p]
    cur = ""
    for p in parts:
        cur += "/" + p
        if cur in made:
            continue
        try:
            ftp.mkd(cur)
        except ftplib.error_perm:
            pass  # already exists
        made.add(cur)


def main():
    dry = "--dry-run" in sys.argv
    if not DIST.exists():
        sys.exit("dist/ yok. Önce: npm run build")
    env = load_env()
    base = "/" + env.get("FTP_REMOTE_DIR", "").strip("/")
    files = sorted(p for p in DIST.rglob("*") if p.is_file() and p.name != ".DS_Store")
    if dry:
        for f in files:
            print("would upload", f.relative_to(DIST))
        return
    cache = json.loads(CACHE.read_text()) if CACHE.exists() and "--all" not in sys.argv else {}
    ftp = connect(env)
    made: set = set()
    sent = 0
    for f in files:
        rel = f.relative_to(DIST).as_posix()
        digest = hashlib.md5(f.read_bytes()).hexdigest()
        if cache.get(rel) == digest:
            continue
        remote = (base.rstrip("/") + "/" + rel)
        ensure_dir(ftp, remote.rsplit("/", 1)[0], made)
        with f.open("rb") as fh:
            ftp.storbinary(f"STOR {remote}", fh)
        cache[rel] = digest
        CACHE.write_text(json.dumps(cache, indent=0))
        sent += 1
        print("uploaded", rel, flush=True)
    ftp.quit()
    print(f"OK: {sent} dosya yüklendi, {len(files) - sent} değişmemiş dosya atlandı.")


if __name__ == "__main__":
    main()
