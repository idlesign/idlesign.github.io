"""Generate the site data and the public feed consumed by the profile."""

import json
from datetime import UTC, datetime
from pathlib import Path

from .catalog import load_catalog
from .releases import collect_metadata, fetch_repositories, merge_projects

ROOT = Path(__file__).resolve().parents[1]

def build_catalog(root: Path) -> None:
    """Validate all inputs before replacing either generated file."""
    curated, projects = load_catalog(root)
    names = [name for project in projects for name in project["repositories"]]
    metadata = collect_metadata(names, fetch_repositories(names))
    projects = merge_projects(projects, metadata)
    feed = []

    for project in projects:

        if release := project["release"]:
            feed.append({"project": project["id"], **{key: release[key] for key in ("repository", "tag", "published", "url")}})

    feed.sort(key=lambda item: item["published"], reverse=True)
    catalog = {"builtAt": datetime.now(UTC).isoformat(timespec="seconds"), "curated": curated, "projects": projects}
    data = json.dumps(catalog, ensure_ascii=False, indent=2)
    feed_json = json.dumps(feed, ensure_ascii=False, indent=2)
    (root / "catalog.js").write_text(f"const catalog = {data};\n", encoding="utf-8")
    (root / "releases.json").write_text(f"{feed_json}\n", encoding="utf-8")

if __name__ == "__main__":
    build_catalog(ROOT)
