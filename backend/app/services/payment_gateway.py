from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal
import os
import urllib.request
import json


@dataclass(frozen=True)
class DeliveryZone:
    code: str
    label: str
    cities: str
    fee: int
    eta: str


DELIVERY_ZONES: tuple[DeliveryZone, ...] = (
    DeliveryZone(
        code="abidjan_centre",
        label="Abidjan Centre (Cocody, Plateau, Marcory, Treichville)",
        cities="Cocody, Plateau, Marcory, Treichville",
        fee=1500,
        eta="Livraison à domicile",
    ),
    DeliveryZone(
        code="abidjan_periph",
        label="Abidjan Périphérie (Yopougon, Abobo, Koumassi, Port-Bouët, Adjamé)",
        cities="Yopougon, Abobo, Koumassi, Port-Bouët, Adjamé",
        fee=2000,
        eta="Livraison à domicile",
    ),
    DeliveryZone(
        code="grand_abidjan",
        label="Grand Abidjan (Bingerville, Grand-Bassam, Anyama, Songon)",
        cities="Bingerville, Grand-Bassam, Anyama, Songon",
        fee=3000,
        eta="Livraison à domicile",
    ),
    DeliveryZone(
        code="interieur",
        label="Intérieur du pays (Yamoussoukro, Bouaké, San-Pédro, Korhogo…)",
        cities="Yamoussoukro, Bouaké, San-Pédro, Daloa, Korhogo",
        fee=4000,
        eta="Expédition interurbaine",
    ),
)

DELIVERY_ZONE_MAP: dict[str, DeliveryZone] = {z.code: z for z in DELIVERY_ZONES}


def get_delivery_fee(
    delivery_method: str,
    zone_code: str | None,
    subtotal: Decimal = Decimal("0"),
    free_threshold: Decimal = Decimal("0"),
    free_shipping_promo: bool = False,
) -> Decimal:
    _ = (subtotal, free_threshold, free_shipping_promo)
    if delivery_method == "pickup":
        return Decimal("0")
    zone = DELIVERY_ZONE_MAP.get(zone_code or "abidjan_periph", DELIVERY_ZONES[1])
    return Decimal(str(zone.fee))


def get_gateway_status() -> dict[str, object]:
    """Return configured real payment gateway status without exposing secret keys."""
    cinetpay_ready = bool(
        os.environ.get("CINETPAY_API_KEY", "").strip()
        and os.environ.get("CINETPAY_SITE_ID", "").strip()
    )
    stripe_ready = bool(os.environ.get("STRIPE_SECRET_KEY", "").strip())
    mode = os.environ.get("PAYMENT_MODE", "sandbox").strip().lower()
    if mode not in ("sandbox", "live"):
        mode = "sandbox"

    return {
        "mode": mode,
        "cinetpay_configured": cinetpay_ready,
        "stripe_configured": stripe_ready,
        "active_provider": "cinetpay" if (cinetpay_ready and mode == "live") else "sandbox",
        "supported_methods": ["wave", "orange_money", "mtn_momo", "card", "cash_on_delivery"],
    }


def initiate_cinetpay_checkout(
    order_number: str,
    amount_fcfa: int,
    customer_name: str,
    customer_phone: str,
    customer_email: str | None,
    return_url: str,
    notify_url: str,
) -> dict[str, str] | None:
    """Initialize a real CinetPay v2 checkout session when live credentials are configured.

    Returns {'payment_url': ..., 'payment_token': ...} or None in sandbox mode.
    """
    api_key = os.environ.get("CINETPAY_API_KEY", "").strip()
    site_id = os.environ.get("CINETPAY_SITE_ID", "").strip()
    mode = os.environ.get("PAYMENT_MODE", "sandbox").strip().lower()
    if not (api_key and site_id and mode == "live"):
        return None

    payload = {
        "apikey": api_key,
        "site_id": site_id,
        "transaction_id": order_number,
        "amount": max(100, int(amount_fcfa)),
        "currency": "XOF",
        "description": f"Commande EstouKids {order_number}",
        "customer_name": customer_name,
        "customer_surname": customer_name,
        "customer_phone_number": customer_phone,
        "customer_email": customer_email or "client@estoukids.shop",
        "channels": "ALL",
        "return_url": return_url,
        "notify_url": notify_url,
        "lang": "FR",
    }
    req = urllib.request.Request(
        "https://api-checkout.cinetpay.com/v2/payment",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    if str(data.get("code")) == "201" and isinstance(data.get("data"), dict):
        return {
            "payment_url": str(data["data"].get("payment_url", "")),
            "payment_token": str(data["data"].get("payment_token", "")),
        }
    return None
