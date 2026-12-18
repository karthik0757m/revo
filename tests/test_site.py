"""The React site is served with a single-page fallback, and the API stays JSON."""
import pytest
from fastapi.testclient import TestClient

from backend.api import WEB, app

c = TestClient(app)
needs_build = pytest.mark.skipif(not (WEB / "index.html").exists(), reason="run `npm run build` in web/ first")


@needs_build
@pytest.mark.parametrize("path", ["/", "/insurance/kesaro-term", "/account/policies", "/plan/story"])
def test_pages_return_the_app(path):
    r = c.get(path)
    assert r.status_code == 200 and "text/html" in r.headers["content-type"]
    assert '<div id="root">' in r.text


@needs_build
def test_logo_is_served():
    assert c.get("/logo.png").headers["content-type"] == "image/png"


def test_api_still_json():
    r = c.get("/api/products")
    assert r.status_code == 200 and len(r.json()["products"]) == 14


def test_unknown_api_path_is_404_not_html():
    r = c.get("/api/nope")
    assert r.status_code == 404 and "text/html" not in r.headers.get("content-type", "")


def test_options_lists_allowed_terms():
    person = {"age": 30, "gender": "male", "annual_income_inr": 1200000, "health": {"smoker_status": "non_smoker"}}
    opts = c.post("/api/options", json={"person": person, "product_id": "PRD-X4CBUF"}).json()["options"]
    assert [30, "regular"] in opts
    assert all(30 + t <= 85 for t, _ in opts)  # Kesaro Term ends by 85
