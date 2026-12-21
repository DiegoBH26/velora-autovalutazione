"""Individua indizi pubblici sul booking engine senza inventare il fornitore.

La presenza di un link non conferma disponibilità, tariffe o checkout riuscito.
Il dominio/URL viene usato come prova del fornitore soltanto per host noti.
"""

from __future__ import annotations

import re
from urllib.parse import urljoin, urlparse, urlunparse, parse_qsl, urlencode

from selectolax.lexbor import LexborHTMLParser


OTA_HOSTS = (
    "booking.com", "airbnb.com", "airbnb.it", "expedia.com", "expedia.it",
    "vrbo.com", "vrbo.it", "hotels.com", "agoda.com", "trip.com",
    "holidaycheck.de", "holidu.com", "holidu.it", "priceline.com",
    "travelocity.com", "tripadvisor.com", "trivago.com",
    "google.com", "google.it",
)
OTA_NAMES = (
    ("booking.com","Booking.com"), ("airbnb.com","Airbnb"), ("airbnb.it","Airbnb"),
    ("expedia.com","Expedia"), ("expedia.it","Expedia"),
    ("vrbo.com","Vrbo"), ("vrbo.it","Vrbo"),
    ("hotels.com","Hotels.com"), ("agoda.com","Agoda"),
    ("trip.com","Trip.com"), ("holidu.com","Holidu"), ("holidu.it","Holidu"),
    ("priceline.com","Priceline"), ("travelocity.com","Travelocity"),
    ("tripadvisor.com","Tripadvisor"), ("trivago.com","Trivago"),
    ("holidaycheck.de","HolidayCheck"),
)

BOOKING_WORDS = re.compile(r"\b(prenota|prenotazioni|book(?:ing)?|reserv(?:ation|a)|disponibilit[aà]|availability)\b", re.I)
OTA_CTA_WORDS = re.compile(r"\b(prenota(?:\s+ora)?|book(?:\s+(?:now|here))?|reserve|reservation|check\s+availability|verifica\s+disponibilit[aà])\b", re.I)
CONTACT_WORDS = re.compile(r"/(?:contatt[io]|contact|richiedi[-_/]?info|inquiry|request)(?:[/?#-]|$)", re.I)
REQUEST_WORDS = re.compile(r"\b(richiesta|richiedi|contatt(?:a|aci|o|i)?|inviaci|inquiry|request|messaggio|message)\b", re.I)
TRANSACTION_WORDS = re.compile(r"\b(prezzo|price|tariffa|rate|totale|total|camera|room|disponibilit[aà]|availability|checkout|pagamento|payment)\b", re.I)


def _host(url: str) -> str:
    return (urlparse(url).hostname or "").lower().removeprefix("www.")


def _public_url(value: str, base: str) -> str:
    resolved = urljoin(base, value.strip())
    parsed = urlparse(resolved)
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        return ""
    # Bedzzle: l'API key pubblica del link identifica la struttura. Eliminandola
    # apriremmo soltanto la homepage generica invece del suo booking engine.
    # Conservare soltanto parametri pubblici noti, mai token di sessione.
    host=(parsed.hostname or "").lower()
    public_query=""
    if host=="booking.bedzzle.com":
        allowed={"apikey","lang"}
        public_query=urlencode([(k,v) for k,v in parse_qsl(parsed.query,keep_blank_values=False)
                                if k.lower() in allowed and len(v)<=180])
    return urlunparse((parsed.scheme, parsed.netloc, parsed.path or "/", "", public_query, ""))


def _provider(host: str) -> str:
    if host == "booking.bedzzle.com" or host.endswith(".booking.bedzzle.com"):
        return "Bedzzle"
    if host.endswith(".kross.travel") or host == "book.krossbooking.com":
        return "Kross Booking"
    if host == "book.ermeshotels.com" or host.endswith(".book.ermeshotels.com"):
        return "ErmesHotels"
    if host.endswith(".praenoto.it"):
        return "Praenoto (Booking Designer)"
    return ""


def _is_ota(host: str) -> bool:
    return any(host == domain or host.endswith("." + domain) for domain in OTA_HOSTS)


def _ota_name(host: str) -> str:
    for domain, label in OTA_NAMES:
        if host == domain or host.endswith("." + domain):
            return label
    return ""


def detect_booking_engine(page_url: str, html: str, final_url: str | None = None) -> dict[str, str]:
    """Return provider, URL, mode and evidence; uncertainty is explicit."""
    final = final_url or page_url
    host = _host(final)
    known = _provider(host)
    if known:
        return {"status": "provider_identified", "provider": known, "url": _public_url(final, final),
                "mode": "pagina ospitata dal fornitore", "evidence": "Dominio della pagina di prenotazione"}
    if _is_ota(host):
        return {"status": "not_applicable", "provider": "", "url": "", "mode": "OTA",
                "evidence": "Una scheda OTA non identifica il booking engine diretto della struttura."}

    tree = LexborHTMLParser(html)
    candidates: list[tuple[int, str, str, str, str]] = []
    ota_candidates: list[tuple[int, str, str, str, str]] = []
    request_candidates: list[tuple[str, str, str]] = []
    for selector, attr, mode in (("a[href]", "href", "link dal sito"),
                                 ("iframe[src]", "src", "widget incorporato"),
                                 ("form[action]", "action", "modulo di prenotazione")):
        for node in tree.css(selector)[:300]:
            raw = node.attributes.get(attr) or ""
            text = " ".join((node.text(separator=" "), node.attributes.get("aria-label", ""),
                             node.attributes.get("title", "")))[:220]
            booking_text = BOOKING_WORDS.search(text)

            raw_lower = raw.strip().lower()
            if booking_text and (raw_lower.startswith("mailto:") or raw_lower.startswith("tel:")):
                request_candidates.append((mode, text.strip() or "CTA prenotazione", raw.strip()))
                continue

            url = _public_url(raw, final)
            if not url:
                continue
            target_host = _host(url)
            if _is_ota(target_host):
                # A "Prenota ora" link to Booking.com is an important
                # commercial finding, NOT an independent direct booking engine.
                # Avoid counting unrelated footer/social links as booking CTAs.
                if selector=="a[href]" and OTA_CTA_WORDS.search(text):
                    ota_candidates.append((
                        0 if re.search(r"prenot|book now|book here|reserve",text,re.I) else 1,
                        _ota_name(target_host) or target_host,
                        url,mode,text.strip()
                    ))
                continue

            if booking_text and CONTACT_WORDS.search(url):
                request_candidates.append((mode, text.strip() or "CTA prenotazione", url))
                continue

            vendor = _provider(target_host)
            booking_path = BOOKING_WORDS.search(urlparse(url).path.replace("-", " "))

            if selector == "form[action]":
                fields = " ".join(
                    " ".join((
                        child.attributes.get("name", ""),
                        child.attributes.get("type", ""),
                        child.attributes.get("placeholder", ""),
                        child.attributes.get("aria-label", ""),
                    ))
                    for child in node.css("input, select, textarea")[:40]
                )[:1200]
                looks_request = bool(REQUEST_WORDS.search(text + " " + fields))
                looks_transactional = bool(TRANSACTION_WORDS.search(text + " " + fields))
                if (booking_text or booking_path) and looks_request and not looks_transactional:
                    request_candidates.append((mode, text.strip() or "Modulo richiesta", url))
                    continue

            if vendor:
                # Un link al sito marketing del software non basterebbe; qui
                # si riconoscono solo gli host del suo percorso di acquisto.
                candidates.append((0 if mode != "link dal sito" else 1, vendor, url, mode, text))
            elif booking_path or booking_text:
                score = 2 if target_host != host else 3
                candidates.append((score, "", url, mode, text))

    if candidates:
        _, vendor, url, mode, text = sorted(candidates, key=lambda row: row[0])[0]
        evidence = f"Riscontro DOM: {mode} «{text.strip() or urlparse(url).path}» con destinazione {url}."[:500]
        return {"status": "provider_identified" if vendor else "provider_unknown",
                "provider": vendor, "url": url, "mode": mode, "evidence": evidence}

    if ota_candidates:
        _, ota, url, mode, text = sorted(ota_candidates,key=lambda row:row[0])[0]
        return {
            "status":"ota_redirect","provider":"","url":"",
            "mode":"prenotazione reindirizzata a OTA",
            "otaName":ota,"otaUrl":url,"otaSourcePage":final,
            "evidence":(
                "Non rilevato un booking engine diretto. La CTA «"+
                (text or "Prenota ora")+"» nella pagina "+final+
                " rimanda alla scheda OTA "+ota+" ("+url+")."
            )[:850],
        }

    if request_candidates:
        mode, text, target = request_candidates[0]
        evidence = (
            f"Riscontro DOM: presente un elemento «{text or 'prenotazione'}», "
            f"ma la destinazione è un contatto/modulo di richiesta ({target or 'destinazione non transazionale'}). "
            "Non è stato identificato un flusso con disponibilità, tariffa e checkout."
        )[:700]
        return {"status": "request_only", "provider": "", "url": "", "mode": "richiesta di prenotazione",
                "evidence": evidence}

    return {"status": "not_found_in_page", "provider": "", "url": "", "mode": "non rilevato",
            "evidence": "Riscontro DOM: analizzati link, iframe e form della pagina; non è stato identificato un percorso di prenotazione transazionale. Questo non prova l'assenza assoluta di un booking engine esterno."}
