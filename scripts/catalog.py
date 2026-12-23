"""Read the editorial catalogue without contacting any external service."""

import re
import tomllib
from pathlib import Path
from urllib.parse import urlsplit

LOCALES = ("en", "ru", "es", "zh-Hans")
CATEGORIES = ("personal", "media", "web", "dev", "test", "ops", "data", "learn", "backups")
TYPES = ("app", "webapp", "cli", "lib", "plugin")
REPOSITORY = re.compile(r"[A-Za-z0-9-]+/[A-Za-z0-9_.-]+")

def read_project(path: Path) -> dict:
    """Load one card. Its filename is the permanent address used in links."""
    project = tomllib.loads(path.read_text(encoding="utf-8"))
    project["id"] = path.stem

    if not re.fullmatch(r"[a-zA-Z0-9_-]+", path.stem) or not re.fullmatch(r"[a-z0-9-]+", project["icon"]):
        raise ValueError(f"{path.name}: invalid project ID or icon")

    for field, options in (("categories", CATEGORIES), ("types", TYPES)):
        values = project[field]

        if not isinstance(values, list) or not values or not set(values) <= set(options) or len(set(values)) != len(values):
            raise ValueError(f"{path.name}: invalid {field}")

    if not project["repositories"] or not all(REPOSITORY.fullmatch(name) for name in project["repositories"]):
        raise ValueError(f"{path.name}: invalid repositories")

    keywords = project.setdefault("keywords", [])

    if not isinstance(keywords, list) or not all(isinstance(word, str) for word in keywords):
        raise ValueError(f"{path.name}: invalid keywords")

    for locale in LOCALES:

        for field in ("summary", "description"):
            text = project.get(locale, {}).get(field)

            if not isinstance(text, str) or not text.strip():
                raise ValueError(f"{path.name}: missing {locale}.{field}")

    for key, link in project.get("links", {}).items():
        parts = urlsplit(link)

        if key not in {"site", "docs", "client", "pypi", "database"} or parts.scheme != "https" or not parts.hostname or parts.username:
            raise ValueError(f"{path.name}: invalid {key} link")

        if key == "pypi" and (parts.netloc != "pypi.org" or not re.fullmatch(r"/project/[\w.-]+/", parts.path)):
            raise ValueError(f"{path.name}: invalid PyPI project")

    return project

def load_catalog(root: Path) -> tuple[dict, list[dict]]:
    """Check repository ownership across cards and membership of all curated groups."""
    curated = tomllib.loads((root / "catalog.toml").read_text(encoding="utf-8"))["curated"]
    projects = [read_project(path) for path in sorted((root / "projects").glob("*.toml"))]
    repositories = [name.lower() for item in projects for name in item["repositories"]]

    symbols = (root / "index.html").read_text(encoding="utf-8")

    for project in projects:
        icon = project["icon"]

        if f'id="i-{icon}"' not in symbols:
            raise ValueError(f"Unknown icon: {icon}")

    if len(set(repositories)) != len(repositories):
        raise ValueError("Duplicate repository in catalogue")

    if set(curated) != {"all", *CATEGORIES}:
        raise ValueError("Missing or unknown curated category")

    for group, names in curated.items():
        eligible = {item["id"] for item in projects if group == "all" or group in item["categories"]}

        if group != "all" and len(names) != min(3, len(eligible)):
            raise ValueError(f"Expected up to three featured projects for {group}")

        if not names or len(set(names)) != len(names) or not set(names) <= eligible:
            raise ValueError(f"Invalid curated selection for {group}")

    return curated, projects
