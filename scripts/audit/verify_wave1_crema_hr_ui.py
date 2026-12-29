"""Wave 1 independent verifier: Crema 3-tier AI personalization + Shopee-style live HR chat.

Runs against a real `node apps/portal/server.mjs` (temp PORTAL_DATA_DIR, free port) with
Crema backend calls mocked inside the browser (no live LLM). Checks privacy boundaries
(hrSeenFromMsgId slice, anonymous isolation), HR reply styling, 1-tap escalation, layout
overflow, <select> Rule 11, covered controls, console errors and Dark Mode contrast.

Usage:
  python scripts/audit/verify_wave1_crema_hr_ui.py [--shots DIR] [--widths 1280,390]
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

ROOT = Path(__file__).resolve().parents[2]
OLD_PRIVATE = "[LỊCH SỬ CŨ RIÊNG TƯ]"
OLD_BOT = "Crema chỉ hỗ trợ quy định chung"
UI_PRIVATE = "[RIENG-TU-UI-W1] Câu hỏi riêng trước khi gọi HR"
HANDOFF_Q = "Phụ cấp độc hại tháng 10 của tôi chưa thấy, nhờ kiểm tra"
FOLLOW_UP = "Em bổ sung: bảng công tháng 10 đã ký."
HR_REPLY = "HR-W1-REPLY: Đã nhận, HR kiểm tra phụ cấp ngay."
HR_DRAFT = "Em có thể gửi thêm bản xác nhận."
CUSTOM = "Bỏ câu chào, nêu thẳng số liệu."
MEMORY = "Luôn dùng gạch đầu dòng ngắn"

FAILURES: list[str] = []
NOTES: list[str] = []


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
        "PORTAL_SESSION_SECRET": "wave1-verifier-secret",
        "PORTAL_DEMO_AUTH": "1",
        "PORTAL_DATA_DIR": data_dir,
        "PORTAL_DISABLE_RATE_LIMIT": "1",
        "CREMA_BACKEND_URL": "http://127.0.0.1:1",
    }
    proc = subprocess.Popen(
        ["node", str(ROOT / "apps/portal/server.mjs")],
        cwd=ROOT, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE,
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
                raise RuntimeError(f"server exited: {proc.stderr.read().decode(errors='replace')}")
            time.sleep(0.1)
    proc.kill()
    raise RuntimeError("server did not start")


CREMA_FIXTURES = {
    "health": {"total_documents": 4, "total_chunks": 10, "generation_model": "QA fixture",
               "tau_cosine_reject": 0.69, "documents": [], "active_provider": "gemini"},
    "backlog": {"items": [{"topic_key": "qa-w1", "scrubbed_question": "QA backlog W1",
                           "hit_count": 4, "asked_date": "2026-10-15"}], "k_anonymity_min_hits": 3},
}


def install_routes(context, base: str, payloads: list[dict]) -> None:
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
            payloads.append(body)
            query = str(body.get("query", ""))
            if "RIENG-TU-UI-W1" in query:
                data = {"status": "ANSWERED", "answer": "Câu trả lời mẫu W1 cho câu hỏi riêng.",
                        "citations": [], "handoff_recommended": False}
            else:
                data = {"status": "NEEDS_HR_TICKET",
                        "answer": "Nội dung liên quan hồ sơ cá nhân. Bấm \"Yêu cầu HR trả lời\" ngay bên dưới.",
                        "citations": [], "handoff_recommended": True}
            route.fulfill(json=data)
            return
        route.fulfill(json=CREMA_FIXTURES.get(tail, {}))

    context.route("**/*", handler)


def watch_errors(page, bucket: list[str], tag: str) -> None:
    page.on("pageerror", lambda e: bucket.append(f"{tag} pageerror: {e}"))
    page.on("console", lambda m: bucket.append(f"{tag} console.{m.type}: {m.text}") if m.type == "error" else None)


def login(page, base: str, uid: str, theme: str) -> None:
    page.goto(base, wait_until="domcontentloaded")
    page.wait_for_selector("#login-username", state="attached")
    page.select_option("#login-username", uid)
    page.evaluate("document.querySelector('#login-form').requestSubmit()")
    page.wait_for_function("id => state.userId === id", arg=uid, timeout=10000)
    for _ in range(60):
        sess = page.evaluate("""async () => {
            const r = await fetch('/api/portal-auth/session', {credentials: 'same-origin'});
            return r.ok ? r.json().catch(() => null) : null; }""")
        if sess and sess.get("authenticated") and sess.get("userId") == uid:
            break
        time.sleep(0.15)
    else:
        raise AssertionError(f"server session not established for {uid}")
    page.evaluate("t => { Settings.data.theme = t; Settings.save(); Settings.applyTheme(); }", theme)


def go(page, route: str, param=None) -> None:
    page.evaluate("([r, p]) => go(r, p)", [route, param])
    page.wait_for_function("r => document.querySelector('#page')?.dataset.route === r", arg=route)


LAYOUT_JS = """(sels) => {
  const de = document.documentElement;
  const root = document.querySelector('#page') || document;
  const out = {sw: de.scrollWidth, cw: de.clientWidth, outside: []};
  for (const s of sels) for (const e of root.querySelectorAll(s)) {
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    if (r.left < -1 || r.right > innerWidth + 1) out.outside.push(`${s} [${Math.round(r.left)},${Math.round(r.right)}]`);
  }
  return out;
}"""
KEY_SELECTORS = [".crema-canvas-topbar", ".ai-profile-drawer", "#crema-form", ".crema-msg-footer-bar",
                 ".hr-chat-divider", ".hr-session-bar", ".hr-staff-msg", ".hr-tickets-workspace-bar",
                 ".hr-inbox-layout", ".hr-inbox-list-col", ".hr-inbox-thread-col", ".hr-inbox-thread-head",
                 ".hr-inbox-composer", ".crema-admin-tabs, [data-action=set-crema-admin-tab]"]


def check_layout(page, label: str) -> None:
    res = page.evaluate(LAYOUT_JS, KEY_SELECTORS)
    check(res["sw"] <= res["cw"] + 1, f"{label}: no horizontal overflow (scrollWidth {res['sw']} <= clientWidth {res['cw']})")
    check(not res["outside"], f"{label}: key blocks inside viewport {res['outside'] or ''}")


SELECT_JS = """() => [...document.querySelectorAll('#app select, #content-scroll select')]
  .filter(e => e.offsetWidth && e.offsetHeight).map(e => {
    const s = getComputedStyle(e);
    return {id: e.id || e.name || e.className, pt: s.paddingTop, pb: s.paddingBottom, bg: s.backgroundImage,
            minH: s.minHeight, lh: s.lineHeight, bt: s.borderTopWidth, bb: s.borderBottomWidth};
  })"""


def check_selects(page, label: str) -> None:
    bad = []
    items = page.evaluate(SELECT_JS)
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


COVER_JS = """(sel) => {
  const e = document.querySelector(sel);
  if (!e) return 'missing';
  e.scrollIntoView({block: 'center'});
  const r = e.getBoundingClientRect();
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return (hit && (hit === e || e.contains(hit))) ? 'ok' : `covered by ${hit ? (hit.className || hit.tagName) : 'nothing'}`;
}"""


def check_reachable(page, sel: str, label: str, min_h: float | None = None) -> None:
    res = page.evaluate(COVER_JS, sel)
    check(res == "ok", f"{label}: {sel} reachable ({res})")
    if min_h and res == "ok":
        h = page.locator(sel).first.bounding_box()["height"]
        if h < min_h:
            NOTES.append(f"{label}: {sel} touch height {h:.0f}px < {min_h:.0f}px")


CONTRAST_JS = """(sel) => {
  const el = document.querySelector(sel);
  if (!el) return null;
  const parse = c => {
    let m = c.match(/^rgba?\\(([^)]+)\\)/);
    if (m) { const p = m[1].split(/[\\s,\\/]+/).filter(Boolean).map(Number); return {r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1}; }
    m = c.match(/^color\\(srgb ([^)]+)\\)/);
    if (m) { const p = m[1].split(/[\\s\\/]+/).filter(Boolean).map(Number); return {r: p[0] * 255, g: p[1] * 255, b: p[2] * 255, a: p.length > 3 ? p[3] : 1}; }
    return null;
  };
  let n = el, bg = null;
  while (n && n.nodeType === 1) { const c = parse(getComputedStyle(n).backgroundColor); if (c && c.a > 0.5) { bg = c; break; } n = n.parentElement; }
  const fg = parse(getComputedStyle(el).color);
  if (!fg || !bg) return {ratio: null, fg: getComputedStyle(el).color, bg: bg};
  const L = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const a = L(fg), b = L(bg);
  return {ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)};
}"""


def check_contrast(page, sel: str, label: str, minimum: float = 4.5) -> None:
    res = page.evaluate(CONTRAST_JS, sel)
    if res is None:
        NOTES.append(f"{label}: contrast target {sel} not rendered")
        return
    if res.get("ratio") is None:
        NOTES.append(f"{label}: contrast of {sel} not computable ({res})")
        return
    check(res["ratio"] >= minimum, f"{label}: text contrast {sel} = {res['ratio']:.2f} (>= {minimum})")


def shot(page, shots: Path | None, name: str) -> None:
    if shots:
        path = shots / name
        page.screenshot(path=str(path), full_page=False)
        print(f"  shot {path}", flush=True)


def run_pass(browser, width: int, theme: str, shots: Path | None) -> None:
    print(f"\n=== Pass {width}px theme={theme} ===", flush=True)
    data_dir = tempfile.mkdtemp(prefix="ild-w1-verify-")
    proc, base = start_server(data_dir)
    errors: list[str] = []
    mobile = width <= 768
    ctx_args = dict(viewport={"width": width, "height": 900 if not mobile else 844}, has_touch=mobile,
                    reduced_motion="reduce", color_scheme=theme)
    tag = f"{width}/{theme}"
    try:
        # ---------- ILD-001 Engineer: AI personalization + HR handoff ----------
        payloads: list[dict] = []
        ctx_e = browser.new_context(**ctx_args)
        install_routes(ctx_e, base, payloads)
        pe = ctx_e.new_page()
        pe.set_default_timeout(7000)
        watch_errors(pe, errors, f"{tag} ILD-001")
        login(pe, base, "ILD-001", theme)
        go(pe, "chatbot")
        if theme == "dark":
            check(pe.evaluate("document.documentElement.dataset.night") == "true", f"{tag}: dark mode active (data-night=true)")
        toggle = pe.locator(".crema-canvas-topbar [data-action=toggle-ai-profile-drawer]").first
        if not toggle.count():
            toggle = pe.locator("[data-action=toggle-ai-profile-drawer]").first
        expect(toggle).to_be_visible()
        if mobile:
            tb = pe.locator(".crema-canvas-topbar").first.bounding_box()
            check(tb is not None and tb["height"] <= 72, f"{tag}: Crema topbar stays one row ({tb and round(tb['height'])}px)")
        intro = pe.locator(".crema-style-intro")
        expect(intro.locator("[data-action=select-crema-style]")).to_have_count(4)
        shot(pe, shots, f"w1_{width}_{theme}_crema_first_style.png")
        with pe.expect_response(lambda r: r.url.endswith("/api/portal/ai-profile") and r.request.method == "PUT") as first:
            intro.locator("[data-style=professional]").click()
        first_profile = first.value.json()
        assert (first_profile["stylePreset"], first_profile["length"], first_profile["tone"]) == ("professional", "detailed", "formal")
        expect(intro).to_have_count(0)
        toggle.click()
        drawer = pe.locator("#crema-ai-profile-drawer")
        expect(drawer).to_be_visible()
        check(pe.evaluate("!!state.modal") is False, f"{tag}: personalization panel is inline (no modal)")
        expect(drawer.locator("[data-style=professional]")).to_have_attribute("aria-pressed", "true")
        expect(drawer.locator("#ai-style-length")).to_have_value("2")
        if theme == "dark":
            check_contrast(pe, "#crema-ai-profile-drawer .ai-style-chip.is-active", f"{tag} active preset")
        pe.locator("#ai-style-length").press("Home")
        expect(pe.locator("#ai-style-length")).to_have_value("0")
        pe.locator("#ai-style-format").press("ArrowRight")
        expect(pe.locator("#ai-style-format")).to_have_value("1")
        expect(pe.locator("#ai-style-current")).to_have_text("Tự chọn")
        pe.fill("#ai-profile-custom-instructions", CUSTOM)
        check(pe.locator("#ai-profile-custom-instructions").get_attribute("maxlength") == "300", f"{tag}: custom instructions maxlength=300")
        pe.fill("#ai-memory-new-input", MEMORY)
        pe.locator("[data-action=add-ai-memory]").click()
        expect(pe.locator(".ai-memory-chip", has_text=MEMORY)).to_be_visible()
        with pe.expect_response(lambda r: "/api/portal/ai-profile" in r.url and r.request.method == "PUT") as put_info:
            pe.locator("[data-action=save-ai-profile]").click()
        check(put_info.value.status == 200, f"{tag}: PUT /api/portal/ai-profile -> {put_info.value.status}")
        srv_profile = pe.evaluate("async () => (await fetch('/api/portal/ai-profile', {credentials: 'same-origin'})).text()")
        check(CUSTOM in srv_profile and MEMORY in srv_profile, f"{tag}: server persisted custom instructions + memory")
        check_layout(pe, f"{tag} ILD-001 #chatbot drawer")
        check_reachable(pe, "[data-action=save-ai-profile]", f"{tag} ILD-001", 44 if mobile else None)
        if theme == "dark":
            check_contrast(pe, "#crema-ai-profile-drawer .ai-profile-row-label", f"{tag} drawer label")
        shot(pe, shots, f"w1_{width}_{theme}_crema_behavior.png")
        # Reload -> persisted values come back
        pe.reload(wait_until="domcontentloaded")
        pe.wait_for_function("id => state.userId === id", arg="ILD-001")
        go(pe, "chatbot")
        if not pe.locator("#crema-ai-profile-drawer").count():
            pe.locator("[data-action=toggle-ai-profile-drawer]").first.click()
        expect(pe.locator(".ai-memory-chip", has_text=MEMORY)).to_be_visible()
        expect(pe.locator("#ai-profile-custom-instructions")).to_have_value(CUSTOM)
        expect(pe.locator("#ai-style-current")).to_have_text("Tự chọn")
        expect(pe.locator("#ai-style-format")).to_have_value("1")
        expect(pe.locator("#ai-style-length")).to_have_value("0")
        pe.locator("#crema-ai-profile-drawer [data-action=toggle-ai-profile-drawer]").click()
        expect(pe.locator("#crema-ai-profile-drawer")).to_have_count(0)

        # Private question first (must never reach HR), then the handoff question.
        pe.fill("#crema-input", UI_PRIVATE)
        pe.locator("#crema-form button[type=submit]").click()
        expect(pe.get_by_text("Câu trả lời mẫu W1 cho câu hỏi riêng.")).to_be_visible()
        pe.fill("#crema-input", HANDOFF_Q)
        pe.locator("#crema-form button[type=submit]").click()
        expect(pe.locator(".assistant-msg").last.get_by_text("Nội dung liên quan hồ sơ cá nhân", exact=False)).to_be_visible()
        last = payloads[-1] if payloads else {}
        prof = last.get("user_profile") or {}
        check(last.get("user_role") in ("ENGINEER", "EMPLOYEE_FACTORY"),
              f"{tag}: /api/crema/chat payload user_role={last.get('user_role')} (engineer)")
        check(prof.get("length") == "short" and prof.get("format") == "table"
              and prof.get("custom_instructions") == CUSTOM
              and any(MEMORY in (m if isinstance(m, str) else json.dumps(m, ensure_ascii=False)) for m in prof.get("memories", [])),
              f"{tag}: payload user_profile carries length/format/custom_instructions/memories")
        check(all(isinstance(m, str) for m in prof.get("memories", [])), f"{tag}: user_profile.memories is list[str] (backend contract)")
        req_btn = pe.locator(".assistant-msg").last.locator("[data-action=start-hr-chat]")
        expect(req_btn).to_be_visible()
        expect(req_btn).to_contain_text("Yêu cầu HR trả lời")
        req_btn.evaluate("e => e.setAttribute('data-qa', 'req-hr')")
        check_reachable(pe, "[data-qa=req-hr]", f"{tag} ILD-001", 44 if mobile else None)
        conv_id = pe.evaluate("state.cremaActiveConvId")
        with pe.expect_response(lambda r: r.url.endswith("/api/portal/hr-chat/start")) as start_info:
            req_btn.click()
        check(start_info.value.status in (200, 201), f"{tag}: POST hr-chat/start -> {start_info.value.status}")
        new_session = start_info.value.json()
        new_id = new_session.get("id")
        divider = pe.locator(".hr-chat-divider").filter(has_text=re.compile("HR chỉ xem được nội dung từ câu hỏi này trở đi|HR đang ngoài giờ trực"))
        expect(divider.first).to_be_visible()
        expect(pe.locator(".hr-session-bar")).to_be_visible()
        with pe.expect_response(lambda r: "/api/portal/hr-chat/" in r.url and r.url.endswith("/message")) as msg_info:
            pe.fill("#crema-input", FOLLOW_UP)
            pe.locator("#crema-form button[type=submit]").click()
        check(msg_info.value.status in (200, 201), f"{tag}: follow-up routed to hr-chat/:id/message ({msg_info.value.status})")
        check(len([p for p in payloads if FOLLOW_UP in str(p.get('query', ''))]) == 0, f"{tag}: follow-up NOT sent to Crema bot while HR open")
        check_layout(pe, f"{tag} ILD-001 #chatbot HR session")
        if theme == "dark":
            check_contrast(pe, ".hr-chat-divider-pill span", f"{tag} privacy divider")

        # ---------- ILD-002 HR Handler: inbox privacy + reply ----------
        ctx_h = browser.new_context(**ctx_args)
        install_routes(ctx_h, base, [])
        ph = ctx_h.new_page()
        ph.set_default_timeout(7000)
        watch_errors(ph, errors, f"{tag} ILD-002")
        login(ph, base, "ILD-002", theme)
        second_profile = ph.request.get(base + "api/portal/ai-profile").json()
        assert second_profile["stylePreset"] is None and not second_profile["customInstructions"] and not second_profile["memories"]
        go(ph, "chatbot")
        expect(ph.locator(".crema-style-intro")).to_be_visible()
        go(ph, "tickets")
        tab = ph.locator("[data-action=set-tickets-workspace-tab][data-tab=hr-chat]").first
        expect(tab).to_be_visible()
        with ph.expect_response(lambda r: r.url.endswith("/api/portal/hr-chat") and r.request.method == "GET"):
            tab.click()
        expect(ph.locator(f".hr-inbox-row[data-id='{new_id}']")).to_have_count(1)
        ids = ph.locator(".hr-inbox-row").evaluate_all("rows => rows.map(r => r.dataset.id)")
        check("HRC-001" in ids and new_id in ids, f"{tag}: ILD-002 inbox lists HRC-001 + new {new_id} ({ids})")
        check("HRC-002" not in ids, f"{tag}: ILD-002 does NOT see anonymous HRC-002")
        if mobile:
            check(ph.locator(".hr-inbox-list-col").is_visible(), f"{tag}: mobile shows session list first")
        ph.locator(".hr-inbox-row[data-id='HRC-001']").click()
        expect(ph.locator(".hr-privacy-scope-badge")).to_be_visible()
        thread = ph.locator("#hr-inbox-messages")
        expect(thread).to_contain_text("phụ cấp độc hại")
        body_txt = ph.locator("body").inner_text()
        check(OLD_PRIVATE not in body_txt and OLD_BOT not in body_txt, f"{tag}: HRC-001 old private history hidden from ILD-002 DOM")
        if mobile:
            check(not ph.locator(".hr-inbox-list-col").is_visible(), f"{tag}: mobile thread is full-screen (list hidden)")
            expect(ph.locator("[data-action=hr-inbox-mobile-back]")).to_be_visible()
            ph.locator("[data-action=hr-inbox-mobile-back]").click()
            expect(ph.locator(".hr-inbox-list-col")).to_be_visible()
        ph.locator(f".hr-inbox-row[data-id='{new_id}']").click()
        expect(thread).to_contain_text(HANDOFF_Q)
        check(UI_PRIVATE not in ph.locator("body").inner_text(), f"{tag}: new session pre-request question hidden from ILD-002")
        check_reachable(ph, "#hr-inbox-reply-form button[type=submit]", f"{tag} ILD-002", 44 if mobile else None)
        check_reachable(ph, "[data-action=escalate-hr-chat]", f"{tag} ILD-002", 44 if mobile else None)
        with ph.expect_response(lambda r: r.url.endswith(f"/api/portal/hr-chat/{new_id}/message")) as hr_msg:
            ph.fill("#hr-inbox-reply-input", HR_REPLY)
            ph.locator("#hr-inbox-reply-form button[type=submit]").click()
        check(hr_msg.value.status in (200, 201), f"{tag}: HR reply POST -> {hr_msg.value.status}")
        expect(ph.locator(".hr-inbox-msg.is-hr", has_text=HR_REPLY)).to_be_visible()
        check_layout(ph, f"{tag} ILD-002 HR inbox")
        check_selects(ph, f"{tag} ILD-002 #tickets")
        if theme == "dark":
            check_contrast(ph, ".hr-inbox-msg.is-hr .hr-chat-bubble", f"{tag} HR inbox HR bubble")
            check_contrast(ph, ".hr-inbox-msg.is-employee .hr-chat-bubble", f"{tag} HR inbox employee bubble")
        shot(ph, shots, f"w1_{width}_{theme}_ild002_hr_inbox.png")
        # API-level privacy from HR session (use APIRequestContext for 403 so browser console stays clean)
        leak = ph.evaluate("""async (ids) => {
            const get = async u => (await fetch(u, {credentials: 'same-origin'})).text();
            const parts = [await get('/api/portal/hr-chat'), await get('/api/portal/state')];
            for (const id of ids) parts.push(await get('/api/portal/hr-chat/' + id));
            return {blob: parts.join('\\n'), ls: JSON.stringify(localStorage)};
        }""", ["HRC-001", new_id])
        r002 = ctx_h.request.get(base + "api/portal/hr-chat/HRC-002")
        check(OLD_PRIVATE not in leak["blob"] and OLD_BOT not in leak["blob"] and "RIENG-TU-UI-W1" not in leak["blob"],
              f"{tag}: HR API responses exclude pre-hrSeenFromMsgId messages")
        check(r002.status == 403, f"{tag}: ILD-002 GET hr-chat/HRC-002 -> {r002.status} (403)")
        check(OLD_PRIVATE not in leak["ls"] and "RIENG-TU-UI-W1" not in leak["ls"], f"{tag}: HR localStorage holds no private history")

        # ---------- ILD-001 sees HR reply with distinct styling ----------
        if mobile:
            pe.fill("#crema-input", HR_DRAFT)
        with pe.expect_response(lambda r: r.url.endswith(f"/api/portal/hr-chat/{new_id}") and r.request.method == "GET"):
            refresh = pe.locator("[data-action=refresh-hr-chat]")
            refresh.tap() if mobile else refresh.click()
        hr_msg_el = pe.locator(".hr-staff-msg", has_text=HR_REPLY)
        expect(hr_msg_el).to_be_visible()
        expect(hr_msg_el.locator(".hr-staff-badge")).to_contain_text("Phòng Nhân sự")
        if mobile:
            draft_kept = check(
                pe.locator("#crema-input").input_value() == HR_DRAFT,
                f"{tag}: HR refresh preserves the unsent message",
            )
            composer_reachable = check(pe.evaluate("""() =>
                ['#crema-input', '#crema-form button[type=submit]'].every(selector => {
                    const control = document.querySelector(selector);
                    const bounds = control.getBoundingClientRect();
                    const hit = document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
                    return control.contains(hit);
                })
            """), f"{tag}: HR refresh leaves the message input and send button tappable")
            if draft_kept and composer_reachable:
                with pe.expect_response(
                    lambda r: r.url.endswith(f"/api/portal/hr-chat/{new_id}/message") and r.request.method == "POST"
                ) as draft_sent:
                    pe.locator("#crema-form button[type=submit]").tap()
                check(
                    draft_sent.value.ok and HR_DRAFT in draft_sent.value.request.post_data,
                    f"{tag}: tap sends the preserved draft to HR",
                )
        styles = pe.evaluate("""() => {
            const pick = el => { if (!el) return null; const s = getComputedStyle(el);
              return {bl: s.borderLeftWidth + ' ' + s.borderLeftColor, bc: s.borderTopColor, bg: s.backgroundColor}; };
            return {hr: pick(document.querySelector('.hr-staff-msg .hr-staff-card')),
                    bot: pick(document.querySelector('.assistant-msg .assistant-body')),
                    botMsg: pick(document.querySelector('.assistant-msg'))};
        }""")
        hr_s, bot_s = styles["hr"], styles["bot"]
        distinct = bool(hr_s) and bool(bot_s) and (hr_s != bot_s) and hr_s != styles["botMsg"]
        check(distinct, f"{tag}: HR reply bubble styled distinctly from Crema bubble ({styles})")
        check_layout(pe, f"{tag} ILD-001 HR reply")
        if theme == "dark":
            check_contrast(pe, ".hr-staff-msg .hr-staff-body .msg-text", f"{tag} HR reply text (user side)")
        shot(pe, shots, f"w1_{width}_{theme}_ild001_chatbot_hr_reply.png")

        # ---------- ILD-002 1-tap escalation ----------
        with ph.expect_response(lambda r: r.url.endswith(f"/api/portal/hr-chat/{new_id}/escalate")) as esc_info:
            ph.locator("[data-action=escalate-hr-chat]").click()
        esc = esc_info.value.json() if esc_info.value.ok else {}
        code = (esc.get("ticket") or {}).get("code") or (esc.get("session") or {}).get("linkedTicketCode") or ""
        check(esc_info.value.status in (200, 201) and bool(re.fullmatch(r"HR-\d{4}", code)),
              f"{tag}: Chuyển thành Phiếu -> {esc_info.value.status} linked #{code}")
        link = ph.locator(f".hr-inbox-thread-actions [data-action=open-linked-ticket][data-code='{code}']")
        expect(link).to_be_visible()
        link.click()
        ph.wait_for_function("() => ['ticket', 'ticket-lookup'].includes(document.querySelector('#page')?.dataset.route)")
        expect(ph.locator("#page")).to_contain_text(code)
        check_layout(ph, f"{tag} ILD-002 linked ticket")

        # ---------- ILD-001 sees escalated divider (and preserves original privacy divider) ----------
        pe.reload(wait_until="domcontentloaded")
        pe.wait_for_function("id => state.userId === id", arg="ILD-001")
        go(pe, "chatbot", conv_id)
        esc_div = pe.locator(".hr-chat-divider.is-escalated", has_text=code)
        pe.wait_for_function("code => document.querySelectorAll('.hr-chat-divider.is-escalated').length > 0 && document.body.innerText.includes(code)", arg=code, timeout=6000)
        esc_count = esc_div.count()
        priv_div = pe.locator(".hr-chat-divider:not(.is-escalated)").filter(has_text=re.compile("HR chỉ xem được nội dung từ câu hỏi này trở đi|HR đang ngoài giờ trực"))
        check(esc_count == 1, f"{tag}: ILD-001 sees exactly 1 escalated divider for #{code} (found {esc_count})")
        check(priv_div.count() == 1, f"{tag}: ILD-001 preserves original privacy divider after escalation (found {priv_div.count()})")
        # Send two new Crema messages in the same conversation after HR stopped.
        next_queries = ("Tiếp tục hỏi Crema sau khi chuyển phiếu", "Câu hỏi kế tiếp cho Crema")
        for question in next_queries:
            with pe.expect_response(lambda r: r.url.endswith("/api/crema/chat") and r.request.method == "POST"):
                pe.fill("#crema-input", question)
                pe.locator("#crema-form button[type=submit]").click()
            expect(pe.locator(".chat-msg.user-msg", has_text=question)).to_be_visible()
        order = pe.locator(".hr-chat-divider, .chat-msg.user-msg").all_text_contents()
        handoff = next(i for i, line in enumerate(order) if "HR chỉ xem" in line)
        escalated = next(i for i, line in enumerate(order) if "Đã chuyển thành Phiếu" in line)
        assert handoff < escalated < next(i for i, line in enumerate(order) if next_queries[0] in line)
        expect(priv_div).to_have_count(1)

        # Close an actual second HR session at 5/5 and check placement after further chat.
        with pe.expect_response(lambda r: r.url.endswith("/api/portal/hr-chat/start") and r.request.method == "POST") as reopened:
            pe.locator(".assistant-msg").last.locator("[data-action=start-hr-chat]").click()
        second_id = reopened.value.json()["id"]
        assert second_id != new_id
        pe.locator("[data-action=toggle-hr-close-rating]").click()
        with pe.expect_response(lambda r: r.url.endswith(f"/api/portal/hr-chat/{second_id}/close")) as closed:
            pe.locator("[data-action=confirm-close-hr-chat][data-rating='5']").click()
        assert closed.value.json()["session"]["rating"] == 5
        closing = pe.locator(".hr-chat-divider", has_text="đã kết thúc (5/5")
        expect(closing).to_have_count(1)
        for question in ("Nhắn tiếp sau khi đóng phiên", "Tiếp tục cùng Crema"):
            with pe.expect_response(lambda r: r.url.endswith("/api/crema/chat") and r.request.method == "POST"):
                pe.fill("#crema-input", question)
                pe.locator("#crema-form button[type=submit]").click()
            expect(pe.locator(".chat-msg.user-msg", has_text=question)).to_be_visible()
            assert closing.evaluate("""(marker, text) => [...document.querySelectorAll('.chat-msg.user-msg')]
                .some(message => message.textContent.includes(text) &&
                    (marker.compareDocumentPosition(message) & Node.DOCUMENT_POSITION_FOLLOWING))""", question)
            expect(closing).to_have_count(1)

        with browser.new_context(**ctx_args) as director:
            install_routes(director, base, [])
            pd = director.new_page()
            login(pd, base, "ILD-004", theme)
            go(pd, "tickets")
            expect(pd.locator("[data-action=toggle-hr-presence]")).to_have_count(0)
            expect(pd.locator("[data-action=set-tickets-workspace-tab][data-tab=hr-chat]")).to_be_visible()

        ctx_h.close()

        # ---------- ILD-003 HR Manager: anonymous + crema-admin tabs ----------
        ctx_m = browser.new_context(**ctx_args)
        install_routes(ctx_m, base, [])
        pm = ctx_m.new_page()
        pm.set_default_timeout(7000)
        watch_errors(pm, errors, f"{tag} ILD-003")
        login(pm, base, "ILD-003", theme)
        go(pm, "tickets")
        with pm.expect_response(lambda r: r.url.endswith("/api/portal/hr-chat") and r.request.method == "GET"):
            pm.locator("[data-action=set-tickets-workspace-tab][data-tab=hr-chat]").first.click()
        expect(pm.locator(".hr-inbox-row[data-id='HRC-002']")).to_have_count(1)
        expect(pm.locator(".hr-inbox-row[data-id='HRC-002']")).to_contain_text("Ẩn danh")
        pm.locator(".hr-inbox-row[data-id='HRC-002']").click()
        expect(pm.locator(".hr-inbox-thread-head")).to_contain_text("ẩn danh")
        m_body = pm.locator("body").inner_text()
        check(OLD_PRIVATE not in m_body, f"{tag}: ILD-003 also never sees HRC-001 pre-request history")
        check_layout(pm, f"{tag} ILD-003 HR inbox (anonymous)")
        go(pm, "crema-admin")
        tabs = pm.locator("[data-action=set-crema-admin-tab]")
        check(tabs.count() == 2, f"{tag}: #crema-admin has 2 tabs ({tabs.count()})")
        labels = tabs.evaluate_all("ts => ts.map(t => t.textContent.trim().replace(/\\s+/g, ' '))")
        check(any("Kho tri thức" in t for t in labels) and any("FAQ Backlog" in t for t in labels), f"{tag}: crema-admin tab labels {labels}")
        before = pm.locator("#page").inner_text()
        tabs.nth(1).click()
        pm.wait_for_function("b => document.querySelector('#page').innerText !== b", arg=before)
        check(pm.locator("[data-action=open-it-console]").count() >= 1, f"{tag}: crema-admin links to #it-console")
        check_layout(pm, f"{tag} ILD-003 #crema-admin FAQ tab")
        check_selects(pm, f"{tag} ILD-003 #crema-admin FAQ tab")
        tabs.nth(0).click()
        check_layout(pm, f"{tag} ILD-003 #crema-admin KB tab")
        check_selects(pm, f"{tag} ILD-003 #crema-admin KB tab")
        if mobile or theme == "dark":
            shot(pm, shots, f"w1_{width}_{theme}_ild003_crema_admin.png")
        # ---------- Ticket CC picker check (named vs anonymous) ----------
        pe.evaluate("() => { db.systemConfig.features.enableTicketCc = true; if (state.serverState?.systemConfig?.features) state.serverState.systemConfig.features.enableTicketCc = true; }")
        go(pe, "ticket-new")
        check(pe.locator("#ticket-cc-section [data-cc-bcc-picker]").count() == 1, f"{tag}: ticket-new shows CC picker on named request when feature enabled")
        pe.locator("[data-action=select-ticket-type][data-type=report]").click()
        check(pe.locator("#ticket-cc-section [data-cc-bcc-picker]").count() == 0, f"{tag}: ticket-new hides CC picker on anonymous report")
        check_selects(pe, f"{tag} ILD-001 #ticket-new")
        ctx_m.close()
        ctx_e.close()
    except Exception as exc:  # noqa: BLE001 - report and continue to next pass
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
    cli.add_argument("--widths", default="1280:light,390:dark")
    args = cli.parse_args()
    shots = Path(args.shots) if args.shots else None
    if shots:
        shots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as api:
        try:
            browser = api.chromium.launch(channel="chrome")
        except Exception:  # noqa: BLE001
            browser = api.chromium.launch()
        for spec in args.widths.split(","):
            w, _, theme = spec.partition(":")
            run_pass(browser, int(w), theme or "light", shots)
        browser.close()
    print("\n==== Wave 1 UI/privacy verification ====")
    for n in NOTES:
        print("  note:", n)
    if FAILURES:
        print(f"  {len(FAILURES)} FAILURE(S):")
        for f in FAILURES:
            print("   -", f)
        return 1
    print("  ALL CHECKS PASSED")
    return 0


if __name__ == "__main__":
    sys.exit(main())
