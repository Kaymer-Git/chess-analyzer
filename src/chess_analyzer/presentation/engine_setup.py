"""Makes sure there is an engine, showing progress in the terminal while it downloads."""

from __future__ import annotations

from rich.console import Console
from rich.progress import BarColumn, DownloadColumn, Progress, TextColumn, TimeRemainingColumn

from chess_analyzer.config import EngineConfig
from chess_analyzer.engine import find_engine
from chess_analyzer.engine_download import VERSION, install_engine
from chess_analyzer.errors import EngineNotInstalledError


def prepare_engine(config: EngineConfig, console: Console) -> None:
    try:
        find_engine(config)
        return
    except EngineNotInstalledError:
        if not config.auto_download:
            raise
    console.print(f"Stockfish was not found, so version {VERSION} will be downloaded once.")
    columns = (TextColumn("Downloading"), BarColumn(), DownloadColumn(), TimeRemainingColumn())
    with Progress(*columns, console=console, transient=True) as progress:
        task = progress.add_task("", total=None)
        path = install_engine(
            config.download_dir,
            lambda received, total: progress.update(task, completed=received, total=total),
        )
    console.print(f"Installed {path}", soft_wrap=True)
