"""Errors the user can act on. UIs catch ChessAnalyzerError and show its message."""


class ChessAnalyzerError(Exception):
    """Base class for all expected failures."""


class ConfigError(ChessAnalyzerError):
    """Settings are missing, malformed or inconsistent."""


class PgnError(ChessAnalyzerError):
    """The PGN could not be read or contains an invalid game."""


class EngineError(ChessAnalyzerError):
    """The chess engine could not be started or stopped responding."""


class EngineNotInstalledError(EngineError):
    """No engine was found, and none was asked for by name."""


class StorageError(ChessAnalyzerError):
    """Saved reviews could not be read or written."""


class SourceError(ChessAnalyzerError):
    """Games could not be downloaded from a chess site."""
