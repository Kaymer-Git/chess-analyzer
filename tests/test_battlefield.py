"""The board's themes are JavaScript, so their tests are too."""

import shutil
import subprocess
from pathlib import Path

import pytest

NODE = shutil.which("node")
TESTS = Path(__file__).parent / "js" / "battlefield.test.mjs"


@pytest.mark.skipif(NODE is None, reason="Node.js isn't installed")
def test_battlefield_modules():
    result = subprocess.run([NODE, "--test", str(TESTS)], capture_output=True, text=True, timeout=60)
    assert result.returncode == 0, result.stdout + result.stderr
