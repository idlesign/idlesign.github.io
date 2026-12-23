import pytest

from scripts.build import ROOT, build_catalog
from scripts.catalog import load_catalog, read_project

def test_published_selection():
    curated, projects = load_catalog(ROOT)
    members = {project["id"]: project["repositories"] for project in projects}

    assert curated["all"] == [
        "pytest-djangoapp", "makeapp", "upmyapp", "uwsgiconf", "vininfo", "srptools", "torrentool",
    ]
    assert curated["backups"] == ["webinardump", "sponsrdump"]
    backups = {project["id"] for project in projects if "backups" in project["categories"]}
    assert backups == set(curated["backups"])
    assert all("media" in project["categories"] for project in projects if project["id"] in backups)
    by_id = {project["id"]: project for project in projects}
    assert by_id["marx-formulas"]["categories"] == ["learn"]
    assert set(by_id["pytakeout"]["categories"]) == {"dev", "test"}
    assert by_id["pysyge"]["links"]["database"] == "https://sypexgeo.net/"
    assert curated["learn"] == ["marx-formulas", "pythonz", "FP30X-Companion"]
    assert {"django-sitetables", "pytest-race", "upmyapp_client"}.isdisjoint(members)
    assert "idlesign/upmyapp_client" in members["upmyapp"]
    assert "sanecmp/sanex" in members["sanecmp"]

@pytest.mark.parametrize(("current", "invalid", "error"), [
    ("[zh-Hans]", "[missing]", "zh-Hans.summary"),
    ('"personal"', '"unlisted"', "invalid categories"),
    ("https://pypi.org", "https://example.com", "invalid PyPI"),
    ("https://idlesign.github.io", "javascript:alert", "invalid site"),
])
def test_invalid_manifest(tmp_path, current, invalid, error):
    path = tmp_path / "deneg.toml"
    source = (ROOT / "projects" / path.name).read_text(encoding="utf-8")
    path.write_text(source.replace(current, invalid), encoding="utf-8")

    with pytest.raises(ValueError, match=error):
        read_project(path)

def test_incomplete_response_preserves_previous_files(tmp_path, monkeypatch):
    projects = [{"id": "sample", "repositories": ["owner/one", "owner/two"]}]
    monkeypatch.setattr("scripts.build.load_catalog", lambda root: ({}, projects))
    monkeypatch.setattr("scripts.build.fetch_repositories", lambda names: {names[0]: None})
    previous = [tmp_path / "catalog.js", tmp_path / "releases.json"]

    for path in previous:
        path.write_text("unchanged", encoding="utf-8")

    with pytest.raises(ValueError, match="ineligible"):
        build_catalog(tmp_path)

    assert [path.read_text(encoding="utf-8") for path in previous] == ["unchanged", "unchanged"]
