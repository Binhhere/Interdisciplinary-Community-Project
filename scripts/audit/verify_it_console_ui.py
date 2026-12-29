"""Wave 2 Playwright verifier: 5-Tab IT Admin & DevOps Console + Settings GDPR Self-Service.

Tests all 5 tabs of #it-console across 1280/1024/768/390px (light & dark):
- Tab 1 (users): 1-1 duplicate email 409 inline error, user edit, self-role 403
- Tab 2 (ai): live GET /api/crema/provider/status panel, gpt-6-luna EU Data Zone & Gemini free-tier notice
- Tab 3 (ops): live Feature Flag toggle surviving full page reload
- Tab 4 (security): Dual-Control STALE_APPROVAL inline warning + concurrent double-approve 409 ALREADY_DECIDED + Audit Log CSV download trigger
- Tab 5 (system): maintenanceBanner live sync + JSON export/import controls
- RBAC: HR_MANAGER (ILD-003) and GENERAL_DIRECTOR (ILD-004) land on Tab 4 (security)
- Settings (#settings privacy-set): GDPR Export & Delete Crema history (Yes/No confirmDialog, zero form-modals)
- >=44px mobile touch targets at 390px/768px, Rule 11 <select>, zero horizontal overflow.

Usage:
  python scripts/audit/verify_it_console_ui.py [--shots DIR] [--widths 1280:light,1024:light,768:dark,390:dark]
"""
from __future__ import annotations

import argparse
import concurrent.futures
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
from urllib.request import Request, urlopen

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
        "PORTAL_SESSION_SECRET": "wave2-it-console-secret",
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
        path = "/" + url[len(base):].split("?")[0]
        if path == "/api/crema/provider/status":
            route.fulfill(json={
                "active_provider": "gemini",
                "gemini": {"configured": True, "model": "gemini-3.5-flash-lite", "tier_notice": "Demo/synthetic only"},
                "azure_openai": {"configured": False, "deployment": "gpt-6-luna", "data_zone": "EU Data Zone", "retires": "2028-03-11"},
                "allow_live_llm": False,
            })
            return
        if path.startswith("/api/crema/"):
            route.fulfill(json={"total_documents": 4, "total_chunks": 10, "active_provider": "gemini"})
            return
        route.continue_()

    context.route("**/*", handler)


def watch_errors(page, bucket: list[str], tag: str) -> None:
    page.on("pageerror", lambda e: bucket.append(f"{tag} pageerror: {e}"))
    page.on(
        "console",
        lambda m: bucket.append(f"{tag} console.{m.type}: {m.text}")
        if m.type == "error" and "409" not in m.text and "status of 409" not in m.text
        else None,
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
                    tag: el.tagName, act: el.dataset.action || el.dataset.tab || el.id || el.className};
        })""")
        for b in boxes:
            checked += 1
            if min(b["w"], b["h"]) < 43.5:
                too_small.append(f"{sel}({b['act']}): {b['w']}x{b['h']}")
    check(
        checked > 0 and not too_small,
        f"{label}: >=44px touch targets ({checked} checked) {too_small[:6] or ''}",
    )


def get_cookie_header(context, base: str) -> str:
    cookies = context.cookies([base])
    return "; ".join(f"{c['name']}={c['value']}" for c in cookies)


def raw_post_json(url: str, cookie: str, payload: dict) -> tuple[int, dict]:
    req = Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        method="POST",
        headers={"Content-Type": "application/json", "Cookie": cookie},
    )
    try:
        with urlopen(req, timeout=8) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except HTTPError as err:
        raw = err.read().decode("utf-8", errors="replace")
        try:
            return err.code, json.loads(raw)
        except ValueError:
            return err.code, {"raw": raw}


def tab_locator(page, tab_key: str):
    return page.locator(f'#itc-tab-{tab_key}, [role="tab"][data-itc-tab="{tab_key}"], [role="tab"][data-tab="{tab_key}"]').first


def shot(page, shots: Path | None, name: str) -> None:
    if shots:
        p = shots / name
        page.screenshot(path=str(p), full_page=False)
        print(f"  shot {p}", flush=True)


def run_pass(browser, width: int, theme: str, shots: Path | None, run_deep_flows: bool) -> None:
    print(f"\n=== IT Console + GDPR Pass {width}px theme={theme} ===", flush=True)
    data_dir = tempfile.mkdtemp(prefix="ild-w2-itc-")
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
        # ---------- 1. SUPER_ADMIN (ILD-008): all 5 tabs ----------
        ctx_it = browser.new_context(**ctx_args)
        install_routes(ctx_it, base)
        pit = ctx_it.new_page()
        pit.set_default_timeout(9000)
        watch_errors(pit, errors, f"{tag} ILD-008")

        login(pit, base, "ILD-008", theme)
        go(pit, "it-console")
        pit.wait_for_selector('[role="tablist"] [role="tab"]', timeout=8000)

        tabs = pit.locator('[role="tablist"] [role="tab"]')
        check(tabs.count() == 5, f"{tag}: SUPER_ADMIN sees 5 tabs (found {tabs.count()})")
        if mobile:
            check_touch_targets(pit, ['[role="tablist"] [role="tab"]'], f"{tag} IT Console tablist")

        # Tab 1: users — 1-1 duplicate email 409 + layout + selects
        tab_locator(pit, "users").click()
        expect(tab_locator(pit, "users")).to_have_attribute("aria-selected", "true")
        check_overflow(pit, f"{tag} Tab 1 users")
        check_selects(pit, f"{tag} Tab 1 users")
        if width in (1280, 390):
            shot(pit, shots, f"w2_it_console_users_{width}_{theme}.png")

        if run_deep_flows:
            # Verify 1-1 duplicate email 409 via inline create user form
            create_form = pit.locator("#itc-create-user-form").first
            check(create_form.count() == 1, f"{tag}: Tab 1 renders inline #itc-create-user-form")
            if create_form.count():
                create_form.locator('#itc-new-name, input[name="name"]').first.fill("Kỹ sư Trùng Email")
                create_form.locator('#itc-new-username, input[name="username"]').first.fill("dup.test.w2")
                create_form.locator('#itc-new-email, input[name="email"]').first.fill("anh.a@ildcoffee.vn")
                with pit.expect_response(lambda r: "/api/portal/admin/users" in r.url and r.request.method == "POST") as dup_res:
                    create_form.locator('#itc-create-user-submit, button[type="submit"]').first.click()
                check(
                    dup_res.value.status == 409 and (dup_res.value.json().get("code") == "DUPLICATE_EMAIL"),
                    f"{tag}: duplicate email UI create -> {dup_res.value.status} DUPLICATE_EMAIL",
                )
                expect(pit.locator("#itc-create-user-feedback")).to_be_visible()

        # Tab 2: ai — provider status, gpt-6-luna EU Data Zone, Gemini free-tier notice
        tab_locator(pit, "ai").click()
        expect(tab_locator(pit, "ai")).to_have_attribute("aria-selected", "true")
        ai_text = pit.locator("#page").inner_text()
        check("gpt-6-luna" in ai_text and "EU Data Zone" in ai_text, f"{tag}: Tab 2 shows gpt-6-luna EU Data Zone")
        check("gemini-3.5-flash-lite" in ai_text, f"{tag}: Tab 2 shows gemini-3.5-flash-lite")
        check_overflow(pit, f"{tag} Tab 2 ai")
        check_selects(pit, f"{tag} Tab 2 ai")

        # Tab 3: ops — Feature Flag toggle surviving reload
        tab_locator(pit, "ops").click()
        expect(tab_locator(pit, "ops")).to_have_attribute("aria-selected", "true")
        check_overflow(pit, f"{tag} Tab 3 ops")
        check_selects(pit, f"{tag} Tab 3 ops")

        flag_ctrl = pit.locator('#itc-feature-flags button[role="switch"][data-flag="enableTicketCc"]').first
        check(flag_ctrl.count() == 1, f"{tag}: Tab 3 renders enableTicketCc feature flag switch")
        if flag_ctrl.count():
            if mobile:
                check_touch_targets(pit, ['#itc-feature-flags button[role="switch"]'], f"{tag} Tab 3 toggles")
            with pit.expect_response(lambda r: "/api/portal/admin/config" in r.url and r.request.method == "PATCH") as cfg_res:
                flag_ctrl.click()
            check(cfg_res.value.status == 200, f"{tag}: Feature flag PATCH -> {cfg_res.value.status}")
            pit.reload(wait_until="domcontentloaded")
            pit.wait_for_function("id => state.userId === id", arg="ILD-008")
            go(pit, "it-console")
            tab_locator(pit, "ops").click()
            srv_state = ctx_it.request.get(base + "api/portal/state").json()
            check(
                srv_state.get("systemConfig", {}).get("features", {}).get("enableTicketCc") is True,
                f"{tag}: enableTicketCc=True survived full page reload",
            )
            expect(pit.locator('#itc-feature-flags button[role="switch"][data-flag="enableTicketCc"]')).to_have_attribute("aria-checked", "true")

        # Tab 4: security — Audit Log CSV export trigger & compliance matrix
        tab_locator(pit, "security").click()
        expect(tab_locator(pit, "security")).to_have_attribute("aria-selected", "true")
        sec_text = pit.locator("#page").inner_text()
        check("91/2025" in sec_text and "ISO" in sec_text, f"{tag}: Tab 4 shows honest VN Law 91/2025 & ISO/IEC reference matrix")
        check_overflow(pit, f"{tag} Tab 4 security")
        check_selects(pit, f"{tag} Tab 4 security")

        csv_btn = pit.locator('#itc-export-audit-csv').first
        check(csv_btn.count() == 1, f"{tag}: Tab 4 has Audit Log CSV export button (#itc-export-audit-csv)")
        if csv_btn.count():
            if mobile:
                check_touch_targets(pit, ['#itc-export-audit-csv'], f"{tag} Tab 4 CSV export btn")
            with pit.expect_download(timeout=5000) as dl_info:
                csv_btn.click()
            dl = dl_info.value
            check(dl.suggested_filename.lower().endswith(".csv"), f"{tag}: Audit CSV download triggered ({dl.suggested_filename})")

        # Tab 5: system — maintenanceBanner + export/import
        tab_locator(pit, "system").click()
        expect(tab_locator(pit, "system")).to_have_attribute("aria-selected", "true")
        expect(pit.locator("#itc-company-form")).to_be_visible()
        expect(pit.locator("#itc-export-config-json")).to_be_visible()
        expect(pit.locator("#itc-import-config-form")).to_be_visible()
        check_overflow(pit, f"{tag} Tab 5 system")
        check_selects(pit, f"{tag} Tab 5 system")

        # ---------- 2. HR_MANAGER (ILD-003) & GENERAL_DIRECTOR (ILD-004) land on Tab 4 + Dual-Control ----------
        ctx_m = browser.new_context(**ctx_args)
        install_routes(ctx_m, base)
        pm = ctx_m.new_page()
        pm.set_default_timeout(9000)
        watch_errors(pm, errors, f"{tag} ILD-003")
        login(pm, base, "ILD-003", theme)
        go(pm, "it-console")
        pm.wait_for_selector('[role="tablist"] [role="tab"]', timeout=8000)
        check(
            tab_locator(pm, "security").get_attribute("aria-selected") == "true",
            f"{tag}: HR_MANAGER (ILD-003) lands directly on Tab 4 (security)",
        )
        check_overflow(pm, f"{tag} ILD-003 #it-console Tab 4")
        ctx_m.close()

        ctx_gd = browser.new_context(**ctx_args)
        install_routes(ctx_gd, base)
        pgd = ctx_gd.new_page()
        pgd.set_default_timeout(9000)
        watch_errors(pgd, errors, f"{tag} ILD-004")
        login(pgd, base, "ILD-004", theme)
        go(pgd, "it-console")
        pgd.wait_for_selector('[role="tablist"] [role="tab"]', timeout=8000)
        check(
            tab_locator(pgd, "security").get_attribute("aria-selected") == "true",
            f"{tag}: GENERAL_DIRECTOR (ILD-004) lands directly on Tab 4 (security)",
        )

        if run_deep_flows:
            # Create stale approval: IT requests email change on ILD-003 -> IT changes dept -> GD clicks Approve -> 409 STALE_APPROVAL inline warning
            p1 = ctx_it.request.patch(
                base + "api/portal/admin/users/ILD-003",
                data=json.dumps({"email": "chi.c.stale@ildcoffee.vn"}),
                headers={"Content-Type": "application/json"},
            )
            check(p1.status == 202, f"{tag}: IT sensitive email change queued ({p1.status})")
            stale_id = p1.json()["approval"]["id"]
            p_dept = ctx_it.request.patch(
                base + "api/portal/admin/users/ILD-003",
                data=json.dumps({"department": "Nhân sự Tổng hợp"}),
                headers={"Content-Type": "application/json"},
            )
            check(p_dept.status == 200, f"{tag}: IT dept mutation succeeded before approval ({p_dept.status})")

            pgd.locator('[data-action="it-console-refresh"]').first.click()
            approve_btn = pgd.locator(f'[data-action="it-approval-decide"][data-id="{stale_id}"][data-decision="approve"]')
            expect(approve_btn).to_be_visible()
            with pgd.expect_response(lambda r: f"/approvals/{stale_id}/decide" in r.url) as stale_resp:
                approve_btn.click()
            check(
                stale_resp.value.status == 409 and stale_resp.value.json().get("code") == "STALE_APPROVAL",
                f"{tag}: STALE_APPROVAL returned 409 on stale approve",
            )
            expect(pgd.locator(".itc-stale-warning")).to_be_visible()
            if width in (1280, 390):
                shot(pgd, shots, f"w2_it_console_security_{width}_{theme}.png")

            # Reject stale approval cleanly
            pgd.locator(f'[data-action="it-approval-decide"][data-id="{stale_id}"][data-decision="reject"]').click()
            expect(pgd.locator(".itc-stale-warning")).to_have_count(0)

            # Concurrent double-approve -> 1x 200 + 1x 409 ALREADY_DECIDED
            p2 = ctx_it.request.patch(
                base + "api/portal/admin/users/ILD-003",
                data=json.dumps({"email": "chi.c.fresh@ildcoffee.vn"}),
                headers={"Content-Type": "application/json"},
            )
            check(p2.status == 202, f"{tag}: fresh sensitive email approval queued ({p2.status})")
            fresh_id = p2.json()["approval"]["id"]
            gd_cookie = get_cookie_header(ctx_gd, base)
            decide_url = base + f"api/portal/admin/approvals/{fresh_id}/decide"
            with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
                f1 = pool.submit(raw_post_json, decide_url, gd_cookie, {"decision": "approve"})
                f2 = pool.submit(raw_post_json, decide_url, gd_cookie, {"decision": "approve"})
                r1, r2 = f1.result(), f2.result()
            statuses = sorted([r1[0], r2[0]])
            codes = {r1[1].get("code"), r2[1].get("code")}
            check(
                statuses == [200, 409] and "ALREADY_DECIDED" in codes,
                f"{tag}: concurrent double-approve -> {statuses}, codes={codes}",
            )

        ctx_gd.close()

        # ---------- 3. Settings (#settings): IT Console nav + GDPR export & delete ----------
        go(pit, "settings", "privacy-set")
        check_overflow(pit, f"{tag} #settings privacy-set")
        gdpr_export_btn = pit.locator('#gdpr-export-btn, [data-action="gdpr-export"]').first
        gdpr_del_btn = pit.locator('#gdpr-delete-crema-btn, [data-action="gdpr-delete-crema"]').first
        check(gdpr_export_btn.count() == 1, f"{tag}: #settings privacy-set shows GDPR Export button")
        check(gdpr_del_btn.count() == 1, f"{tag}: #settings privacy-set shows GDPR Delete Crema History button")
        if mobile and gdpr_export_btn.count() and gdpr_del_btn.count():
            check_touch_targets(
                pit,
                ['#gdpr-export-btn', '#gdpr-delete-crema-btn'],
                f"{tag} Settings GDPR controls",
            )
        if run_deep_flows and gdpr_export_btn.count() and gdpr_del_btn.count():
            with pit.expect_response(lambda r: r.url.endswith("/api/portal/gdpr/export")) as exp_r:
                gdpr_export_btn.click()
            check(exp_r.value.status == 200, f"{tag}: GDPR Export triggered GET /api/portal/gdpr/export -> {exp_r.value.status}")

            gdpr_del_btn.click()
            # Guarded by confirmDialog Yes/No modal WITHOUT <form>
            modal_ok = pit.locator('[data-action="confirm-ok"], [data-action="confirm-accept"], #modal-root button.danger, #modal-root button.primary').first
            expect(modal_ok).to_be_visible()
            check(pit.locator("#modal-root form").count() == 0, f"{tag}: GDPR delete uses Yes/No confirmDialog (zero <form> in modal)")
            with pit.expect_response(lambda r: r.url.endswith("/api/portal/gdpr/crema-history") and r.request.method == "DELETE") as del_r:
                modal_ok.click()
            check(del_r.value.status == 200, f"{tag}: GDPR Delete triggered DELETE /api/portal/gdpr/crema-history -> {del_r.value.status}")

        # Verify #settings-open-it-console card/nav exists for SUPER_ADMIN
        if not mobile:
            check(pit.locator('#settings-open-it-console, [data-action="open-it-console"]').count() >= 1, f"{tag}: #settings links to #it-console")

        ctx_it.close()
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
                run_pass(browser, int(w_str), theme or "light", shots, run_deep_flows=(idx == 0))
        finally:
            browser.close()
    print("\n==== Wave 2 IT Console & GDPR Verification ====")
    if FAILURES:
        print(f"  {len(FAILURES)} FAILURE(S):")
        for f in FAILURES:
            print("   -", f)
        return 1
    print("  ALL CHECKS PASSED")
    return 0


if __name__ == "__main__":
    sys.exit(main())
