import json
from datetime import UTC, datetime

import pytest

from scripts.build import build_catalog
from scripts.releases import collect_metadata

def make_record(name, day=1):
    return {
        "nameWithOwner": name,
        "isPrivate": False, "isArchived": False, "isFork": False,
        "stargazerCount": 2,
        "latestRelease": {
            "tagName": "v1", "publishedAt": f"2026-12-{day:02d}T12:00:00Z",
            "description": "Notes", "url": f"https://github.com/{name}/releases/tag/v1",
            "isDraft": False, "isPrerelease": False,
        },
    }

@pytest.mark.parametrize("flag", ["isPrivate", "isArchived", "isFork"])
def test_ineligible_repository(flag):
    name = "owner/project"
    record = make_record(name)
    record[flag] = True

    with pytest.raises(ValueError, match="ineligible"):
        collect_metadata([name], {name: record})

@pytest.mark.parametrize("flag", ["isDraft", "isPrerelease"])
def test_ignore_nonpublic_versions(flag):
    name = "owner/project"
    record = make_record(name)
    record["latestRelease"][flag] = True

    assert collect_metadata([name], {name: record}) == {name: {"stars": 2}}

def test_grouped_release_feed(tmp_path, monkeypatch):
    projects = [
        {"id": "bundle", "repositories": ["owner/one", "owner/two"]},
        {"id": "single", "repositories": ["owner/three"]},
        {"id": "unreleased", "repositories": ["owner/four"]},
    ]
    records = {name: make_record(name, day) for name, day in [
        ("owner/one", 1), ("owner/two", 3), ("owner/three", 2), ("owner/four", 4),
    ]}
    records["owner/four"]["latestRelease"] = None
    monkeypatch.setattr("scripts.build.load_catalog", lambda root: ({}, projects))
    monkeypatch.setattr("scripts.build.fetch_repositories", lambda names: records)

    started = datetime.now(UTC).replace(microsecond=0)
    build_catalog(tmp_path)
    feed = json.loads((tmp_path / "releases.json").read_text(encoding="utf-8"))
    script = (tmp_path / "catalog.js").read_text(encoding="utf-8")
    catalog = json.loads(script.removeprefix("const catalog = ").strip().removesuffix(";"))
    cards = catalog["projects"]
    built_at = datetime.fromisoformat(catalog["builtAt"])

    assert built_at.tzinfo == UTC
    assert started <= built_at <= datetime.now(UTC)

    assert [entry["repository"] for entry in feed] == ["owner/two", "owner/three"]
    assert cards[0]["stars"] == 4
    assert cards[0]["release"]["notes"] == "Notes"
    assert cards[-1]["release"] is None
