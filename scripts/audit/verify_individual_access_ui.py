"""Verify individual sign-in and anonymous lookup through the built portal on loopback.

Run after python apps/portal/build.py:
    python scripts/audit/verify_individual_access_ui.py [--shots DIRECTORY]

Requires Node.js, Python Playwright and Chrome or Playwright Chromium. Accounts,
tickets and sessions live in a temporary data directory. External requests are blocked.
"""

from __future__ import annotations

import argparse
from contextlib import contextmanager
import os
from pathlib import Path
import re
import secrets
import subprocess
import tempfile
import time

from playwright.sync_api import Error, expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
PORTAL = ROOT / "apps" / "portal"
SESSION = "/api/portal-auth/session"
TICKETS = "/api/portal/tickets"
SENDER = "ILD-001"
KEY_HOLDER = "ILD-006"
LOGIN = "#login-form"
LOGIN_USER = "#login-username"
LOGIN_PASSWORD = "#login-password"
LOOKUP = "#lookup-form"
LOOKUP_KEY = "#lookup-key"
RECEIPT_KEY = "#ticket-lookup-key-value"


@contextmanager
def local_portal(passwords, *, customer_demo=False):
    with tempfile.TemporaryDirectory(prefix="ild-access-ui-") as temporary:
        directory = Path(temporary)
        env = {
            **{
                key: value for key, value in os.environ.items()
                if not key.upper().startswith(("PORTAL_", "RAILWAY_", "CREMA_", "NEWS_DEMO_"))
            },
            "NODE_ENV": "test",
            "PORTAL_DEMO_AUTH": "0",
            "PORTAL_BIND_HOST": "127.0.0.1",
            "PORTAL_DATA_DIR": str(directory / "data"),
            "PORTAL_DISABLE_RATE_LIMIT": "1",
            "CREMA_BACKEND_URL": "http://127.0.0.1:1",
            "NEWS_DEMO_SYNC": "0",
            "PORT": "0",
        }
        for employee_id, password in passwords.items():
            result = subprocess.run(
                ["node", str(PORTAL / "server" / "provision-credential.server.mjs"), employee_id],
                env=env, input=f"{password}\n", text=True, encoding="utf-8",
                errors="replace", capture_output=True, timeout=20,
            )
            assert result.returncode == 0, f"Could not provision test account {employee_id}"

        state_file = directory / "data" / "portal-state.json"
        secure_state = state_file.read_bytes() if customer_demo else None
        launch = ["node", str(PORTAL / "server.mjs")]
        if customer_demo:
            launch.append("--customer-demo")
            env.update(NODE_ENV="production", RAILWAY_PROJECT_ID="fixture-only")

        log_path = directory / "server.log"
        with log_path.open("wb") as log:
            with subprocess.Popen(
                launch, env=env, stdout=log,
                stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL,
            ) as server:
                try:
                    deadline = time.monotonic() + 10
                    while time.monotonic() < deadline and server.poll() is None:
                        match = re.search(r"listening on (http://127\.0\.0\.1:\d+)", log_path.read_text(encoding="utf-8", errors="replace"))
                        if match:
                            yield match[1]
                            if customer_demo:
                                assert state_file.read_bytes() == secure_state, "Customer demo modified the secure data directory"
                            return
                        time.sleep(0.05)
                    raise RuntimeError("The test server failed to start on loopback")
                finally:
                    if server.poll() is None:
                        server.kill()


@contextmanager
def new_page(browser, base, width):
    with browser.new_context(
        viewport={"width": width, "height": 900},
        is_mobile=width <= 768,
        has_touch=width <= 768,
        reduced_motion="reduce",
        service_workers="block",
    ) as context:
        context.route("**/*", lambda route: route.continue_() if route.request.url.startswith(base + "/") else route.abort())
        page = context.new_page()
        page.set_default_timeout(7000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        yield page
        assert not errors, f"{width}px: uncaught browser error: {errors[0]}"


def post_response(page, base, endpoint):
    return page.expect_response(
        lambda response: response.url == base + endpoint and response.request.method == "POST"
    )


def assert_session(page, base, employee_id=None):
    response = page.request.get(base + SESSION)
    assert response.ok, f"Session endpoint returned {response.status}"
    payload = response.json()
    assert payload["authenticated"] is (employee_id is not None)
    assert payload.get("userId") == employee_id
    assert payload.get("demoAuth") is False, "Secure server must ignore the static demo query flag"


def assert_layout(page, width, *controls):
    dimensions = page.evaluate("""() => {
        const root = document.documentElement;
        return [root.clientWidth, Math.max(root.scrollWidth, document.body.scrollWidth)];
    }""")
    assert dimensions[1] <= dimensions[0] + 1, f"{width}px: page overflows horizontally {dimensions}"
    for selector in controls:
        control = page.locator(selector)
        expect(control).to_be_visible()
        bounds = control.bounding_box()
        assert bounds["x"] >= -1 and bounds["x"] + bounds["width"] <= dimensions[0] + 1, (
            f"{width}px: {selector} extends past the viewport"
        )
        if width <= 768:
            assert bounds["height"] >= 44 and bounds["width"] >= 44, (
                f"{width}px: {selector} touch area measures {bounds['width']:.0f} × {bounds['height']:.0f}px"
            )
        control.click(trial=True)


def shot(page, shots, width, name, *masks):
    if shots:
        page.screenshot(
            path=shots / f"{width}-{name}.png",
            mask=[page.locator(selector) for selector in masks],
            mask_color="#1f385c", animations="disabled", full_page=True,
        )


def assert_absent_from_storage(page, *secrets_to_check):
    persisted = page.evaluate("""() => {
        const values = [];
        for (const storage of [localStorage, sessionStorage]) {
            for (let index = 0; index < storage.length; index++) {
                const name = storage.key(index);
                values.push(name, storage.getItem(name));
            }
        }
        return values;
    }""", list(secrets_to_check))
    for secret in secrets_to_check:
        assert not any(secret in value for value in persisted), (
            f"Sensitive anonymous ticket value was stored by the browser: {secret[:12]}"
        )


def sign_in(page, base, employee_id, password, status=200):
    form = page.locator(LOGIN)
    form.locator(LOGIN_USER).fill(employee_id)
    form.locator(LOGIN_PASSWORD).fill(password)
    with post_response(page, base, SESSION) as login:
        form.locator('button[type="submit"]').click()
    assert login.value.status == status, f"Sign-in endpoint returned {login.value.status}, expected {status}"
    if status == 200:
        page.wait_for_function("id => state.userId === id", arg=employee_id)
        expect(page.locator("#page")).to_be_visible()
        assert_session(page, base, employee_id)
        session = next((cookie for cookie in page.context.cookies() if cookie["name"] == "ild_portal_session"), None)
        assert session and session["httpOnly"], "Successful sign-in needs an HttpOnly session cookie"
    else:
        expect(form).to_be_visible()
        expect(form.get_by_role("alert")).to_be_visible()
        assert_session(page, base)
        assert page.request.get(base + "/api/portal/state").status == 401


def open_tickets(page, width):
    tabbar_link = page.locator('.tabbar a[href="#tickets"]')
    topnav_link = page.locator('.topnav-links a[href="#tickets"]')
    if width < 768 and tabbar_link.is_visible():
        tabbar_link.click()
    elif topnav_link.is_visible():
        topnav_link.click()
    elif tabbar_link.is_visible():
        tabbar_link.click()
    else:
        page.evaluate("go('tickets')")
    page.wait_for_function("location.hash === '#tickets'")


def create_anonymous_ticket(page, base, width, title, shots):
    open_tickets(page, width)
    page.locator('#page [data-action="new-ticket"]').last.click()
    form = page.locator("#ticket-form")
    form.locator('[data-action="select-ticket-type"][data-type="report"]').click()
    form.locator("#ticket-title").fill(title)
    form.locator("#ticket-body").fill("Dữ liệu giả lập để kiểm tra tra cứu phiếu báo cáo.")
    with post_response(page, base, TICKETS) as create:
        form.locator('button[type="submit"]').click()
    assert create.value.status == 201, f"Ticket endpoint returned {create.value.status}"
    ticket = create.value.json()
    assert ticket["anonymous"] is True
    assert "lookupOwnerId" not in ticket and "lookupKeyDigest" not in ticket
    assert ticket.get("creator") is None
    receipt = page.locator("#ticket-lookup-receipt")
    expect(receipt).to_be_visible()
    expect(page.locator(RECEIPT_KEY)).to_be_visible()
    key = page.locator(RECEIPT_KEY).input_value()
    assert key and key == ticket["lookupKey"], "Receipt does not show the key issued by the server"
    assert receipt.locator("xpath=ancestor::*[@role='dialog']").count() == 0, "Ticket receipt should be inline"
    assert_absent_from_storage(page, title, "Dữ liệu giả lập để kiểm tra tra cứu phiếu báo cáo.", key)
    shot(page, shots, width, "receipt", RECEIPT_KEY)
    if width == 390:
        assert "Lưu mã phiếu và khóa tra cứu" in page.locator("#page").inner_text(), (
            "Anonymous ticket receipt must tell the sender to save both values"
        )
        copy_code = f'[data-action="copy-code"][data-code="{ticket["code"]}"]'
        copy_key = '[data-action="copy-ticket-lookup-key"]'
        assert_layout(page, width, copy_code, copy_key)
        page.context.grant_permissions(["clipboard-read", "clipboard-write"], origin=base)
        for selector, expected in ((copy_code, ticket["code"]), (copy_key, key)):
            page.locator(selector).tap()
            page.wait_for_function("text => navigator.clipboard.readText().then(value => value === text)", arg=expected)
        print("390px: receipt identifies and copies both values needed for anonymous lookup", flush=True)
    return ticket["code"], key


def verify_lookup(page, base, width, title, code, key, shots):
    open_tickets(page, width)
    page.locator('#page [data-action="lookup-ticket"]').click()
    form = page.locator(LOOKUP)
    submit = f'{LOOKUP} button[type="submit"]'
    if width == 1280:
        expect(form).to_be_visible()
        page.evaluate("openScanner('ticket')")
        page.wait_for_function("location.hash.startsWith('#scan/')")
        expect(page.locator('#page')).to_have_attribute('data-route', 'scan')
    assert_layout(page, width, "#lookup-code", LOOKUP_KEY, submit)
    assert form.locator("xpath=ancestor::*[@role='dialog']").count() == 0, "Ticket lookup should be inline"
    assert page.request.get(f"{base}{TICKETS}/{code}").status == 403
    form.locator("#lookup-code").fill(code)
    form.locator(LOOKUP_KEY).fill(secrets.token_urlsafe(24))
    with post_response(page, base, f"{TICKETS}/{code}/lookup") as rejected:
        page.locator(submit).click()
    assert rejected.value.status == 403, f"Wrong lookup key returned {rejected.value.status}"
    expect(form.get_by_role("alert")).to_be_visible()
    expect(page.get_by_text(title, exact=True)).to_have_count(0)
    shot(page, shots, width, "lookup", LOOKUP_KEY)

    with post_response(page, base, f"{TICKETS}/{code}/lookup-key") as renewal:
        page.locator("#ticket-lookup-renew").click()
    assert renewal.value.status == 403, f"Non-owner key renewal returned {renewal.value.status}"
    expect(page.locator(RECEIPT_KEY)).to_have_count(0)

    form.locator(LOOKUP_KEY).fill(key)
    with post_response(page, base, f"{TICKETS}/{code}/lookup") as looked_up:
        page.locator(submit).click()
    assert looked_up.value.status == 200, f"Valid lookup key returned {looked_up.value.status}"
    assert looked_up.value.json().get("viewerScope") == "lookup"
    expect(page.locator("#page").get_by_text(title, exact=True)).to_be_visible()
    expect(page.locator("#rating-form")).to_have_count(0)
    expect(page.locator("#ticket-lookup-renew")).to_have_count(0)
    assert_absent_from_storage(page, title, key)
    shot(page, shots, width, "lookup-result", LOOKUP_KEY, RECEIPT_KEY)
    if width == 1280:
        page.go_back()
        expect(page.locator('#page')).to_have_attribute('data-route', 'scan')
    else:
        open_tickets(page, width)
    expect(page.get_by_text(title, exact=True)).to_have_count(0)
    assert page.evaluate("state.ticketLookupKey === null"), "Leaving the ticket must discard the lookup key"


def run_case(browser, base, width, passwords, shots):
    title = f"Kiểm tra phiếu ẩn danh {width}px"
    with new_page(browser, base, width) as page:
        page.goto(base + "?demo=1", wait_until="domcontentloaded")
        expect(page.locator(LOGIN_USER)).to_have_js_property("tagName", "INPUT")
        expect(page.locator(LOGIN_PASSWORD)).to_have_attribute("type", "password")
        assert_layout(page, width, LOGIN_USER, LOGIN_PASSWORD, f'{LOGIN} button[type="submit"]')
        shot(page, shots, width, "login", LOGIN_USER, LOGIN_PASSWORD)
        sign_in(page, base, SENDER, "Incorrect-fixture-password1!", status=401)
        sign_in(page, base, SENDER, passwords[SENDER])
        page.reload(wait_until="domcontentloaded")
        expect(page.locator("#page")).to_be_visible()
        assert_session(page, base, SENDER)
        code, key = create_anonymous_ticket(page, base, width, title, shots)

    with new_page(browser, base, width) as page:
        page.goto(base + "?demo=1", wait_until="domcontentloaded")
        assert_session(page, base)
        sign_in(page, base, KEY_HOLDER, passwords[KEY_HOLDER])
        verify_lookup(page, base, width, title, code, key, shots)
    print(f"{width}px: individual sign-in and anonymous lookup PASS", flush=True)


def verify_shared_device_reload(browser, base, password):
    with new_page(browser, base, 390) as page:
        page.goto(base, wait_until="domcontentloaded")
        expect(page.locator(LOGIN)).to_be_visible()
        login = page.request.post(base + SESSION, data={
            "userId": SENDER, "password": password, "sharedDevice": True,
        })
        assert login.ok
        assert "max-age=" not in login.headers["set-cookie"].lower()
        assert_session(page, base, SENDER)
        with page.expect_response(lambda response: response.url == base + SESSION and response.request.method == "DELETE") as logout:
            page.reload(wait_until="domcontentloaded")
        assert logout.value.ok
        expect(page.locator(LOGIN)).to_be_visible()
        assert_session(page, base)
    print("390px: shared-device session is revoked on reload PASS", flush=True)


def select_demo_role(page, base, employee_id, role):
    page.goto(base, wait_until="domcontentloaded")
    expect(page.locator(LOGIN_USER)).to_have_js_property("tagName", "SELECT")
    expect(page.locator(LOGIN_PASSWORD)).to_have_count(0)
    roles = page.locator(LOGIN_USER + " option").evaluate_all("options => options.map(option => option.value)")
    assert roles == ["ILD-001", "ILD-002", "ILD-003", "ILD-004", "ILD-008"], roles
    page.select_option(LOGIN_USER, employee_id)
    with post_response(page, base, SESSION) as signed_in:
        page.locator(LOGIN + ' button[type="submit"]').click()
    assert signed_in.value.ok
    session = signed_in.value.json()
    assert session["demoAuth"] is True and session["role"] == role
    expect(page.locator("#page")).to_be_visible()


def verify_customer_demo(browser, base, shots):
    for width, employee, role in (
        (1280, "ILD-004", "GENERAL_DIRECTOR"),
        (1024, "ILD-002", "HR_HANDLER"),
        (768, "ILD-008", "SUPER_ADMIN"),
        (390, SENDER, "EMPLOYEE_FACTORY"),
    ):
        with new_page(browser, base, width) as page:
            page.goto(base, wait_until="domcontentloaded")
            assert_layout(page, width, LOGIN_USER, LOGIN + ' button[type="submit"]')
            shot(page, shots, width, "customer-demo-login")
            select_demo_role(page, base, employee, role)
            print(f"{width}px: customer demo role picker signs in as {role} without a password PASS", flush=True)

    title = "Kiểm tra khu vực demo riêng trên cùng trình duyệt"
    with new_page(browser, base, 390) as customer, new_page(browser, base, 390) as visitor:
        select_demo_role(customer, base, SENDER, "EMPLOYEE_FACTORY")
        create_anonymous_ticket(customer, base, 390, title, None)
        assert customer.request.delete(base + SESSION).ok
        select_demo_role(customer, base, "ILD-003", "HR_MANAGER")
        tickets = customer.request.get(base + TICKETS).json()
        assert any(ticket["title"] == title for ticket in tickets), "Changing roles lost the demo ticket"
        select_demo_role(visitor, base, "ILD-003", "HR_MANAGER")
        tickets = visitor.request.get(base + TICKETS).json()
        assert all(ticket["title"] != title for ticket in tickets), "A separate visitor can see the demo ticket"
        assert visitor.request.get(base + "/api/crema/health").status == 503
    print("390px: demo ticket survives role change and stays in its browser sandbox PASS", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--shots", type=Path, help="Write masked screenshots outside the repository")
    args = parser.parse_args()
    shots = args.shots.resolve() if args.shots else None
    if shots:
        if shots.is_relative_to(ROOT):
            parser.error("--shots must point outside the repository")
        shots.mkdir(parents=True, exist_ok=True)
    assert (PORTAL / "index.html").is_file(), "Build the portal first with python apps/portal/build.py"
    passwords = {employee_id: f"Audit-{secrets.token_hex(12)}-1!" for employee_id in (SENDER, KEY_HOLDER)}
    with local_portal(passwords) as base, sync_playwright() as playwright:
        try:
            browser = playwright.chromium.launch(channel="chrome")
        except Error:
            browser = playwright.chromium.launch()
        try:
            for width in (1280, 1024, 768, 390):
                run_case(browser, base, width, passwords, shots)
            verify_shared_device_reload(browser, base, passwords[SENDER])
            with local_portal(passwords, customer_demo=True) as demo_base:
                verify_customer_demo(browser, demo_base, shots)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
