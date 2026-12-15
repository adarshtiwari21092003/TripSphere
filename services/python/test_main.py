from fastapi.testclient import TestClient
from main import app
client = TestClient(app)
def test_health():
    assert client.get("/health").json()["status"] == "ok"
def test_quote():
    r=client.post("/v1/pricing/quote",json={"nightly_rate":"1000","nights":2,"rooms":1,"tax_percent":"10"})
    assert r.status_code==200 and r.json()["total"]=="2200.00"
def test_invalid_nights():
    r=client.post("/v1/pricing/quote",json={"nightly_rate":"1000","nights":0})
    assert r.status_code==422
