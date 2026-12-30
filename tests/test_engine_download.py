"""Uses tiny archives instead of the network and the real engine."""

import hashlib
import io
import tarfile
import zipfile

import httpx
import pytest

from chess_analyzer import engine as engine_module
from chess_analyzer import engine_download
from chess_analyzer.config import EngineConfig
from chess_analyzer.engine import find_engine
from chess_analyzer.engine_download import BUILDS, Build, install_engine, installed_path
from chess_analyzer.errors import EngineError, EngineNotInstalledError

PROGRAM = b"pretend engine"


def make_archive(build):
    buffer = io.BytesIO()
    if build.archive.endswith(".zip"):
        with zipfile.ZipFile(buffer, "w") as archive:
            archive.writestr("stockfish/README.md", "other")
            archive.writestr(build.program, PROGRAM)
    else:
        with tarfile.open(fileobj=buffer, mode="w:gz") as archive:
            info = tarfile.TarInfo(build.program)
            info.size = len(PROGRAM)
            archive.addfile(info, io.BytesIO(PROGRAM))
    return buffer.getvalue()


@pytest.fixture
def computer(monkeypatch):
    """Pretend to be some computer, without an engine, that can run anything."""

    def be(system, machine):
        monkeypatch.setattr(engine_download.platform, "system", lambda: system)
        monkeypatch.setattr(engine_download.platform, "machine", lambda: machine)

    monkeypatch.setattr(engine_download, "_check_it_runs", lambda path: None)
    monkeypatch.setattr(engine_module, "FALLBACK_LOCATIONS", ())
    monkeypatch.setenv("PATH", "")
    monkeypatch.delenv(engine_module.ENGINE_PATH_VARIABLE, raising=False)
    be("Linux", "x86_64")
    return be


def serve(monkeypatch, key, content=None, checksum_of=None):
    """Make the build for `key` a tiny one. Returns the transport and the requested names."""
    build = BUILDS[key]
    content = content or make_archive(build)
    checksum = hashlib.sha256(checksum_of or content).hexdigest()
    monkeypatch.setitem(BUILDS, key, Build(build.archive, checksum))
    requested = []

    def respond(request):
        requested.append(request.url.path.rsplit("/", 1)[-1])
        size = {"Content-Length": str(len(content))}
        return httpx.Response(200, headers=size, stream=httpx.ByteStream(content))

    return httpx.MockTransport(respond), requested


@pytest.mark.parametrize(
    ("system", "machine", "key", "archive"),
    [
        ("Windows", "AMD64", ("Windows", "x86-64"), "stockfish-windows-x86-64-universal.zip"),
        ("Windows", "ARM64", ("Windows", "arm64"), "stockfish-windows-arm64-universal.zip"),
        ("Darwin", "arm64", ("Darwin", "arm64"), "stockfish-macos-universal.tar.gz"),
        ("Darwin", "x86_64", ("Darwin", "x86-64"), "stockfish-macos-universal.tar.gz"),
        ("Linux", "x86_64", ("Linux", "x86-64"), "stockfish-linux-x86-64-universal.tar.gz"),
        ("Linux", "aarch64", ("Linux", "arm64"), "stockfish-linux-arm64-universal.tar.gz"),
    ],
)
def test_installs_the_right_build(tmp_path, monkeypatch, computer, system, machine, key, archive):
    computer(system, machine)
    transport, requested = serve(monkeypatch, key)
    progress = []
    path = install_engine(str(tmp_path / "new"), lambda *step: progress.append(step), transport)

    assert requested == [archive]
    assert path.read_bytes() == PROGRAM
    assert path.suffix == (".exe" if system == "Windows" else path.suffix)
    assert list(path.parent.iterdir()) == [path]  # nothing else is left behind
    assert progress[-1][0] == progress[-1][1]


def test_downloaded_engine_is_found_afterwards(tmp_path, monkeypatch, computer):
    config = EngineConfig(download_dir=str(tmp_path))
    with pytest.raises(EngineNotInstalledError):
        find_engine(config)
    transport, _ = serve(monkeypatch, ("Linux", "x86-64"))
    installed = install_engine(config.download_dir, lambda *_: None, transport)
    assert find_engine(config) == str(installed)


def test_unexpected_files_are_never_installed(tmp_path, monkeypatch, computer):
    transport, _ = serve(monkeypatch, ("Linux", "x86-64"), checksum_of=b"the real one")
    with pytest.raises(EngineError, match="not the expected file"):
        install_engine(str(tmp_path), lambda *_: None, transport)
    assert list(tmp_path.iterdir()) == []


@pytest.mark.parametrize(
    "respond",
    [lambda _: httpx.Response(404), lambda request: (_ for _ in ()).throw(httpx.ConnectError("x"))],
)
def test_failed_downloads_are_explained(tmp_path, computer, respond):
    with pytest.raises(EngineError, match="internet connection"):
        install_engine(str(tmp_path), lambda *_: None, httpx.MockTransport(respond))
    assert list(tmp_path.iterdir()) == []


def test_unsupported_computers(tmp_path, computer):
    computer("FreeBSD", "riscv64")
    with pytest.raises(EngineError, match="no Stockfish download for FreeBSD riscv64"):
        install_engine(str(tmp_path), lambda *_: None)


def test_engines_that_do_not_run_are_removed(tmp_path):
    path = installed_path(str(tmp_path))
    path.write_bytes(PROGRAM)
    path.chmod(0o755)
    with pytest.raises(EngineError, match="does not run"):
        engine_download._check_it_runs(path)
    assert not path.exists()
