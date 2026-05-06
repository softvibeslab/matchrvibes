"""LeadMatch API tests covering leads, swipes, matches, chats, dashboard, reset."""
import os
import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://premiumrealty-mockup.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

REQUIRED_LEAD_FIELDS = {
    "id", "name", "age", "headshot", "property_photos", "budget_min", "budget_max",
    "location", "desired_zones", "property_type", "timeline", "score", "urgency",
    "source", "bio", "ai_analysis",
}
REQUIRED_AI_FIELDS = {"executive_summary", "strengths", "objections", "recommendations", "intent_level"}


@pytest.fixture(scope="session")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session", autouse=True)
def _reset_state(session):
    """Reset before tests so SuperLike-driven match flow is reproducible."""
    r = session.post(f"{API}/reset")
    assert r.status_code == 200
    yield


# --- Leads ---
class TestLeads:
    def test_list_leads_seeded(self, session):
        r = session.get(f"{API}/leads", params={"exclude_swiped": False})
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data, list)
        assert len(data) == 14, f"Expected 14 seeded leads, got {len(data)}"
        first = data[0]
        missing = REQUIRED_LEAD_FIELDS - set(first.keys())
        assert not missing, f"Missing lead fields: {missing}"
        ai = first["ai_analysis"]
        ai_missing = REQUIRED_AI_FIELDS - set(ai.keys())
        assert not ai_missing, f"Missing ai_analysis fields: {ai_missing}"
        assert isinstance(ai["intent_level"], int)
        assert isinstance(ai["strengths"], list) and len(ai["strengths"]) > 0
        assert first["urgency"] in ("Alta", "Media", "Baja")

    def test_get_single_lead(self, session):
        leads = session.get(f"{API}/leads", params={"exclude_swiped": False}).json()
        lid = leads[0]["id"]
        r = session.get(f"{API}/leads/{lid}")
        assert r.status_code == 200
        assert r.json()["id"] == lid

    def test_get_lead_404(self, session):
        r = session.get(f"{API}/leads/nonexistent-id-xyz")
        assert r.status_code == 404


# --- Swipes ---
class TestSwipes:
    def test_swipe_bad_lead_id_returns_404(self, session):
        r = session.post(f"{API}/swipes", json={"lead_id": "nope-xxxx", "action": "like"})
        assert r.status_code == 404

    def test_dislike_never_matches(self, session):
        leads = session.get(f"{API}/leads", params={"exclude_swiped": False}).json()
        lid = leads[-1]["id"]
        r = session.post(f"{API}/swipes", json={"lead_id": lid, "action": "dislike"})
        assert r.status_code == 200
        body = r.json()
        assert body["matched"] is False
        assert body["match_id"] is None
        assert body["lead_id"] == lid

    def test_superlike_always_matches(self, session):
        # Reset for clean state
        session.post(f"{API}/reset")
        leads = session.get(f"{API}/leads", params={"exclude_swiped": False}).json()
        lid = leads[0]["id"]
        r = session.post(f"{API}/swipes", json={"lead_id": lid, "action": "superlike"})
        assert r.status_code == 200
        body = r.json()
        assert body["matched"] is True, f"SuperLike should always match, got {body}"
        assert body["match_id"] is not None
        # store for later tests
        pytest.match_id = body["match_id"]
        pytest.lead_id = lid

    def test_like_returns_valid_response(self, session):
        leads = session.get(f"{API}/leads", params={"exclude_swiped": True}).json()
        if not leads:
            pytest.skip("No more leads")
        lid = leads[0]["id"]
        r = session.post(f"{API}/swipes", json={"lead_id": lid, "action": "like"})
        assert r.status_code == 200
        body = r.json()
        assert "matched" in body and "lead_id" in body


# --- Matches & Chat ---
class TestMatchesAndChat:
    def test_matches_list_after_superlike(self, session):
        r = session.get(f"{API}/matches")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list) and len(data) >= 1
        m = data[0]
        assert "match_id" in m and "lead" in m
        assert m["lead"]["id"] == pytest.lead_id
        # last_message should be the seeded opening message from lead
        assert m["last_message"] is not None

    def test_chat_initial_message_from_lead(self, session):
        r = session.get(f"{API}/chats/{pytest.match_id}")
        assert r.status_code == 200
        data = r.json()
        assert data["match_id"] == pytest.match_id
        assert len(data["messages"]) >= 1
        assert data["messages"][0]["sender"] == "lead"

    def test_send_broker_message_triggers_autoreply(self, session):
        r = session.post(
            f"{API}/chats/{pytest.match_id}/messages",
            json={"text": "Hola, tengo opciones para ti", "sender": "broker"},
        )
        assert r.status_code == 200
        # Now fetch and verify both broker msg + autoreply
        chat = session.get(f"{API}/chats/{pytest.match_id}").json()
        senders = [m["sender"] for m in chat["messages"]]
        assert senders.count("broker") >= 1
        # auto-reply: total lead messages should be >= 2 (initial + autoreply)
        assert senders.count("lead") >= 2, f"Expected >=2 lead msgs (initial + auto-reply), got {senders}"

    def test_chat_suggestions_returns_5(self, session):
        r = session.get(f"{API}/chats/{pytest.match_id}/suggestions")
        assert r.status_code == 200
        data = r.json()
        assert "suggestions" in data
        assert len(data["suggestions"]) == 5
        assert all(isinstance(s, str) and len(s) > 0 for s in data["suggestions"])

    def test_chat_404_for_bad_match(self, session):
        r = session.get(f"{API}/chats/nonexistent-match")
        assert r.status_code == 404


# --- Dashboard ---
class TestDashboard:
    def test_dashboard_shape(self, session):
        r = session.get(f"{API}/dashboard")
        assert r.status_code == 200
        d = r.json()
        for k in ["total_leads", "swipes_total", "week_swipes", "likes", "superlikes",
                  "dislikes", "matches_total", "messages_sent", "conversion_rate",
                  "hot_leads", "chart"]:
            assert k in d, f"Missing dashboard key: {k}"
        assert d["total_leads"] == 14
        assert isinstance(d["hot_leads"], list) and len(d["hot_leads"]) <= 5
        assert isinstance(d["chart"], list) and len(d["chart"]) == 7
        for c in d["chart"]:
            assert "day" in c and "count" in c


# --- Reset ---
class TestReset:
    def test_reset_clears_interactions_keeps_leads(self, session):
        r = session.post(f"{API}/reset")
        assert r.status_code == 200
        d = session.get(f"{API}/dashboard").json()
        assert d["total_leads"] == 14
        assert d["swipes_total"] == 0
        assert d["matches_total"] == 0
        assert d["messages_sent"] == 0
        matches = session.get(f"{API}/matches").json()
        assert matches == []
