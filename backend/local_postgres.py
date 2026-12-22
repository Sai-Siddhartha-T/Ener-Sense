"""Create or restart a private loopback-only development cluster, independent of system databases."""

from pathlib import Path
from shutil import which
import os, subprocess, secrets
from tempfile import NamedTemporaryFile

base = Path(__file__).resolve().parent / ".runtime"
base.mkdir(exist_ok=True)
data = base / "postgres"
bin_dir = Path(os.getenv("PG_BIN", "C:/Program Files/PostgreSQL/17/bin"))
port = 55439


def pg(command, *args, check=True):
    return subprocess.run(
        [which(command) or str(bin_dir / (command + ".exe")), *args], check=check
    )


if not data.exists():
    secret = secrets.token_urlsafe(32)
    with NamedTemporaryFile("w", delete=False, dir=base) as pw:
        pw.write(secret + "\n")
    try:
        pg(
            "initdb",
            "-U",
            "enersense",
            "--auth=scram-sha-256",
            "--encoding=UTF8",
            "--locale=C",
            "--pwfile=" + pw.name,
            "-D",
            data,
        )
        (base / "database.env").write_text(
            f"DATABASE_URL=postgresql+psycopg://enersense:{secret}@127.0.0.1:{port}/postgres\n"
        )
    finally:
        Path(pw.name).unlink()
if pg("pg_ctl", "-D", data, "status", check=False).returncode:
    pg(
        "pg_ctl",
        "-D",
        data,
        "-l",
        base / "database.log",
        "-o",
        f"-h 127.0.0.1 -p {port}",
        "-w",
        "start",
    )
