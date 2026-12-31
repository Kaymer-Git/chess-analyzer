"""Where the source material comes from. All of it may be used and changed freely; see
docs/models.md for the licences. `python sources.py` downloads it."""

import os
import subprocess
from pathlib import Path

HOME = Path(os.environ.get("MINIATURE_SOURCES", Path(__file__).parent / "sources"))
REPOSITORIES = {
    "mpfb2": ("https://github.com/makehumancommunity/mpfb2", ["/src/mpfb/data/3dobjs/", "/src/mpfb/data/targets/macrodetails/", "/src/mpfb/data/rigs/standard/", "/src/mpfb/data/mesh_metadata/"]),
    "basic-horse": ("https://github.com/yumin0117/basic-horse", ["/public/assets/"]),
    "glTF-Sample-Assets": ("https://github.com/KhronosGroup/glTF-Sample-Assets", ["/Models/ABeautifulGame/"]),
    "fps-asset-kit": ("https://github.com/petroulacl/fps-asset-kit", ["/textures/"]),
    "fps-buildings-env-kit": ("https://github.com/petroulacl/fps-buildings-env-kit", ["/environment/skyboxes/", "/environment/ground-textures/"]),
}


def path(name):
    folder = HOME / name
    if not folder.exists():
        raise SystemExit(f"{folder} is missing. Run `python sources.py` first.")
    return folder


if __name__ == "__main__":
    HOME.mkdir(exist_ok=True)
    for name, (url, folders) in REPOSITORIES.items():
        if (HOME / name).exists():
            continue
        subprocess.run(["git", "clone", "-q", "--depth", "1", "--filter=blob:none", "--no-checkout", url, name], cwd=HOME, check=True)
        subprocess.run(["git", "sparse-checkout", "set", "--no-cone", *folders], cwd=HOME / name, check=True)
        subprocess.run(["git", "checkout", "-q", "HEAD"], cwd=HOME / name, check=True)
        print(name, "downloaded")
