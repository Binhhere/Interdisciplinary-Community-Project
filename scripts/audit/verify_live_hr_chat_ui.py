"""Wave 2 Playwright verifier: Live HR Chat -> Escalation -> Server-Persisted Ticket Lifecycle.

Tests 2-account + full-reload end-to-end Shopee-style HR chat -> escalate to #HR-XXXX ->
server-persisted Ticket lifecycle (assign, status, pause/resume, reply, closure request,
owner-only CSAT 1..5, HR 403 on CSAT, anonymous lookup-code restrictions) across
1280/1024/768/390px (light & dark), >=44px mobile touch targets, Rule 11 <select>,
and zero horizontal overflow.

Usage:
  python scripts/audit/verify_live_hr_chat_ui.py [--shots DIR] [--widths 1280:light,1024:light,768:dark,390:dark]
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
PRIVATE_PRE = "[RIENG-TU-PRE-W2] Câu hỏi cá nhân trước khi gọi HR"
HANDOFF_Q = "Kiểm tra phụ cấp độc hại tháng 11 của tôi chưa hiện trên bảng lương"
FOLLOW_UP = "Em gửi thêm xác nhận bảng công tháng 11 đã ký duyệt."
HR_CHAT_REPLY = "HR-W2-CHAT: Phòng Nhân sự đã tiếp nhận, sẽ lập phiếu xử lý ngay."
TICKET_HR_REPLY = "HR-W2-TICKET: Đã đối chiếu bảng công và cập nhật phụ cấp tháng 11."
CSAT_COMMENT = "HR phản hồi rõ ràng, đồng bộ trạng thái đầy đủ."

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
        "PORTAL_SESSION_SECRET": "wave2-hr-ticket-secret",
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


def install_crema_mock(context, base: str) -> None:
    def handler(route):
        req = route.request
        url = req.url
        if not url.startswith(base):
            route.fulfill(status=204, body="")
            return
        path = "/" + url[len(base):].split("?")[0]
        if not path.startswith("/api/crema/"):
            route.continue_()
            return
        tail = path[len("/api/crema/"):]
        if tail in ("chat", "ask"):
            try:
                body = json.loads(req.post_data or "{}")
            except ValueError:
                body = {}
            q = str(body.get("query", ""))
            if "RIENG-TU-PRE-W2" in q:
                route.fulfill(json={
                    "status": "ANSWERED",
                    "answer": "Trả lời giả lập cho câu hỏi riêng tư trước khi gọi HR.",
                    "citations": [],
                    "handoff_recommended": False,
                })
            else:
                route.fulfill(json={
                    "status": "NEEDS_HR_TICKET",
                    "answer": "Hồ sơ cá nhân cần Phòng Nhân sự kiểm tra trực tiếp.",
                    "citations": [],
                    "handoff_recommended": True,
                })
            return
        route.fulfill(json={"total_documents": 4, "total_chunks": 10, "active_provider": "gemini"})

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
    page.select_option("#login-username", uid)
    page.evaluate("document.querySelector('#login-form').requestSubmit()")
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
        f"{label}: >=44px touch targets ({checked} checked) {too_small[:5] or ''}",
    )


def wait_server_ticket(ctx, base: str, code_or_id: str, predicate, desc: str, lookup: str = "") -> dict:
    url = base + f"api/portal/tickets/{code_or_id}" + (f"?lookup={lookup}" if lookup else "")
    last = None
    for _ in range(40):
        resp = ctx.request.get(url)
        if resp.status == 200:
            last = resp.json()
            if predicate(last):
                return last
        time.sleep(0.1)
    raise AssertionError(f"Server ticket {code_or_id} did not satisfy [{desc}]; last={last}")


def shot(page, shots: Path | None, name: str) -> None:
    if shots:
        p = shots / name
        page.screenshot(path=str(p), full_page=False)
        print(f"  shot {p}", flush=True)


def run_pass(browser, width: int, theme: str, shots: Path | None, check_anon: bool) -> None:
    print(f"\n=== Live HR Chat + Ticket Sync Pass {width}px theme={theme} ===", flush=True)
    data_dir = tempfile.mkdtemp(prefix="ild-w2-hr-ticket-")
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
        ctx_e = browser.new_context(**ctx_args)
        ctx_h = browser.new_context(**ctx_args)
        install_crema_mock(ctx_e, base)
        install_crema_mock(ctx_h, base)

        pe = ctx_e.new_page()
        ph = ctx_h.new_page()
        pe.set_default_timeout(9000)
        ph.set_default_timeout(9000)
        watch_errors(pe, errors, f"{tag} ILD-001")
        watch_errors(ph, errors, f"{tag} ILD-002")

        # 1. Engineer ILD-001 starts Live HR Chat from Crema
        login(pe, base, "ILD-001", theme)
        go(pe, "chatbot")
        pe.fill("#crema-input", PRIVATE_PRE)
        pe.locator("#crema-form button[type=submit]").click()
        expect(pe.get_by_text("Trả lời giả lập cho câu hỏi riêng tư", exact=False)).to_be_visible()

        pe.fill("#crema-input", HANDOFF_Q)
        pe.locator("#crema-form button[type=submit]").click()
        expect(pe.locator(".assistant-msg").last.locator("[data-action=start-hr-chat]")).to_be_visible()

        with pe.expect_response(lambda r: r.url.endswith("/api/portal/hr-chat/start")) as start_res:
            pe.locator(".assistant-msg").last.locator("[data-action=start-hr-chat]").click()
        check(start_res.value.status in (200, 201), f"{tag}: POST /api/portal/hr-chat/start -> {start_res.value.status}")
        chat_id = start_res.value.json().get("id")
        check(bool(chat_id), f"{tag}: live HR chat id={chat_id}")

        with pe.expect_response(lambda r: f"/api/portal/hr-chat/{chat_id}/message" in r.url):
            pe.fill("#crema-input", FOLLOW_UP)
            pe.locator("#crema-form button[type=submit]").click()
        check_overflow(pe, f"{tag} ILD-001 #chatbot live HR")

        # 2. HR Handler ILD-002 replies & escalates to #HR-XXXX
        login(ph, base, "ILD-002", theme)
        go(ph, "tickets")
        with ph.expect_response(lambda r: r.url.endswith("/api/portal/hr-chat") and r.request.method == "GET"):
            ph.locator("[data-action=set-tickets-workspace-tab][data-tab=hr-chat]").first.click()
        row = ph.locator(f".hr-inbox-row[data-id='{chat_id}']")
        expect(row).to_be_visible()
        row.click()
        expect(ph.locator("#hr-inbox-messages")).to_contain_text(HANDOFF_Q)
        check(PRIVATE_PRE not in ph.locator("body").inner_text(), f"{tag}: pre-handoff private question hidden from HR")
        if mobile:
            check_touch_targets(
                ph,
                ["[data-action=hr-inbox-mobile-back]", "[data-action=escalate-hr-chat]", "#hr-inbox-reply-form button[type=submit]"],
                f"{tag} HR inbox thread",
            )

        with ph.expect_response(lambda r: r.url.endswith(f"/api/portal/hr-chat/{chat_id}/message")):
            ph.fill("#hr-inbox-reply-input", HR_CHAT_REPLY)
            ph.locator("#hr-inbox-reply-form button[type=submit]").click()
        expect(ph.locator(".hr-inbox-msg.is-hr", has_text=HR_CHAT_REPLY)).to_be_visible()
        check_overflow(ph, f"{tag} ILD-002 HR inbox")

        with ph.expect_response(lambda r: r.url.endswith(f"/api/portal/hr-chat/{chat_id}/escalate")) as esc_res:
            ph.locator("[data-action=escalate-hr-chat]").click()
        esc_data = esc_res.value.json() if esc_res.value.ok else {}
        ticket_obj = esc_data.get("ticket") or {}
        ticket_code = ticket_obj.get("code") or (esc_data.get("session") or {}).get("linkedTicketCode") or ""
        ticket_id = ticket_obj.get("id") or ""
        check(
            esc_res.value.status in (200, 201) and bool(re.fullmatch(r"HR-\d{4}", ticket_code)),
            f"{tag}: escalated {chat_id} -> #{ticket_code} (id={ticket_id})",
        )
        if width in (1280, 390):
            shot(ph, shots, f"w2_hr_inbox_escalated_{width}_{theme}.png")

        # Open linked ticket on HR page
        ph.locator(f".hr-inbox-thread-actions [data-action=open-linked-ticket][data-code='{ticket_code}']").click()
        ph.wait_for_function("() => document.querySelector('#page')?.dataset.route === 'ticket'")
        expect(ph.locator("#page")).to_contain_text(ticket_code)
        check_overflow(ph, f"{tag} ILD-002 escalated ticket detail")
        check_selects(ph, f"{tag} ILD-002 escalated ticket detail")

        # 3. Server-persisted Ticket Lifecycle (assign -> progress -> pause -> reload both -> resume -> reply -> close request)
        # Re-assign via UI to ILD-003, then back to ILD-002
        ph.locator("#assign-person").select_option("ILD-003")
        with ph.expect_response(lambda r: "/api/portal/tickets/" in r.url and r.request.method == "PATCH") as r_asgn1:
            ph.locator("[data-action=assign-ticket]").click()
        check(r_asgn1.value.status == 200, f"{tag}: PATCH assign ILD-003 -> {r_asgn1.value.status}")
        srv_t = wait_server_ticket(ctx_h, base, ticket_code, lambda t: t.get("assignee") == "ILD-003", "assignee=ILD-003")
        check(srv_t.get("assignee") == "ILD-003", f"{tag}: assign persisted to server (ILD-003)")
        expect(ph.locator("#assign-person")).to_have_value("ILD-003")

        ph.locator("#assign-person").select_option("ILD-002")
        with ph.expect_response(lambda r: "/api/portal/tickets/" in r.url and r.request.method == "PATCH") as r_asgn2:
            ph.locator("[data-action=assign-ticket]").click()
        check(r_asgn2.value.status == 200, f"{tag}: PATCH assign ILD-002 -> {r_asgn2.value.status}")
        srv_t = wait_server_ticket(ctx_h, base, ticket_code, lambda t: t.get("assignee") == "ILD-002", "assignee=ILD-002")
        check(srv_t.get("assignee") == "ILD-002", f"{tag}: re-assign persisted to server (ILD-002)")
        expect(ph.locator("#assign-person")).to_have_value("ILD-002")

        # Start processing -> progress
        start_btn = ph.locator("[data-action=ticket-state][data-status=progress]")
        if start_btn.count():
            with ph.expect_response(lambda r: "/api/portal/tickets/" in r.url and r.request.method == "PATCH") as r_prog:
                start_btn.first.click()
            check(r_prog.value.status == 200, f"{tag}: PATCH status=progress -> {r_prog.value.status}")
            srv_t = wait_server_ticket(ctx_h, base, ticket_code, lambda t: t.get("status") == "progress", "status=progress")
            check(srv_t.get("status") == "progress", f"{tag}: status=progress persisted on server")
            expect(ph.locator("[data-action=pause-sla]")).to_be_visible()

        # Pause SLA -> waiting + slaPaused=True
        with ph.expect_response(lambda r: "/api/portal/tickets/" in r.url and r.request.method == "PATCH") as r_pause:
            ph.locator("[data-action=pause-sla]").first.click()
        check(r_pause.value.status == 200, f"{tag}: PATCH pause-sla -> {r_pause.value.status}")
        srv_t = wait_server_ticket(
            ctx_h, base, ticket_code,
            lambda t: t.get("status") == "waiting" and bool(t.get("slaPaused")),
            "status=waiting & slaPaused=True",
        )
        check(srv_t.get("status") == "waiting" and srv_t.get("slaPaused") is True, f"{tag}: pause-sla persisted (waiting)")
        expect(ph.locator("[data-action=resume-sla]")).to_be_visible()

        # Full reload on HR page -> stays waiting
        ph.reload(wait_until="domcontentloaded")
        ph.wait_for_function("id => state.userId === id", arg="ILD-002")
        ph.wait_for_function("() => document.querySelector('#page')?.dataset.route === 'ticket'")
        expect(ph.locator("[data-action=resume-sla]")).to_be_visible()

        # Full reload on Engineer page (2nd account!) -> sees escalated ticket in waiting state
        pe.reload(wait_until="domcontentloaded")
        pe.wait_for_function("id => state.userId === id", arg="ILD-001")
        go(pe, "tickets")
        expect(pe.locator("#page")).to_contain_text(ticket_code)
        pe.locator(f"[data-action=open-ticket]:has-text('{ticket_code}')").first.click()
        pe.wait_for_function("() => document.querySelector('#page')?.dataset.route === 'ticket'")
        expect(pe.locator("#page")).to_contain_text(ticket_code)
        check_overflow(pe, f"{tag} ILD-001 escalated ticket view")

        # Resume SLA on HR page -> progress + slaPaused=False (wait for DOM re-render to settle!)
        with ph.expect_response(lambda r: "/api/portal/tickets/" in r.url and r.request.method == "PATCH") as r_resume:
            ph.locator("[data-action=resume-sla]").first.click()
        check(r_resume.value.status == 200, f"{tag}: PATCH resume-sla -> {r_resume.value.status}")
        srv_t = wait_server_ticket(
            ctx_h, base, ticket_code,
            lambda t: t.get("status") == "progress" and not t.get("slaPaused"),
            "status=progress & slaPaused=False",
        )
        check(srv_t.get("status") == "progress" and not srv_t.get("slaPaused"), f"{tag}: resume-sla persisted (progress)")
        expect(ph.locator("[data-action=pause-sla]")).to_be_visible()
        expect(ph.locator("#ticket-reply")).to_be_visible()

        # HR posts public ticket reply -> persisted to server
        ph.fill("#ticket-reply", TICKET_HR_REPLY)
        with ph.expect_response(lambda r: "/reply" in r.url and r.request.method == "POST") as r_rep:
            ph.locator("#ticket-reply-form button[type=submit]").click()
        check(r_rep.value.status == 200, f"{tag}: POST ticket reply -> {r_rep.value.status}")
        srv_t = wait_server_ticket(
            ctx_h, base, ticket_code,
            lambda t: any(TICKET_HR_REPLY in (m.get("text") or "") for m in (t.get("messages") or [])),
            "HR reply persisted",
        )
        check(True, f"{tag}: ticket reply persisted on server ({len(srv_t.get('messages') or [])} msg)")
        expect(ph.locator("#page")).to_contain_text(TICKET_HR_REPLY)
        expect(ph.locator("[data-action=assign-ticket]")).to_be_visible()

        if mobile:
            check_touch_targets(
                ph,
                ["[data-action=assign-ticket]", "[data-action=pause-sla]", "[data-action=request-close-ticket]", "#ticket-reply-form button[type=submit]"],
                f"{tag} ticket detail HR actions",
            )

        # HR requests closure -> closeRequested=True, NOT prematurely done, HR sees no rating form & gets 403 on CSAT
        with ph.expect_response(lambda r: "/api/portal/tickets/" in r.url and r.request.method == "PATCH") as r_close:
            ph.locator("[data-action=request-close-ticket]").first.click()
        check(r_close.value.status == 200, f"{tag}: PATCH closeRequested -> {r_close.value.status}")
        srv_t = wait_server_ticket(
            ctx_h, base, ticket_code,
            lambda t: bool(t.get("closeRequested")) and t.get("status") != "done",
            "closeRequested=True & not done",
        )
        check(srv_t.get("closeRequested") is True and srv_t.get("status") != "done", f"{tag}: closeRequested persisted without closing")
        expect(ph.locator("[data-action=request-close-ticket]")).to_have_count(0)
        check(ph.locator("#rating-form").count() == 0, f"{tag}: HR does not see CSAT rating form")

        hr_csat_resp = ctx_h.request.patch(
            base + f"api/portal/tickets/{ticket_code}",
            data=json.dumps({"rating": 5}),
            headers={"Content-Type": "application/json"},
        )
        check(hr_csat_resp.status == 403, f"{tag}: HR API PATCH rating -> {hr_csat_resp.status} (expected 403)")

        if width in (1280, 390):
            ph.evaluate("() => { window.scrollTo(0, 0); document.querySelector('#content-scroll')?.scrollTo(0, 0); }")
            shot(ph, shots, f"w2_ticket_detail_hr_{width}_{theme}.png")

        # 4. Engineer reloads, sees HR reply + rating form, submits 5-star CSAT -> ticket closed & persisted across reload
        pe.reload(wait_until="domcontentloaded")
        pe.wait_for_function("id => state.userId === id", arg="ILD-001")
        pe.wait_for_function("() => document.querySelector('#page')?.dataset.route === 'ticket'")
        expect(pe.locator("#page")).to_contain_text(TICKET_HR_REPLY)
        expect(pe.locator("#rating-form")).to_be_visible()
        if mobile:
            check_touch_targets(pe, ["[data-action=select-rating]", "#rating-form button[type=submit]"], f"{tag} CSAT form")
        pe.locator("#rating-form [data-action=select-rating][data-rating='5']").click()
        pe.fill("#csat-comment", CSAT_COMMENT)
        pe.locator("#rating-form button[type=submit]").click()

        srv_done = wait_server_ticket(
            ctx_e, base, ticket_code,
            lambda t: t.get("status") == "done" and t.get("rating") == 5,
            "status=done & rating=5",
        )
        check(srv_done.get("status") == "done" and srv_done.get("rating") == 5, f"{tag}: owner CSAT 5/5 closed & persisted")

        # Both accounts reload -> ticket locked & rated 5/5
        pe.reload(wait_until="domcontentloaded")
        pe.wait_for_function("id => state.userId === id", arg="ILD-001")
        expect(pe.locator("#rating-form")).to_have_count(0)
        expect(pe.locator("#ticket-reply-form")).to_have_count(0)
        expect(pe.locator("#page")).to_contain_text("5")

        ph.reload(wait_until="domcontentloaded")
        ph.wait_for_function("id => state.userId === id", arg="ILD-002")
        expect(ph.locator("#ticket-reply-form")).to_have_count(0)
        expect(ph.locator("[data-action=request-close-ticket]")).to_have_count(0)

        # 5. Anonymous ticket lookup-code restrictions (UI lookup + API RBAC)
        if check_anon:
            anon_create = ctx_e.request.post(
                base + "api/portal/tickets",
                data=json.dumps({
                    "title": "Phản ánh bảo mật W2 lookup test",
                    "body": "Nội dung bảo mật để kiểm thử giới hạn quyền mã tra cứu.",
                    "ticketType": "report",
                    "serviceType": "report",
                    "anonymous": True,
                }),
                headers={"Content-Type": "application/json"},
            )
            check(anon_create.status == 201, f"{tag}: anonymous ticket created ({anon_create.status})")
            anon_code = anon_create.json()["code"]

            # UI lookup by ILD-001
            go(pe, "ticket-lookup")
            pe.locator("#lookup-form input").first.fill(anon_code)
            pe.locator("#lookup-form button[type=submit]").click()
            pe.wait_for_function("() => document.querySelector('#page')?.dataset.route === 'ticket'")
            expect(pe.locator("#page")).to_contain_text(anon_code)
            check(pe.locator("[data-action=assign-ticket]").count() == 0, f"{tag}: lookup caller sees no HR assign control")

            # Lookup-code API restrictions: reply allowed, workflow mutations 403
            rep = ctx_e.request.post(
                base + f"api/portal/tickets/{anon_code}/reply",
                data=json.dumps({"text": "Bổ sung qua mã tra cứu", "lookupCode": anon_code}),
                headers={"Content-Type": "application/json"},
            )
            check(rep.status == 200, f"{tag}: lookup-code sender reply -> {rep.status}")

            for payload in (
                {"assignee": "ILD-004", "lookupCode": anon_code},
                {"status": "progress", "lookupCode": anon_code},
                {"slaPaused": True, "lookupCode": anon_code},
                {"primaryDept": "QA", "lookupCode": anon_code},
                {"requestClose": True, "closeRequested": True, "lookupCode": anon_code},
            ):
                blocked = ctx_e.request.patch(
                    base + f"api/portal/tickets/{anon_code}?lookup={anon_code}",
                    data=json.dumps(payload),
                    headers={"Content-Type": "application/json"},
                )
                check(blocked.status == 403, f"{tag}: lookup-code PATCH {list(payload.keys())[0]} -> {blocked.status} (403)")

            # HR Handler (non-sensitive) blocked on anonymous ticket
            hr_anon_get = ctx_h.request.get(base + f"api/portal/tickets/{anon_code}")
            check(hr_anon_get.status == 403, f"{tag}: HR Handler GET anonymous ticket -> {hr_anon_get.status} (403)")

            # HR Manager (sensitive) closes anonymous ticket, gets 403 on CSAT, then owner rates with lookupCode
            ctx_m = browser.new_context(**ctx_args)
            install_crema_mock(ctx_m, base)
            pm = ctx_m.new_page()
            login(pm, base, "ILD-003", theme)
            close_anon = ctx_m.request.patch(
                base + f"api/portal/tickets/{anon_code}",
                data=json.dumps({"status": "done"}),
                headers={"Content-Type": "application/json"},
            )
            check(close_anon.status == 200, f"{tag}: HR Manager closed anonymous ticket -> {close_anon.status}")
            mgr_rate = ctx_m.request.patch(
                base + f"api/portal/tickets/{anon_code}",
                data=json.dumps({"rating": 5}),
                headers={"Content-Type": "application/json"},
            )
            check(mgr_rate.status == 403, f"{tag}: HR Manager CSAT on anonymous ticket -> {mgr_rate.status} (403)")
            owner_rate = ctx_e.request.patch(
                base + f"api/portal/tickets/{anon_code}?lookup={anon_code}",
                data=json.dumps({"rating": 4, "lookupCode": anon_code}),
                headers={"Content-Type": "application/json"},
            )
            check(owner_rate.status == 200 and owner_rate.json().get("rating") == 4, f"{tag}: anonymous owner CSAT via lookup -> {owner_rate.status}")
            ctx_m.close()

        ctx_h.close()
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
                run_pass(browser, int(w_str), theme or "light", shots, check_anon=(idx == 0))
        finally:
            browser.close()
    print("\n==== Wave 2 Live HR Chat + Ticket Sync Verification ====")
    if FAILURES:
        print(f"  {len(FAILURES)} FAILURE(S):")
        for f in FAILURES:
            print("   -", f)
        return 1
    print("  ALL CHECKS PASSED")
    return 0


if __name__ == "__main__":
    sys.exit(main())
