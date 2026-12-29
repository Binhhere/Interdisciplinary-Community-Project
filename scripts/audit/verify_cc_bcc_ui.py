"""Wave 2 Playwright verifier: Inline Gmail-Style CC / BCC across News, Cards, Birthday Wishes & Tickets.

Verifies BOTH raw server JSON (/api/portal/cc-bcc/:kind) AND rendered UI across
1280/1024/768/390px (light & dark):
- News (#news-compose -> #news-article)
- Appreciation Cards (#card-new inline Studio tray preserving iframe height -> #recognition)
- Birthday Wishes (#birthday-new -> #wish)
- Secret Birthday locked (#birthday-secret -> disabled picker, strips cc/bcc to [])
- Anonymous ticket CC blocked (#ticket-new report hides picker + server strips cc to [])
- 6 viewer personas: sender, recipient, CC, BCC (neutral badge only, no fellow BCC leak),
  reviewer (ILD-003 HR Manager sees full BCC), and outsider (no access to private items)
- >=44px mobile touch targets at 390px/768px, Rule 11 <select>, zero horizontal overflow.

Usage:
  python scripts/audit/verify_cc_bcc_ui.py [--shots DIR] [--widths 1280:light,1024:light,768:dark,390:dark]
"""
from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

ROOT = Path(__file__).resolve().parents[2]
FAILURES: list[str] = []


def check(cond: bool, msg: str) -> bool:
    print(("  ok   " if cond else "  FAIL ") + msg, flush=True)
    if not cond:
        FAILURES.append(msg)
    return cond


def free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def start_server(data_dir: str) -> tuple[subprocess.Popen, str]:
    port = free_port()
    env = {
        **os.environ,
        "PORT": str(port),
        "NODE_ENV": "test",
        "NEWS_DEMO_SYNC": "0",
        "RAILWAY_ENVIRONMENT_ID": "",
        "RAILWAY_PROJECT_ID": "",
        "PORTAL_HR_PASSWORD": "",
        "PORTAL_SESSION_SECRET": "wave2-cc-bcc-secret",
        "PORTAL_DEMO_AUTH": "1",
        "PORTAL_DATA_DIR": data_dir,
        "PORTAL_DISABLE_RATE_LIMIT": "1",
        "CREMA_BACKEND_URL": "http://127.0.0.1:1",
    }
    proc = subprocess.Popen(
        ["node", str(ROOT / "apps/portal/server.mjs")],
        cwd=ROOT,
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )
    base = f"http://127.0.0.1:{port}/"
    for _ in range(80):
        try:
            urlopen(base + "api/portal-auth/session", timeout=1)
            return proc, base
        except HTTPError:
            return proc, base
        except (URLError, ConnectionError, OSError):
            if proc.poll() is not None:
                err = proc.stderr.read().decode(errors="replace") if proc.stderr else ""
                raise RuntimeError(f"server exited early: {err}")
            time.sleep(0.1)
    proc.kill()
    raise RuntimeError("server did not start in time")


def install_routes(context, base: str) -> None:
    def handler(route):
        url = route.request.url
        if not url.startswith(base):
            route.fulfill(status=204, body="")
            return
        if "/api/crema/" in url:
            route.fulfill(json={"total_documents": 4, "total_chunks": 10})
            return
        route.continue_()

    context.route("**/*", handler)


def watch_errors(page, bucket: list[str], tag: str) -> None:
    page.on("pageerror", lambda e: bucket.append(f"{tag} pageerror: {e}"))
    page.on(
        "console",
        lambda m: bucket.append(f"{tag} console.{m.type}: {m.text}") if m.type == "error" else None,
    )


def login(page, base: str, uid: str, theme: str) -> None:
    page.goto(base, wait_until="domcontentloaded")
    page.wait_for_selector("#login-username", state="attached")
    has_opt = page.evaluate("id => [...document.querySelectorAll('#login-username option')].some(o => o.value === id)", uid)
    if has_opt:
        page.select_option("#login-username", uid)
        page.evaluate("document.querySelector('#login-form').requestSubmit()")
        page.wait_for_function("id => state.userId === id", arg=uid, timeout=10000)
    else:
        # Personas outside the demo picker sign in through the local demo session endpoint.
        response = page.request.post(base + "api/portal-auth/session", data={"userId": uid})
        if not response.ok:
            raise AssertionError(f"could not establish demo session for {uid}: {response.status}")
        page.reload(wait_until="domcontentloaded")
        page.wait_for_function("id => state.userId === id", arg=uid, timeout=10000)
    for _ in range(60):
        sess = page.evaluate("""async () => {
            const r = await fetch('/api/portal-auth/session', {credentials: 'same-origin'});
            return r.ok ? r.json().catch(() => null) : null;
        }""")
        if sess and sess.get("authenticated") and sess.get("userId") == uid:
            break
        time.sleep(0.1)
    else:
        raise AssertionError(f"server session not established for {uid}")
    page.evaluate("t => { Settings.data.theme = t; Settings.save(); Settings.applyTheme(); }", theme)


def go(page, route: str, param=None) -> None:
    page.evaluate("([r, p]) => go(r, p)", [route, param])
    page.wait_for_function("r => document.querySelector('#page')?.dataset.route === r", arg=route)


def check_overflow(page, label: str) -> None:
    res = page.evaluate("() => ({sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth})")
    check(
        res["sw"] <= res["cw"] + 1,
        f"{label}: zero horizontal overflow (scrollWidth {res['sw']} <= clientWidth {res['cw']})",
    )


SELECT_JS = """() => [...document.querySelectorAll('#app select, #content-scroll select')]
  .filter(e => e.offsetWidth && e.offsetHeight).map(e => {
    const s = getComputedStyle(e);
    return {
      id: e.id || e.name || e.className,
      pt: s.paddingTop, pb: s.paddingBottom, bg: s.backgroundImage,
      minH: s.minHeight, lh: s.lineHeight,
      bt: s.borderTopWidth, bb: s.borderBottomWidth
    };
  })"""


def check_selects(page, label: str) -> None:
    items = page.evaluate(SELECT_JS)
    bad = []
    px = lambda v: float(str(v or "0").replace("px", "") or 0)
    for it in items:
        pt, pb = px(it["pt"]), px(it["pb"])
        lh = px(it["lh"]) if re.match(r"^[\d.]+px$", it["lh"] or "") else None
        reasons = []
        if abs(pt - pb) > 0.5:
            reasons.append(f"padding {it['pt']}/{it['pb']}")
        if it["bg"] not in ("none", ""):
            reasons.append("background-image")
        if lh is None or not (19 <= lh <= 23):
            reasons.append(f"line-height {it['lh']}")
        if it["minH"] not in ("0px", "auto"):
            cap = pt + pb + (lh or 22) + px(it["bt"]) + px(it["bb"]) + 1
            if px(it["minH"]) > cap:
                reasons.append(f"min-height {it['minH']}")
        if reasons:
            bad.append(f"{it['id']}: {', '.join(reasons)}")
    check(not bad, f"{label}: <select> Rule 11 ({len(items)} visible) {bad or ''}")


def check_touch_targets(page, selectors: list[str], label: str) -> None:
    too_small = []
    checked = 0
    for sel in selectors:
        boxes = page.locator(sel + ":visible").evaluate_all("""els => els.map(el => {
            const r = el.getBoundingClientRect();
            return {w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10,
                    tag: el.tagName, act: el.dataset.action || el.id || el.className};
        })""")
        for b in boxes:
            checked += 1
            if min(b["w"], b["h"]) < 43.5:
                too_small.append(f"{sel}({b['act']}): {b['w']}x{b['h']}")
    check(
        checked > 0 and not too_small,
        f"{label}: >=44px touch targets ({checked} checked) {too_small[:6] or ''}",
    )


def pick_cc_bcc(page, cc_ids: list[str], bcc_ids: list[str]) -> None:
    picker = page.locator("[data-cc-bcc-picker]").first
    expect(picker).to_be_visible()
    for uid in cc_ids:
        picker.locator('[data-cc-bcc-select="cc"]').select_option(uid)
        picker.locator('[data-action="cc-bcc-add"][data-group="cc"]').click()
    for uid in bcc_ids:
        picker.locator('[data-cc-bcc-select="bcc"]').select_option(uid)
        picker.locator('[data-action="cc-bcc-add"][data-group="bcc"]').click()


def shot(page, shots: Path | None, name: str) -> None:
    if shots:
        p = shots / name
        page.screenshot(path=str(p), full_page=False)
        print(f"  shot {p}", flush=True)


def verify_raw_cc_bcc_projection(browser, base: str, tag: str) -> None:
    """Verify 6-persona raw JSON projection on /api/portal/cc-bcc/{news,cards,wishes} + anonymous ticket CC strip."""
    sessions = {}
    for uid in ("ILD-001", "ILD-002", "ILD-003", "ILD-004", "ILD-006", "ILD-007", "ILD-008"):
        ctx = browser.new_context()
        r = ctx.request.post(
            base + "api/portal-auth/session",
            data=json.dumps({"userId": uid}),
            headers={"Content-Type": "application/json"},
        )
        assert r.status == 200, f"API login failed for {uid}"
        sessions[uid] = ctx

    try:
        # 1. Private Appreciation Card: sender=ILD-001, recipient=ILD-007, cc=[ILD-006], bcc=[ILD-002, ILD-003]
        card_create = sessions["ILD-001"].request.post(
            base + "api/portal/cc-bcc/cards",
            data=json.dumps({
                "recipient": "ILD-007",
                "visibility": "private",
                "message": "QA W2 private card CC/BCC test",
                "cc": ["ILD-006"],
                "bcc": ["ILD-002", "ILD-003"],
            }),
            headers={"Content-Type": "application/json"},
        )
        check(card_create.status == 201, f"{tag}: POST /api/portal/cc-bcc/cards -> {card_create.status}")
        card_id = card_create.json()["id"]

        def fetch_item(uid: str, kind: str, item_id: str):
            resp = sessions[uid].request.get(base + f"api/portal/cc-bcc/{kind}")
            assert resp.status == 200
            items = resp.json()
            return next((x for x in items if x.get("id") == item_id), None)

        c_sender = fetch_item("ILD-001", "cards", card_id)
        c_recip = fetch_item("ILD-007", "cards", card_id)
        c_cc = fetch_item("ILD-006", "cards", card_id)
        c_bcc = fetch_item("ILD-002", "cards", card_id)
        c_rev = fetch_item("ILD-003", "cards", card_id)
        c_out = fetch_item("ILD-008", "cards", card_id)

        check(c_sender is not None and sorted(c_sender.get("bcc", [])) == ["ILD-002", "ILD-003"], f"{tag}: card raw JSON sender sees full BCC")
        check(c_recip is not None and "bcc" not in c_recip and c_recip.get("viewerIsBcc") is False, f"{tag}: card raw JSON recipient has NO bcc field")
        check(c_cc is not None and "bcc" not in c_cc and c_cc.get("viewerIsBcc") is False, f"{tag}: card raw JSON CC has NO bcc field")
        check(
            c_bcc is not None and "bcc" not in c_bcc and c_bcc.get("viewerIsBcc") is True and "ILD-003" not in json.dumps(c_bcc),
            f"{tag}: card raw JSON BCC sees viewerIsBcc=True & ZERO fellow BCC leak",
        )
        check(c_rev is not None and sorted(c_rev.get("bcc", [])) == ["ILD-002", "ILD-003"], f"{tag}: card raw JSON reviewer (ILD-003) sees full BCC")
        check(c_out is None, f"{tag}: card raw JSON outsider (ILD-008) cannot see private card")

        # 2. Normal Birthday Wish vs Secret Birthday Wish
        wish_create = sessions["ILD-001"].request.post(
            base + "api/portal/cc-bcc/wishes",
            data=json.dumps({
                "recipient": "ILD-007",
                "secret": False,
                "message": "QA W2 normal birthday wish",
                "cc": ["ILD-006"],
                "bcc": ["ILD-002", "ILD-003"],
            }),
            headers={"Content-Type": "application/json"},
        )
        check(wish_create.status == 201, f"{tag}: POST /api/portal/cc-bcc/wishes (normal) -> {wish_create.status}")
        w_id = wish_create.json()["id"]
        w_bcc = fetch_item("ILD-002", "wishes", w_id)
        w_recip = fetch_item("ILD-007", "wishes", w_id)
        w_out = fetch_item("ILD-008", "wishes", w_id)
        check(w_bcc is not None and "bcc" not in w_bcc and w_bcc.get("viewerIsBcc") is True, f"{tag}: wish raw JSON BCC stripped + viewerIsBcc=True")
        check(w_recip is not None and "bcc" not in w_recip and w_recip.get("viewerIsBcc") is False, f"{tag}: wish raw JSON recipient has NO bcc")
        check(w_out is None, f"{tag}: wish raw JSON outsider (ILD-008) cannot see private wish")

        secret_create = sessions["ILD-001"].request.post(
            base + "api/portal/cc-bcc/wishes",
            data=json.dumps({
                "recipient": "SECRET_SLOT",
                "secret": True,
                "message": "QA W2 secret birthday wish",
                "cc": ["ILD-006"],
                "bcc": ["ILD-002"],
            }),
            headers={"Content-Type": "application/json"},
        )
        check(secret_create.status == 201, f"{tag}: POST /api/portal/cc-bcc/wishes (secret) -> {secret_create.status}")
        sec_w = secret_create.json()
        check(sec_w.get("cc") == [] and sec_w.get("bcc") == [], f"{tag}: secret wish strips cc & bcc to [] on server")
        check(fetch_item("ILD-006", "wishes", sec_w["id"]) is None, f"{tag}: secret wish hidden from attempted CC user")

        # 3. News CC/BCC raw JSON projection
        news_create = sessions["ILD-003"].request.post(
            base + "api/portal/cc-bcc/news",
            data=json.dumps({
                "title": "QA W2 News CC/BCC",
                "visibility": "public",
                "cc": ["ILD-006"],
                "bcc": ["ILD-002", "ILD-004"],
            }),
            headers={"Content-Type": "application/json"},
        )
        check(news_create.status == 201, f"{tag}: POST /api/portal/cc-bcc/news -> {news_create.status}")
        n_id = news_create.json()["id"]
        n_bcc = fetch_item("ILD-002", "news", n_id)
        n_cc = fetch_item("ILD-006", "news", n_id)
        n_rev = fetch_item("ILD-003", "news", n_id)
        check(n_bcc is not None and "bcc" not in n_bcc and n_bcc.get("viewerIsBcc") is True and "ILD-004" not in json.dumps(n_bcc), f"{tag}: news raw JSON BCC sees viewerIsBcc=True & no fellow BCC")
        check(n_cc is not None and "bcc" not in n_cc and n_cc.get("viewerIsBcc") is False, f"{tag}: news raw JSON CC has NO bcc field")
        check(n_rev is not None and sorted(n_rev.get("bcc", [])) == ["ILD-002", "ILD-004"], f"{tag}: news raw JSON sender/reviewer sees full BCC")

        # 4. Anonymous ticket CC blocked even when enableTicketCc is ON
        sessions["ILD-008"].request.patch(
            base + "api/portal/admin/config",
            data=json.dumps({"features": {"enableTicketCc": True}}),
            headers={"Content-Type": "application/json"},
        )
        anon_t = sessions["ILD-001"].request.post(
            base + "api/portal/tickets",
            data=json.dumps({
                "title": "Phiếu ẩn danh thử gài CC",
                "body": "Kiểm tra hệ thống chặn CC khi gửi ẩn danh.",
                "ticketType": "report",
                "serviceType": "report",
                "anonymous": True,
                "cc": ["ILD-006"],
            }),
            headers={"Content-Type": "application/json"},
        )
        if not check(anon_t.status == 201, f"{tag}: anonymous ticket created ({anon_t.status})"):
            return
        code = anon_t.json()["code"]
        hr_ticket = sessions["ILD-003"].request.get(base + f"api/portal/tickets/{code}")
        check(hr_ticket.ok and hr_ticket.json().get("cc") == [], f"{tag}: anonymous ticket strips cc=[] on server")
    finally:
        for ctx in sessions.values():
            ctx.close()


def run_pass(browser, width: int, theme: str, shots: Path | None, run_raw_api: bool) -> None:
    print(f"\n=== CC/BCC UI + Privacy Pass {width}px theme={theme} ===", flush=True)
    data_dir = tempfile.mkdtemp(prefix="ild-w2-ccbcc-")
    proc, base = start_server(data_dir)
    errors: list[str] = []
    mobile = width <= 768
    tag = f"{width}/{theme}"
    ctx_args = dict(
        viewport={"width": width, "height": 844 if mobile else 900},
        has_touch=mobile,
        reduced_motion="reduce",
        color_scheme=theme,
    )
    try:
        if run_raw_api:
            verify_raw_cc_bcc_projection(browser, base, tag)

        # ---------- 1. News compose & article detail CC/BCC (sender=ILD-003 HR Manager) ----------
        ctx_m = browser.new_context(**ctx_args)
        install_routes(ctx_m, base)
        pm = ctx_m.new_page()
        pm.set_default_timeout(9000)
        watch_errors(pm, errors, f"{tag} ILD-003")
        login(pm, base, "ILD-003", theme)
        go(pm, "news-compose")
        expect(pm.locator("#compose-news-form [data-cc-bcc-picker]")).to_be_visible()
        pick_cc_bcc(pm, ["ILD-006"], ["ILD-002", "ILD-004"])
        check_overflow(pm, f"{tag} #news-compose CC/BCC")
        check_selects(pm, f"{tag} #news-compose CC/BCC")
        if mobile:
            check_touch_targets(
                pm,
                ['[data-cc-bcc-select="cc"]', '[data-action="cc-bcc-add"]', '.cc-bcc-chip-remove'],
                f"{tag} #news-compose CC/BCC picker",
            )
        if width in (1280, 390):
            shot(pm, shots, f"w2_cc_bcc_news_compose_{width}_{theme}.png")

        # Fill and submit news article
        pm.fill("#news-title", f"Bản tin kiểm thử CC/BCC {width}")
        pm.fill("#news-lead", "Tóm tắt bản tin kiểm thử đồng nhận CC/BCC.")
        pm.fill("#news-body1", "Nội dung chi tiết xác nhận tính năng CC và BCC hoạt động chuẩn bảo mật.")
        cat_sel = pm.locator("#news-category")
        first_cat = cat_sel.evaluate("s => [...s.options].find(o => o.value && !o.disabled)?.value || ''")
        if first_cat:
            cat_sel.select_option(first_cat)
        with pm.expect_response(lambda r: "/api/portal/cc-bcc/news" in r.url and r.request.method == "POST") as news_cc_res:
            pm.locator('button[form="compose-news-form"][type="submit"], #compose-news-form button[type="submit"]').first.click()
        check(news_cc_res.value.status in (200, 201), f"{tag}: news submit persisted CC/BCC -> {news_cc_res.value.status}")
        pm.wait_for_function("() => document.querySelector('#page')?.dataset.route === 'news-article'", timeout=12000)
        expect(pm.locator("#page")).to_contain_text("Nguyễn Minh Hoàng")
        check_overflow(pm, f"{tag} #news-article CC/BCC")
        ctx_m.close()

        # ---------- 2. Appreciation Cards (#card-new inline tray preserving iframe height) + Birthday Wishes + Secret Birthday ----------
        ctx_e = browser.new_context(**ctx_args)
        install_routes(ctx_e, base)
        pe = ctx_e.new_page()
        pe.set_default_timeout(9000)
        watch_errors(pe, errors, f"{tag} ILD-001")
        login(pe, base, "ILD-001", theme)

        # Card Studio inline tray (recipient=ILD-007 so ILD-002/003/006 are available in CC/BCC)
        pe.evaluate("() => openCardForm('ILD-007')")
        pe.wait_for_function("() => document.querySelector('#page')?.dataset.route === 'card-new'")
        tray_toggle = pe.locator('[data-cc-bcc-tray-toggle="card-ccbcc-tray"]').first
        check(tray_toggle.count() == 1, f"{tag}: #card-new has CC/BCC tray toggle")
        if not mobile:
            frame = pe.locator("#ild-canva-iframe")
            expect(frame).to_be_visible()
            box_before = frame.bounding_box()
            if tray_toggle.count():
                tray_toggle.click()
                expect(pe.locator("#card-ccbcc-tray [data-cc-bcc-picker]")).to_be_visible()
                check(pe.evaluate("!!state.modal") is False, f"{tag}: card CC/BCC tray is inline (no modal)")
                pick_cc_bcc(pe, ["ILD-006"], ["ILD-002", "ILD-003"])
                box_after = frame.bounding_box()
                check(
                    box_before is not None and box_after is not None and box_after["height"] >= max(240, box_before["height"] * 0.55),
                    f"{tag}: Studio iframe height preserved (before={box_before and round(box_before['height'])}px, after={box_after and round(box_after['height'])}px)",
                )
                if width == 1280:
                    shot(pe, shots, f"w2_cc_bcc_card_tray_{width}_{theme}.png")
        else:
            if tray_toggle.count():
                check_touch_targets(pe, ['[data-cc-bcc-tray-toggle="card-ccbcc-tray"]'], f"{tag} mobile card tray toggle")
                tray_toggle.click()
            expect(pe.locator("#card-form [data-cc-bcc-picker]")).to_be_visible()
            pick_cc_bcc(pe, ["ILD-006"], ["ILD-002", "ILD-003"])
            check_touch_targets(pe, ['[data-cc-bcc-select="cc"]', '[data-action="cc-bcc-add"]', '.cc-bcc-chip-remove'], f"{tag} mobile card CC/BCC")
        check_overflow(pe, f"{tag} #card-new CC/BCC")
        check_selects(pe, f"{tag} #card-new CC/BCC")

        # Birthday Wish (#birthday-new)
        go(pe, "birthday-new")
        if not pe.locator("#birthday-form [data-cc-bcc-picker]:visible").count():
            tray_b = pe.locator('[data-cc-bcc-tray-toggle="birthday-ccbcc-tray"]').first
            if tray_b.count():
                tray_b.click()
        expect(pe.locator("#birthday-form [data-cc-bcc-picker]").first).to_be_visible()
        check_overflow(pe, f"{tag} #birthday-new CC/BCC")
        check_selects(pe, f"{tag} #birthday-new CC/BCC")

        # Secret Birthday (#birthday-secret) MUST lock/disable CC/BCC
        go(pe, "birthday-secret")
        sec_picker = pe.locator('#birthday-secret-cc-bcc-section [data-cc-bcc-picker], #birthday-secret-form [data-cc-bcc-picker]').first
        check(
            sec_picker.count() == 1 and sec_picker.evaluate("el => (el.dataset.disabled === 'true' || el.classList.contains('is-disabled')) && !el.querySelector('select')"),
            f"{tag}: #birthday-secret locks CC/BCC picker (disabled, zero active select)",
        )
        check_overflow(pe, f"{tag} #birthday-secret")

        # Anonymous ticket (#ticket-new report) MUST hide CC picker
        pe.evaluate("() => { db.systemConfig.features.enableTicketCc = true; if (state.serverState?.systemConfig?.features) state.serverState.systemConfig.features.enableTicketCc = true; }")
        go(pe, "ticket-new")
        pe.locator('[data-action="select-ticket-type"][data-type="report"]').click()
        check(
            pe.locator('#ticket-cc-section [data-cc-bcc-select]').count() == 0,
            f"{tag}: #ticket-new anonymous report blocks CC picker",
        )
        check_overflow(pe, f"{tag} #ticket-new report")

        # ---------- 3. Rendered UI 6-persona privacy check on seeded private card C-SRV-001 ----------
        # C-SRV-001: sender=ILD-001, recipient=ILD-007, cc=[ILD-006], bcc=[ILD-003, ILD-002], outsider=ILD-008
        if run_raw_api:
            persona_checks = [
                ("ILD-001", "sent", "sender", True, True, False),
                ("ILD-007", "mine", "recipient", True, False, False),
                ("ILD-006", "mine", "cc", True, False, False),
                ("ILD-002", "mine", "bcc", True, False, True),
                ("ILD-003", "mine", "reviewer", True, True, False),
                ("ILD-008", "mine", "outsider", False, False, False),
            ]
        else:
            persona_checks = [
                ("ILD-002", "mine", "bcc", True, False, True),
            ]

        for uid, rec_tab, role_label, should_see_card, should_see_full_bcc, should_see_neutral_bcc in persona_checks:
            ctx_p = browser.new_context(**ctx_args)
            install_routes(ctx_p, base)
            pp = ctx_p.new_page()
            pp.set_default_timeout(9000)
            watch_errors(pp, errors, f"{tag} {uid} ({role_label})")
            login(pp, base, uid, theme)
            go(pp, "recognition")
            pp.wait_for_function("() => Boolean(state.serverState?.ccBccItems?.cards)", timeout=6000)
            pp.locator(f'[data-action="recognition-tab"][data-tab="{rec_tab}"]').first.click()
            card_loc = pp.locator('article[data-card="C-SRV-001"], #card-C-SRV-001').first
            if not should_see_card:
                check(card_loc.count() == 0, f"{tag}: UI {role_label} ({uid}) does NOT see private C-SRV-001")
            else:
                expect(card_loc).to_be_visible()
                # If recipient card is frosted, reveal it to inspect metadata
                reveal = card_loc.locator('[data-action="reveal-card"]')
                if reveal.count() and reveal.is_visible():
                    reveal.click()
                meta = card_loc.locator("[data-cc-bcc-meta]")
                expect(meta).to_be_visible()
                expect(meta.locator('[data-cc-meta="cc"]')).to_be_visible()
                full_bcc_loc = meta.locator('[data-cc-meta="bcc-list"]')
                neutral_bcc_loc = meta.locator('[data-cc-meta="viewer-bcc"]')
                if should_see_full_bcc:
                    check(full_bcc_loc.count() == 1, f"{tag}: UI {role_label} ({uid}) sees full BCC list on C-SRV-001")
                    txt = full_bcc_loc.inner_text()
                    check("Chị B" in txt and "Chị C" in txt, f"{tag}: UI {role_label} ({uid}) full BCC includes Chị B & Chị C")
                elif should_see_neutral_bcc:
                    check(full_bcc_loc.count() == 0, f"{tag}: UI BCC ({uid}) has NO full BCC list")
                    check(neutral_bcc_loc.count() == 1, f"{tag}: UI BCC ({uid}) sees neutral BCC badge")
                    card_txt = card_loc.inner_text()
                    check("Chị C" not in card_txt and "ILD-003" not in card_txt, f"{tag}: UI BCC ({uid}) does NOT leak fellow BCC Chị C")
                else:
                    check(full_bcc_loc.count() == 0 and neutral_bcc_loc.count() == 0, f"{tag}: UI {role_label} ({uid}) sees ZERO BCC metadata")
                    card_txt = card_loc.inner_text()
                    check("Chị B" not in card_txt and "Chị C" not in card_txt, f"{tag}: UI {role_label} ({uid}) does NOT leak any BCC name")
                check_overflow(pp, f"{tag} {uid} #recognition {rec_tab}")
            ctx_p.close()

        # Also check seeded Birthday Wish W-SRV-001 detail (#wish/W-SRV-001) renders CC/BCC meta cleanly
        go(pe, "wish", "W-SRV-001")
        expect(pe.locator("#page [data-cc-bcc-meta]")).to_be_visible()
        check(
            pe.locator('#page [data-cc-meta="bcc-list"]').count() == 0 and pe.locator('#page [data-cc-meta="viewer-bcc"]').count() == 0,
            f"{tag}: #wish/W-SRV-001 recipient (ILD-001) sees CC but ZERO BCC metadata",
        )
        check_overflow(pe, f"{tag} #wish/W-SRV-001")

        ctx_e.close()
    except Exception as exc:  # noqa: BLE001
        FAILURES.append(f"{tag}: flow aborted: {type(exc).__name__}: {str(exc).splitlines()[0][:300]}")
        print(f"  FAIL flow aborted: {exc}", flush=True)
    finally:
        proc.kill()
        proc.wait(timeout=5)
        shutil.rmtree(data_dir, ignore_errors=True)
    check(not errors, f"{tag}: zero console/page errors {errors[:6] or ''}")


def main() -> int:
    cli = argparse.ArgumentParser()
    cli.add_argument("--shots", default="")
    cli.add_argument("--widths", default="1280:light,1024:light,768:dark,390:dark")
    args = cli.parse_args()
    shots = Path(args.shots) if args.shots else None
    if shots:
        shots.mkdir(parents=True, exist_ok=True)
    specs = [s.strip() for s in args.widths.split(",") if s.strip()]
    with sync_playwright() as api:
        try:
            browser = api.chromium.launch(channel="chrome")
        except Exception:  # noqa: BLE001
            browser = api.chromium.launch()
        try:
            for idx, spec in enumerate(specs):
                w_str, _, theme = spec.partition(":")
                run_pass(browser, int(w_str), theme or "light", shots, run_raw_api=(idx == 0))
        finally:
            browser.close()
    print("\n==== Wave 2 CC/BCC Privacy & UI Verification ====")
    if FAILURES:
        print(f"  {len(FAILURES)} FAILURE(S):")
        for f in FAILURES:
            print("   -", f)
        return 1
    print("  ALL CHECKS PASSED")
    return 0


if __name__ == "__main__":
    sys.exit(main())
