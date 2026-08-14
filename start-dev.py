#!/usr/bin/env python3
"""Daemon launcher - double-fork to fully detach from parent session."""
import os
import sys
import subprocess
import time

def daemonize():
    # First fork
    pid = os.fork()
    if pid > 0:
        # Parent exits immediately
        sys.exit(0)
    # Child continues
    os.setsid()
    # Second fork
    pid = os.fork()
    if pid > 0:
        sys.exit(0)
    # Grandchild - now orphaned, parent is init (PID 1)
    # Redirect std streams
    sys.stdout.flush()
    sys.stderr.flush()
    with open('/dev/null', 'r') as f:
        os.dup2(f.fileno(), 0)
    log = open('/home/z/my-project/dev.log', 'a')
    os.dup2(log.fileno(), 1)
    os.dup2(log.fileno(), 2)

if __name__ == '__main__':
    daemonize()
    # Now in the daemonized grandchild
    os.chdir('/home/z/my-project')
    os.execvp('bun', ['bun', 'run', 'dev'])
