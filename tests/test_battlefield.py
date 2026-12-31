"""The board and its cinematics are JavaScript, so their tests are too."""

import shutil
import subprocess
from pathlib import Path

import pytest

NODE = shutil.which("node")
TESTS = sorted((Path(__file__).parent / "js").glob("*.test.mjs"))


@pytest.mark.skipif(NODE is None, reason="Node.js isn't installed")
@pytest.mark.parametrize("path", TESTS, ids=lambda path: path.name)
def test_modules(path):
    result = subprocess.run([NODE, "--test", str(path)], capture_output=True, text=True, timeout=60)
    assert result.returncode == 0, result.stdout + result.stderr
