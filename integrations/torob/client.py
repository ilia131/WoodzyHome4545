import json
import logging
import os
import threading
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

logger = logging.getLogger(__name__)

BASE_URL = "https://api.torob.com"
DEFAULT_TIMEOUT = 15
RATE_LIMIT_INTERVAL = 0.21

_rate_lock = threading.Lock()
_last_request_at = 0.0


class TorobError(Exception):
    def __init__(self, message, *, status_code=None, response=None):
        self.status_code = status_code
        self.response = response
        super().__init__(message)


class TorobClient:
    def __init__(self, token=None, domain=None, timeout=DEFAULT_TIMEOUT):
        self.token = token if token is not None else os.getenv("TOROB_SHOP_API_TOKEN", "")
        self.domain = domain or os.getenv("TOROB_SHOP_DOMAIN", "woodzyhome.ir")
        self.timeout = timeout

        if not self.token:
            raise TorobError("Torob API token is not configured.")

        if not self.domain:
            raise TorobError("Torob shop domain is not configured.")

    @staticmethod
    def _wait_for_rate_limit():
        global _last_request_at

        with _rate_lock:
            now = time.monotonic()
            wait = RATE_LIMIT_INTERVAL - (now - _last_request_at)

            if wait > 0:
                time.sleep(wait)

            _last_request_at = time.monotonic()

    def request(self, method, path, *, params=None, payload=None):
        if not path.startswith("/shop-api/v1/"):
            raise TorobError("Unsupported Torob API path.")

        query = dict(params or {})
        query.setdefault("domain", self.domain)

        url = f"{BASE_URL}{path}?{urlencode(query, doseq=True)}"

        headers = {
            "Authorization": f"Bearer {self.token}",
            "Accept": "application/json",
            "User-Agent": "WoodzyHome-Torob-Integration/1.0",
        }

        data = None
        if payload is not None:
            data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            headers["Content-Type"] = "application/json"

        request = Request(url, data=data, headers=headers, method=method.upper())

        self._wait_for_rate_limit()

        try:
            with urlopen(request, timeout=self.timeout) as response:
                raw = response.read()
                status = response.status

        except HTTPError as exc:
            raw = exc.read()
            try:
                body = json.loads(raw.decode("utf-8")) if raw else None
            except (UnicodeDecodeError, json.JSONDecodeError):
                body = None

            logger.warning("Torob API returned HTTP %s", exc.code)
            raise TorobError(
                "Torob API request failed.",
                status_code=exc.code,
                response=body,
            ) from exc

        except (URLError, TimeoutError, OSError) as exc:
            logger.warning("Torob API connection failed: %s", type(exc).__name__)
            raise TorobError("Could not connect to Torob API.") from exc

        if not raw:
            return {"status_code": status}

        try:
            return json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise TorobError(
                "Torob returned an invalid JSON response.",
                status_code=status,
            ) from exc

    def get_shop(self):
        return self.request("GET", "/shop-api/v1/shop/")

    def list_products(self, *, payload):
        return self.request("POST", "/shop-api/v1/products/", payload=payload)

    def activate_products(self, *, payload):
        return self.request("POST", "/shop-api/v1/products/activate/", payload=payload)

    def deactivate_products(self, *, payload):
        return self.request("POST", "/shop-api/v1/products/deactivate/", payload=payload)

    def get_clicks(self, *, params=None):
        return self.request("GET", "/shop-api/v1/clicks/", params=params)

    def get_price_reports(self, *, params=None):
        return self.request("GET", "/shop-api/v1/price-reports/", params=params)

    def answer_price_report(self, *, payload):
        return self.request("POST", "/shop-api/v1/price-reports/answer/", payload=payload)
