#!/usr/bin/env python3
"""
Stop whatever is listening on port 3000 and start `npm run dev`.
Usage (PowerShell/CMD):
    python restart_dev.py

Notes:
- Kills any process bound to port 3000 (typically the dev server). It does not
  try to distinguish between different projects, so be sure you don't have
  another service you care about on that port.
- Starts the dev server in this directory with `npm run dev`.
"""

import os
import subprocess
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parent
PORT = 3000


def kill_port(port: int) -> None:
    """Kill all processes listening on the given TCP port (Windows netstat-based)."""
    try:
        # netstat output lines end with PID; filter by :port
        result = subprocess.run(
            ["netstat", "-ano"],
            capture_output=True,
            text=True,
            check=False,
        )
    except FileNotFoundError:
        print("netstat not found; skipping port cleanup.")
        return

    pids = set()
    for line in result.stdout.splitlines():
        if f":{port} " in line:
            parts = line.split()
            if parts:
                try:
                    pid = int(parts[-1])
                    pids.add(pid)
                except ValueError:
                    continue

    for pid in pids:
        try:
            subprocess.run(["taskkill", "/PID", str(pid), "/F"], check=False, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            print(f"Killed PID {pid} on port {port}")
        except FileNotFoundError:
            print(f"taskkill not found; could not kill PID {pid}")


def start_dev() -> subprocess.Popen:
    """Start npm dev server."""
    env = os.environ.copy()
    try:
        return subprocess.Popen(
            ["npm", "run", "dev"],
            cwd=ROOT,
            shell=True,  # for Windows to find npm
            env=env,
        )
    except FileNotFoundError:
        print("npm not found. Install Node.js / npm first.")
        sys.exit(1)


def main():
    print(f"Working directory: {ROOT}")
    print(f"Stopping anything on port {PORT}...")
    kill_port(PORT)

    print("Starting dev server (`npm run dev`)...")
    proc = start_dev()
    print(f"Started. PID: {proc.pid}")
    print("Press Ctrl+C in this window to stop the dev server.")
    proc.wait()


if __name__ == "__main__":
    main()
