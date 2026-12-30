"""Installs the official Stockfish build for this computer.

The version is fixed, so results don't change unexpectedly. To move to a newer
one, update VERSION, RELEASE_URL and the checksums together.
"""

from __future__ import annotations

import hashlib
import os
import platform
import tarfile
import tempfile
import zipfile
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import BinaryIO

import chess.engine
import httpx

from chess_analyzer.errors import EngineError

VERSION = "19"
RELEASE_URL = "https://github.com/official-stockfish/Stockfish/releases/download/sf_19/"
TIMEOUT_SECONDS = 30  # without receiving anything
MANUAL_HINT = "You can also install Stockfish yourself (see README)."

# Called with the bytes received so far and the total, or None if that is unknown.
ProgressCallback = Callable[[int, int | None], None]


@dataclass(frozen=True, slots=True)
class Build:
    """One release file. "Universal" builds adapt to the processor by themselves."""

    archive: str
    sha256: str

    @property
    def program(self) -> str:
        """Where the engine is inside the archive."""
        if self.archive.endswith(".zip"):
            return f"stockfish/{self.archive.removesuffix('.zip')}.exe"
        return f"stockfish/{self.archive.removesuffix('.tar.gz')}"


_MACOS = Build(
    "stockfish-macos-universal.tar.gz",
    "a1f0e3bcc5a6927a11fe6fc8e54a779754645f3c2bae2cf13420fd1957adaa77",
)
BUILDS = {
    ("Windows", "x86-64"): Build(
        "stockfish-windows-x86-64-universal.zip",
        "3c8bf1f9ea66a09350a40df4f632288285ac206d99f33ab5842c408fc30b48a7",
    ),
    ("Windows", "arm64"): Build(
        "stockfish-windows-arm64-universal.zip",
        "8372ad3f0d7276deb2c70f801f541ec7db463219fc6d9c7592864e542aa4f401",
    ),
    ("Darwin", "x86-64"): _MACOS,
    ("Darwin", "arm64"): _MACOS,
    ("Linux", "x86-64"): Build(
        "stockfish-linux-x86-64-universal.tar.gz",
        "9defc0d4e55d49c65a6d042f3e571a39fcea499ade6dbe741b53b8c65e03611f",
    ),
    ("Linux", "arm64"): Build(
        "stockfish-linux-arm64-universal.tar.gz",
        "fe26cfd1d9db4c8af3d21e24d9ff34cacb31c1f940085a7583da11796f2bac01",
    ),
}
_PROCESSORS = {"amd64": "x86-64", "x86_64": "x86-64", "arm64": "arm64", "aarch64": "arm64"}


def installed_path(folder: str) -> Path:
    """Where the downloaded engine is kept, whether or not it is there yet."""
    suffix = ".exe" if platform.system() == "Windows" else ""
    return Path(folder).expanduser() / f"stockfish-{VERSION}{suffix}"


def install_engine(
    folder: str, on_progress: ProgressCallback, transport: httpx.BaseTransport | None = None
) -> Path:
    """Download, verify and unpack Stockfish. `transport` replaces the network in tests."""
    build = _find_build()
    target = installed_path(folder)
    try:
        target.parent.mkdir(parents=True, exist_ok=True)
        # Unpacked next to the target, so that it only appears there when complete.
        with tempfile.TemporaryDirectory(dir=target.parent) as temporary:
            archive = Path(temporary) / build.archive
            _download(build, archive, on_progress, transport)
            program = Path(temporary) / "program"
            _unpack(archive, build.program, program)
            program.chmod(0o755)
            os.replace(program, target)
    except httpx.HTTPError as error:
        raise EngineError(
            f"Could not download Stockfish: {error or type(error).__name__}. "
            f"Check your internet connection and start again. {MANUAL_HINT}"
        ) from error
    except (OSError, KeyError, tarfile.TarError, zipfile.BadZipFile) as error:
        raise EngineError(f"Could not install Stockfish in {target.parent}: {error}") from error
    _check_it_runs(target)
    return target


def _find_build() -> Build:
    system, machine = platform.system(), platform.machine()
    build = BUILDS.get((system, _PROCESSORS.get(machine.lower(), machine)))
    if build is None:
        raise EngineError(f"There is no Stockfish download for {system} {machine}. {MANUAL_HINT}")
    return build


def _download(
    build: Build, path: Path, on_progress: ProgressCallback, transport: httpx.BaseTransport | None
) -> None:
    checksum = hashlib.sha256()
    received = 0
    with (
        httpx.Client(
            timeout=TIMEOUT_SECONDS, follow_redirects=True, transport=transport
        ) as client,
        client.stream("GET", RELEASE_URL + build.archive) as response,
        path.open("wb") as file,
    ):
        response.raise_for_status()
        total = int(response.headers.get("Content-Length", 0)) or None
        for chunk in response.iter_raw():
            file.write(chunk)
            checksum.update(chunk)
            received += len(chunk)
            on_progress(received, total)
    if checksum.hexdigest() != build.sha256:
        raise EngineError(
            "The Stockfish download was damaged or is not the expected file, so it was "
            f"discarded. Start again to retry. {MANUAL_HINT}"
        )


def _unpack(archive: Path, program: str, target: Path) -> None:
    """Copy only the engine, ignoring the source code and documents beside it."""
    if archive.suffix == ".zip":
        with zipfile.ZipFile(archive) as contents, contents.open(program) as source:
            _copy(source, target)
    else:
        with tarfile.open(archive) as contents, contents.extractfile(program) as source:
            _copy(source, target)


def _copy(source: BinaryIO, target: Path) -> None:
    with target.open("wb") as file:
        while chunk := source.read(1 << 20):
            file.write(chunk)


def _check_it_runs(path: Path) -> None:
    try:
        chess.engine.SimpleEngine.popen_uci(str(path)).close()
    except (OSError, chess.engine.EngineError, TimeoutError) as error:
        path.unlink(missing_ok=True)  # or it would be picked up next time
        raise EngineError(
            f"The downloaded Stockfish does not run on this computer: {error}. {MANUAL_HINT}"
        ) from error
