from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from decimal import Decimal, ROUND_HALF_UP
from typing import List

app = FastAPI(title="TripSphere Pricing & Discovery Service", version="1.0.0")

class PriceRequest(BaseModel):
    nightly_rate: Decimal = Field(gt=0)
    nights: int = Field(ge=1, le=365)
    rooms: int = Field(default=1, ge=1, le=10)
    occupancy_discount_percent: Decimal = Field(default=Decimal("0"), ge=0, le=80)
    seasonal_multiplier: Decimal = Field(default=Decimal("1"), gt=0, le=5)
    tax_percent: Decimal = Field(default=Decimal("12"), ge=0, le=40)

class PriceResponse(BaseModel):
    subtotal: Decimal
    discount: Decimal
    tax: Decimal
    total: Decimal
    currency: str = "INR"

@app.get("/health")
def health():
    return {"status": "ok", "service": "tripsphere-pricing"}

@app.post("/v1/pricing/quote", response_model=PriceResponse)
def quote(body: PriceRequest):
    q = Decimal("0.01")
    gross = (body.nightly_rate * body.nights * body.rooms * body.seasonal_multiplier).quantize(q, rounding=ROUND_HALF_UP)
    discount = (gross * body.occupancy_discount_percent / Decimal("100")).quantize(q, rounding=ROUND_HALF_UP)
    taxable = gross - discount
    tax = (taxable * body.tax_percent / Decimal("100")).quantize(q, rounding=ROUND_HALF_UP)
    return PriceResponse(subtotal=gross, discount=discount, tax=tax, total=taxable + tax)

class PropertyCandidate(BaseModel):
    id: str
    name: str
    rating: float = Field(ge=0, le=5)
    price: Decimal = Field(gt=0)
    distance_km: float = Field(ge=0)

class RankRequest(BaseModel):
    candidates: List[PropertyCandidate]
    max_price: Decimal | None = None

@app.post("/v1/search/rank")
def rank(body: RankRequest):
    def score(p):
        price_score = 1.0 if body.max_price is None else max(0.0, 1.0 - float(p.price / body.max_price))
        distance_score = 1.0 / (1.0 + p.distance_km)
        return round(0.55 * (p.rating / 5) + 0.30 * price_score + 0.15 * distance_score, 5)
    results = [{"id": p.id, "name": p.name, "score": score(p)} for p in body.candidates]
    return {"data": sorted(results, key=lambda x: x["score"], reverse=True),
            "ranking_assumption": "55% rating, 30% price fit, 15% distance proximity"}
