"""Read public release data with the credentials managed by GitHub CLI."""

import json
import subprocess
from datetime import datetime
from urllib.parse import urlsplit

from .catalog import REPOSITORY

def fetch_repositories(names: list[str]) -> dict:
    """Fetch only the named repositories, including those outside the personal account."""
    fields = []

    for index, name in enumerate(names):

        if not REPOSITORY.fullmatch(name):
            raise ValueError("Invalid repository name")

        owner, repository = name.split("/")
        fields.append(f'repo{index}: repository(owner: "{owner}", name: "{repository}") {{ ...details }}')

    query = "query { " + " ".join(fields) + """ }
        fragment details on Repository {
            nameWithOwner isPrivate isArchived isFork stargazerCount
            latestRelease { tagName publishedAt url description isDraft isPrerelease }
        }"""
    result = subprocess.run(
        ["gh", "api", "graphql", "--input", "-"],
        input=json.dumps({"query": query}), text=True, stdout=subprocess.PIPE, timeout=90, check=True,
    )
    response = json.loads(result.stdout)

    if response.get("errors"):
        raise ValueError("Incomplete GitHub response")

    return {name: response["data"][f"repo{index}"] for index, name in enumerate(names)}

def collect_metadata(names: list[str], records: dict) -> dict:
    """Return one dated public release per repository, never a draft, tag or private record."""
    metadata = {}

    for name in names:
        record = records[name]

        if not record or record["nameWithOwner"] != name or record["isPrivate"] or record["isArchived"] or record["isFork"]:
            raise ValueError(f"Missing, moved or ineligible repository: {name}")

        stars = record["stargazerCount"]

        if type(stars) is not int or stars < 0:
            raise ValueError(f"Invalid star count: {name}")

        metadata[name] = {"stars": stars}
        release = record["latestRelease"]

        if release is None or release["isDraft"] or release["isPrerelease"]:
            continue

        url = urlsplit(release["url"])
        published = release["publishedAt"]
        tag = release["tagName"]

        if url.scheme != "https" or url.netloc != "github.com" or not url.path.startswith(f"/{name}/releases/tag/"):
            raise ValueError(f"Invalid release URL: {name}")

        if not tag or not published.endswith("Z") or not datetime.fromisoformat(published).tzinfo:
            raise ValueError(f"Invalid release: {name}")

        metadata[name]["release"] = {
            "repository": name, "tag": tag, "published": published, "url": release["url"],
            "notes": release["description"] or "",
        }

    return metadata

def merge_projects(projects: list[dict], metadata: dict) -> list[dict]:
    """Group component repositories into a single card and feed entry."""
    enriched = []

    for project in projects:
        members = [metadata[name] for name in project["repositories"]]
        releases = [item["release"] for item in members if "release" in item]
        release = max(releases, key=lambda item: item["published"], default=None)
        enriched.append({**project, "stars": sum(item["stars"] for item in members), "release": release})

    return enriched
