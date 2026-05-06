"""Iteration 2 tests: AI refresh, filters, Boost, hot-lead notifications, push token."""
import os
import pytest
import requests

BASE_URL = os.environ["EXPO_PUBLIC_BACKEND_URL"].rstrip("/") if os.environ.get("EXPO_PUBLIC_BACKEND_URL") else "https://premiumrealty-mockup.preview.emergentagent.com"
API = f"{BASE_URL}/api"


@pytest.fixture(scope="module")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="module", autouse=True)
def _reset(session):
    r = session.post(f"{API}/reset")
    assert r.status_code == 200
    yield


def _first_lead(session):
    return session.get(f"{API}/leads", params={"exclude_swiped": False}).json()[0]


# --- AI refresh analysis ---
class TestAIRefresh:
    def test_refresh_ai_analysis_success(self, session):
        lead = _first_lead(session)
        r = session.post(f"{API}/leads/{lead['id']}/refresh_ai_analysis", timeout=60)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body.get("ok") is True, f"Expected ok=True, got {body}"
        assert body.get("ai") is True, f"Expected ai=True (real Gemini), got {body}"
        ai = body.get("ai_analysis") or {}
        for k in ("executive_summary", "strengths", "objections", "recommendations", "intent_level"):
            assert k in ai, f"Missing field {k} in ai_analysis"
        assert isinstance(ai["strengths"], list) and 3 <= len(ai["strengths"]) <= 6
        assert isinstance(ai["objections"], list) and len(ai["objections"]) >= 1
        assert isinstance(ai["recommendations"], list) and len(ai["recommendations"]) >= 1
        assert isinstance(ai["intent_level"], int) and 0 <= ai["intent_level"] <= 100
        # verify persistence via GET lead
        got = session.get(f"{API}/leads/{lead['id']}").json()
        assert got["ai_analysis"]["executive_summary"] == ai["executive_summary"]

    def test_refresh_ai_analysis_404(self, session):
        r = session.post(f"{API}/leads/nope-xxx/refresh_ai_analysis")
        assert r.status_code == 404


# --- Chat suggestions via SuperLike match ---
class TestChatSuggestions:
    def test_suggestions_on_superlike_match(self, session):
        session.post(f"{API}/reset")
        lead = _first_lead(session)
        sw = session.post(f"{API}/swipes", json={"lead_id": lead["id"], "action": "superlike"}).json()
        assert sw["matched"] is True
        mid = sw["match_id"]
        r = session.get(f"{API}/chats/{mid}/suggestions", timeout=60)
        assert r.status_code == 200
        d = r.json()
        assert "suggestions" in d
        assert len(d["suggestions"]) == 5
        assert all(isinstance(s, str) and 0 < len(s) <= 200 for s in d["suggestions"])


# --- Filters ---
class TestFilters:
    def test_list_without_filters(self, session):
        session.post(f"{API}/reset")
        r = session.get(f"{API}/leads")
        assert r.status_code == 200
        assert len(r.json()) == 14

    def test_filter_min_score_90_and_urgency_alta(self, session):
        r = session.get(f"{API}/leads", params={"min_score": 90, "urgencies": "Alta"})
        assert r.status_code == 200
        data = r.json()
        assert len(data) >= 1
        for lead in data:
            assert lead["score"] >= 90, f"Lead {lead['name']} has score {lead['score']} <90"
            assert lead["urgency"] == "Alta"

    def test_filter_property_type_casa(self, session):
        r = session.get(f"{API}/leads", params={"property_types": "Casa"})
        assert r.status_code == 200
        data = r.json()
        assert len(data) >= 1
        for lead in data:
            assert lead["property_type"] == "Casa"

    def test_filter_invalid_combination_returns_empty_not_error(self, session):
        r = session.get(f"{API}/leads", params={"min_score": 99, "urgencies": "Baja"})
        assert r.status_code == 200
        assert r.json() == []

    def test_filter_budget_and_zone(self, session):
        r = session.get(f"{API}/leads", params={"budget_min": 1_000_000, "budget_max": 3_000_000, "zones": "Condesa"})
        assert r.status_code == 200
        for lead in r.json():
            assert "Condesa" in lead["desired_zones"]

    def test_filter_source(self, session):
        r = session.get(f"{API}/leads", params={"sources": "Referral"})
        assert r.status_code == 200
        for lead in r.json():
            assert lead["source"] == "Referral"


# --- Boost plans & activation ---
class TestBoost:
    def test_plans_returns_three_tiers(self, session):
        r = session.get(f"{API}/boost/plans")
        assert r.status_code == 200
        plans = r.json().get("plans", {})
        assert set(plans.keys()) == {"spotlight", "premium", "elite"}
        assert plans["spotlight"]["price_usd"] == 29
        assert plans["spotlight"]["duration_hours"] == 24
        assert plans["spotlight"]["multiplier"] == 2.0
        assert plans["premium"]["price_usd"] == 59
        assert plans["premium"]["duration_hours"] == 24 * 7
        assert plans["premium"]["multiplier"] == 3.5
        assert plans["elite"]["price_usd"] == 99
        assert plans["elite"]["duration_hours"] == 24 * 30
        assert plans["elite"]["multiplier"] == 6.0

    def test_boost_lead_premium_success_and_active_list(self, session):
        lead = _first_lead(session)
        r = session.post(f"{API}/leads/{lead['id']}/boost", json={"tier": "premium"})
        assert r.status_code == 200, r.text
        body = r.json()
        assert body.get("ok") is True
        boost = body["boost"]
        assert boost["tier"] == "premium"
        assert boost["plan"]["price_usd"] == 59
        assert "activated_at" in boost and "expires_at" in boost

        active = session.get(f"{API}/boost/active").json()["active"]
        assert any(b["lead_id"] == lead["id"] and b["tier"] == "premium" for b in active)

    def test_boost_bad_lead_id_404(self, session):
        r = session.post(f"{API}/leads/nope-bad/boost", json={"tier": "premium"})
        assert r.status_code == 404

    def test_boost_invalid_tier_400(self, session):
        lead = _first_lead(session)
        r = session.post(f"{API}/leads/{lead['id']}/boost", json={"tier": "invalid"})
        # pydantic Literal => 422; we accept either 400 or 422
        assert r.status_code in (400, 422), f"expected 400/422, got {r.status_code}"


# --- Hot-lead notifications + push ---
class TestNotifications:
    def test_hot_leads_min_score_90(self, session):
        session.post(f"{API}/reset")
        # Clear dismissed as well - requires deletion; use hard_reset to be safe
        r = session.get(f"{API}/notifications/hot_leads", params={"min_score": 90})
        assert r.status_code == 200
        data = r.json()
        assert "notifications" in data
        notifs = data["notifications"]
        assert len(notifs) >= 1
        for n in notifs:
            for k in ("lead_id", "name", "score", "headshot", "urgency",
                      "budget_min", "budget_max", "zone", "title", "subtitle"):
                assert k in n, f"missing {k} in notification"
            assert n["score"] >= 90

    def test_dismiss_removes_from_list(self, session):
        notifs = session.get(f"{API}/notifications/hot_leads", params={"min_score": 90}).json()["notifications"]
        if not notifs:
            pytest.skip("no hot leads")
        target = notifs[0]["lead_id"]
        r = session.post(f"{API}/notifications/dismiss", json={"lead_id": target})
        assert r.status_code == 200
        assert r.json().get("ok") is True
        after = session.get(f"{API}/notifications/hot_leads", params={"min_score": 90}).json()["notifications"]
        assert all(n["lead_id"] != target for n in after)

    def test_dismiss_requires_lead_id(self, session):
        r = session.post(f"{API}/notifications/dismiss", json={})
        assert r.status_code == 400

    def test_register_push_token(self, session):
        r = session.post(f"{API}/notifications/register_push",
                         json={"token": "ExponentPushToken[TEST_abc123]", "platform": "ios"})
        assert r.status_code == 200
        assert r.json().get("ok") is True
