"""Evidenze commerciali del sito diretto, senza dedurre prezzi o disponibilità.
Nessun acquisto, login, elusione di controlli o navigazione aggressiva.
"""
from __future__ import annotations
import re
import asyncio
from urllib.parse import urlparse, urljoin
from site_audit_builder import public_url, robots_allowed
from booking_engine import detect_booking_engine, _is_ota
from playwright.async_api import async_playwright

def _safe(url):
    p=urlparse(str(url or ""))
    return p.scheme in ("https","http") and bool(p.hostname) and not (
        p.hostname in ("localhost","127.0.0.1") or p.hostname.endswith(".local"))

async def follow_booking_cta(site_url, engine, *, timeout_ms=18000):
    """Follow the actual booking CTA without treating OTA links as direct engines.

    A link on an inner Hotel/Rooms page counts even when the homepage has none.
    We keep the DOM observation if the click cannot be verified, and never
    open booking dates or payments here.
    """
    from booking_engine import _ota_name, _public_url
    evidence={"status":"not_verified","resolvedUrl":"","connectionType":"",
              "provider":"","otaName":"","evidence":[]}
    if not _safe(site_url) or robots_allowed(site_url,{}) is not True:
        evidence["evidence"].append("Visita CTA non autorizzata o sito non valido.")
        return evidence
    is_ota=engine.get("status")=="ota_redirect"
    source=engine.get("otaSourcePage") if is_ota else (engine.get("sourcePage") or site_url)
    source=source if (_safe(source) and
        (urlparse(source).hostname or "").lower().removeprefix("www.")==
        (urlparse(site_url).hostname or "").lower().removeprefix("www.")) else site_url
    if robots_allowed(source,{}) is not True:
        evidence["evidence"].append("Pagina contenente il pulsante Prenota non accessibile secondo robots.txt.")
        return evidence
    async with async_playwright() as pw:
        browser=await pw.chromium.launch(channel="chrome",headless=True)
        try:
            context=await browser.new_context(locale="it-IT",timezone_id="Europe/Rome")
            page=await context.new_page()
            robot_cache={}
            blocked_navigation=[]
            async def guard_navigation(route):
                request=route.request
                if request.is_navigation_request():
                    try:
                        destination=public_url(request.url)
                        if request.method!="GET" or await asyncio.to_thread(robots_allowed,destination,robot_cache) is not True:
                            blocked_navigation.append(destination.split("?")[0])
                            await route.abort()
                            return
                    except Exception:
                        await route.abort()
                        return
                await route.continue_()
            await context.route("**/*",guard_navigation)
            try:
                response=await page.goto(source,wait_until="domcontentloaded",timeout=timeout_ms)
                if not response or response.status>=400:return evidence
                await page.wait_for_timeout(650)
                from site_audit_builder import dismiss_cookie
                await dismiss_cookie(page)
                candidates=page.locator("a[href]:visible")
                target=engine.get("otaUrl") if is_ota else (engine.get("url") or "")
                chosen=None
                # A widget may already be visible in the official page or
                # in an embedded frame. Recognise the actual search form,
                # not the provider's brand name.
                async def visible_booking_form(destination):
                    for frame in destination.frames:
                        try:
                            info=await frame.evaluate(r"""() => {
                              const visible=e=>e.getClientRects().length&&e.getBoundingClientRect().width>0;
                              const fields=[...document.querySelectorAll('input,select,[role="combobox"],button')].filter(visible)
                                .map(e=>[e.name,e.id,e.placeholder,e.getAttribute('aria-label'),e.innerText?.slice(0,80)].filter(Boolean).join(' ')).join(' ');
                              const dates=/check.?in|arrival|arrivo/i.test(fields)&&/check.?out|departure|partenza/i.test(fields);
                              const action=[...document.querySelectorAll('button,a,[role="button"],input[type="submit"]')].filter(visible)
                                .some(e=>/verifica disponibilit|cerca disponibilit|check availability|search|cerca|prenota/i.test((e.innerText||e.value||'')+' '+(e.getAttribute('aria-label')||'')));
                              return {dates,action};
                            }""")
                            if info.get("dates") and info.get("action"):
                                return frame.url if _safe(frame.url) else destination.url
                        except Exception:
                            continue
                    return ""
                if not is_ota:
                    widget=await visible_booking_form(page)
                    if widget and not _is_ota((urlparse(widget).hostname or "").lower()):
                        detected=detect_booking_engine(widget,"",widget)
                        evidence.update(status="reached",resolvedUrl=detected.get("url") or widget,
                            connectionType="widget di disponibilità incorporato",provider=detected.get("provider") or "")
                        evidence["evidence"].append("Modulo pubblico di ricerca con arrivo e partenza rilevato sul sito.")
                        return evidence
                for i in range(min(await candidates.count(),220)):
                    a=candidates.nth(i)
                    href=await a.get_attribute("href") or ""
                    try:label=await a.inner_text(timeout=1200)
                    except Exception:label=""
                    if is_ota:
                        url=urljoin(page.url,href)
                        expected=urlparse(target)
                        observed=urlparse(url)
                        if (_ota_name((observed.hostname or "").lower().removeprefix("www."))
                            and observed.hostname==expected.hostname
                            and observed.path.rstrip("/")==expected.path.rstrip("/")
                            and re.search(r"prenot|book|reserve",label,re.I)):
                            chosen=a
                            break
                    elif target and urlparse(target).hostname and (
                        urlparse(urljoin(page.url,href)).hostname==urlparse(target).hostname
                        and urlparse(urljoin(page.url,href)).path.rstrip("/")==urlparse(target).path.rstrip("/")):
                        chosen=a
                        if re.search(r"prenot|book|disponibilit|availability",label,re.I):
                            break
                if chosen is None and not is_ota:
                    # No known domain required: prefer the public header CTA
                    # with an explicit booking label, including JS buttons.
                    controls=page.locator("a:visible,button:visible,[role='button']:visible")
                    ranked=[]
                    for i in range(min(await controls.count(),240)):
                        item=controls.nth(i)
                        try:
                            info=await item.evaluate("""e=>({label:(e.getAttribute('aria-label')||e.innerText||e.getAttribute('title')||'').trim(),
                              href:e.getAttribute('href')||'',inForm:!!e.closest('form'),
                              header:!!e.closest('header,nav'),disabled:e.disabled||e.getAttribute('aria-disabled')==='true'})""")
                            if info.get("disabled") or info.get("inForm"):
                                continue
                            label=re.sub(r"\s+"," ",info.get("label") or "").strip()
                            if not re.fullmatch(r"(?:prenota(?: ora| adesso| il tuo soggiorno)?|book(?: now| your stay)?|reserve(?: now)?|verifica disponibilità|check availability|disponibilità)",label,re.I):
                                continue
                            href=info.get("href") or ""
                            if href.lower().startswith(("mailto:","tel:","javascript:")):
                                if not href.lower().startswith("javascript:"):
                                    continue
                            if href and not href.startswith("#") and not href.lower().startswith("javascript:"):
                                dest=urljoin(page.url,href)
                                if not _safe(dest) or _is_ota((urlparse(dest).hostname or "").lower()):
                                    continue
                            ranked.append((int(bool(info.get("header"))),i,item))
                        except Exception:
                            continue
                    if ranked:
                        ranked.sort(key=lambda x:(-x[0],x[1]))
                        chosen=ranked[0][2]
                if chosen is None:
                    evidence["evidence"].append(
                        "Nessuna CTA pubblica Prenota o widget individuato con sufficiente evidenza.")
                    return evidence
                original=page.url
                before=set(context.pages)
                await chosen.click(timeout=4500)
                await page.wait_for_timeout(1200)
                after=[p for p in context.pages if p not in before]
                destination=after[-1] if after else page
                try:await destination.wait_for_load_state("domcontentloaded",timeout=5500)
                except Exception:pass
                final=destination.url
                if not _safe(final) or await asyncio.to_thread(robots_allowed,final,robot_cache) is not True:
                    evidence["evidence"].append("La CTA non ha mostrato una navigazione consentita e verificabile.")
                    return evidence
                if final==original:
                    widget=await visible_booking_form(destination)
                    if widget and not _is_ota((urlparse(widget).hostname or "").lower()):
                        detected=detect_booking_engine(widget,"",widget)
                        evidence.update(status="reached",resolvedUrl=detected.get("url") or widget,
                            connectionType="widget aperto dalla CTA Prenota",provider=detected.get("provider") or "")
                        evidence["evidence"].append("CTA Prenota apre un modulo di disponibilità nella stessa pagina.")
                        return evidence
                    evidence["evidence"].append("La CTA non ha mostrato una navigazione o un widget verificabile.")
                    return evidence
                final_host=(urlparse(final).hostname or "").lower().removeprefix("www.")
                ota=_ota_name(final_host)
                if ota:
                    evidence.update(status="ota_redirect_verified",
                        resolvedUrl=_public_url(final,final),
                        connectionType=("nuova scheda" if after else "stessa scheda")
                            +" verso una OTA",
                        otaName=ota)
                    evidence["evidence"].append(
                        "Pulsante Prenota cliccato: la pagina di destinazione appartiene a "+
                        ota+". NON e' un booking engine diretto.")
                    return evidence
                detected=detect_booking_engine(final,"",final)
                if detected.get("status")!="provider_identified":
                    widget=await visible_booking_form(destination)
                    booking_path=bool(re.search(r"book(?:ing)?|prenot|reserv|availability|disponibil",urlparse(final).path,re.I))
                    if not widget and not booking_path:
                        evidence["evidence"].append("CTA raggiunta, ma nessun modulo o percorso di prenotazione osservabile.")
                        return evidence
                    final=widget or final
                    if _is_ota((urlparse(final).hostname or "").lower()):
                        return evidence
                    evidence["evidence"].append("Percorso di prenotazione osservato; fornitore non riconosciuto. La ricerca commerciale resta possibile se consentita.")
                evidence.update(status="reached",
                    resolvedUrl=detected.get("url") or _public_url(final,final),
                    connectionType=("nuova scheda" if after else "stessa scheda")
                        +(" verso dominio esterno"
                          if urlparse(final).hostname!=urlparse(original).hostname else ""),
                    provider=detected.get("provider") or "")
                evidence["evidence"].append(
                    "CTA Prenota cliccata; destinazione di prenotazione rilevata.")
            except Exception as exc:
                evidence["status"]="error"
                evidence["evidence"].append(
                    "Navigazione CTA non conclusa: "+type(exc).__name__)
            finally:
                await context.close()
        finally:
            await browser.close()
    return evidence

async def inspect_direct_booking(site_url, engine, *, timeout_ms=18000):
    """Esamina in sola lettura il percorso identificato dall'audit.
    I prezzi osservati senza date/occupazione NON sono preventivi validati.
    """
    url=(engine or {}).get("url") or ""
    base={"status":"not_verified","provider":(engine or {}).get("provider") or "",
          "engineUrl":url,"connectionType":(engine or {}).get("mode") or "",
          "website":site_url,"navigation":"not_tested","finalUrl":"",
          "bookingFlow":"not_verified","datedPrices":[],
          "availability":"not_verified","observedPriceTexts":[],
          "evidence":[]}
    if not _safe(url):
        base["evidence"].append("Nessun URL transazionale verificabile rilevato; non equivale ad assenza del booking engine.")
        return base
    try:
        url = public_url(url)
    except ValueError:
        base["status"]="invalid_url"
        base["evidence"].append("URL booking engine non pubblico o non sicuro.")
        return base
    permission=await asyncio.to_thread(robots_allowed,url,{})
    if permission is not True:
        base["status"]="robots_denied" if permission is False else "robots_unverified"
        base["evidence"].append("Verifica non eseguita: accesso robots.txt non consentito o non verificabile.")
        return base
    async with async_playwright() as pw:
        browser=await pw.chromium.launch(channel="chrome", headless=True)
        try:
            context=await browser.new_context(locale="it-IT",timezone_id="Europe/Rome",accept_downloads=False)
            page=await context.new_page()
            try:
                response=await page.goto(url,wait_until="domcontentloaded",timeout=timeout_ms)
                await page.wait_for_timeout(700)
                base["finalUrl"]=page.url.split("?")[0].split("#")[0]
                base["navigation"]="reached" if response and response.status < 400 else "http_error"
                info=await page.evaluate("""() => {
                  const visible=e=>!!(e.offsetWidth||e.offsetHeight||e.getClientRects().length);
                  const inputs=[...document.querySelectorAll('input,select')].filter(visible);
                  const fields=inputs.map(x=>((x.name||'')+' '+(x.placeholder||'')+' '+(x.type||'')+' '+(x.getAttribute('aria-label')||'')).toLowerCase());
                  const body=(document.body?.innerText||'').slice(0,14000);
                  const actions=[...document.querySelectorAll('button,a,[role=button]')].filter(visible).map(e=>(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,90)).filter(Boolean).slice(0,80);
                  return {title:document.title,fields,body,actions};
                }""")
                fields=" ".join(info["fields"]); body=info["body"].lower()
                has_dates=bool(re.search(r"check.?in|check.?out|arrival|departure|arrivo|partenza|date",fields))
                has_guests=bool(re.search(r"guest|adult|ospit|person|occup",fields))
                has_booking_action=any(re.search(r"prenot|book|continua|continue|cerca|search|verifica disponibilit",x,re.I) for x in info["actions"])
                base["controls"]={"dates":has_dates,"guests":has_guests,"bookingAction":has_booking_action}
                base["bookingFlow"]="form_observed_not_completed" if has_booking_action and (has_dates or has_guests) else "not_verified"
                base["evidence"].append("Pagina raggiunta; controlli visibili: date=%s, ospiti=%s, azione prenotazione=%s."%(has_dates,has_guests,has_booking_action))
                if re.search(r"access denied|captcha|robot|accesso negato",body):
                    base["status"]="blocked"
                    base["evidence"].append("Il sito mostra una possibile limitazione d'accesso.")
                else:
                    base["status"]="page_observed"
                price_re=re.compile(r"(?:€\s*\d[\d.,]*|\d[\d.,]*\s*€)")
                base["observedPriceTexts"]=price_re.findall(info["body"])[:10]
                if base["observedPriceTexts"]:
                    base["evidence"].append("Importi generici visibili: NON verificati per date, ospiti, camera e condizioni.")
            except Exception as exc:
                base["status"]="error"
                base["evidence"].append("Navigazione non conclusa: "+type(exc).__name__)
            finally:
                await context.close()
        finally:
            await browser.close()
    return base

def concise_engine_fields(audit, verification):
    """Campi normalizzati da collegare alla scheda Booking engine della UI."""
    be=audit.get("bookingEngine") or {}
    return {"verificationStatus":verification.get("status","not_verified"),
            "provider":be.get("provider") or "",
            "bookingUrl":be.get("url") or "",
            "connectionType":be.get("mode") or "",
            "evidence":" | ".join(x for x in [
                be.get("evidence",""),*verification.get("evidence",[])
            ] if x)[:1600],
            "providerIdentified":be.get("status")=="provider_identified",
            "bookingOperationalVerified":False,
            "pricingVerified":False,
            "availabilityVerified":False}
