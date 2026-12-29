"""Exercise a named ticket through the demo's actual desktop and phone controls.

Run from the repository root after python apps/portal/build.py:
    python scripts/audit/verify_ticket_workflow.py
Requires Playwright and Chrome (or set ILD_TICKET_BROWSER to a Chromium binary).
Only fresh loopback browser contexts are used; no backend or real records are touched.
"""
from functools import partial
from http.server import ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
from threading import Thread

from playwright.sync_api import expect, sync_playwright

from verify_recruitment_e2e import Quiet


PAGE = "#page"
INTERNAL_TAB = '[data-action="ticket-detail-tab"][data-tab="internal"]'
CLOSE = '[data-action="request-close-ticket"]'
PUBLIC_REPLY = "QA public reply: The demo allowance has been checked."
PRIVATE_NOTE = "QA internal only: Follow up on the demo reconciliation."
RATING_COMMENT = "QA rating: Clear and helpful."


def sign_in(page, role):
    form = page.locator("#login-form")
    expect(form).to_be_visible()
    user = form.locator("#login-username").evaluate(
        "(field, role) => [...field.options].find(o => role.includes(person(o.value)?.role))?.value",
        [role] if role != "ENGINEER" else ["ENGINEER", "EMPLOYEE_FACTORY"],
    )
    assert user, f"Missing demo account for {role}"
    form.locator("#login-username").select_option(user)
    form.locator('button[type="submit"]').click()
    expect(page.locator(PAGE)).to_be_visible()
    page.wait_for_function("user => currentUser()?.id === user", arg=user)
    return user


def open_queue(page, mobile):
    nav = ".tabbar" if mobile else ".topnav-links"
    page.locator(f'{nav} a[href="#tickets"]').click()
    page.wait_for_url(lambda url: url.endswith("#tickets"))


def sign_out(page, mobile):
    if mobile:
        page.locator('.tabbar a[href="#more"]').click()
        page.locator('.mobile-more-logout [data-action="logout"]').click()
    else:
        page.locator('#topnav [data-action="profile-menu"]').click()
        page.locator('.profile-popover [data-action="logout"]').click()
    expect(page.locator("#login-form")).to_be_visible()


def assert_ticket(page, ticket_id, expected):
    actual = page.evaluate(
        """id => {
            const t = db.tickets.find(ticket => ticket.id === id);
            if (!t) return null;
            return {
                creator:t.creator, anonymous:t.anonymous, received:t.received,
                status:t.status, team:t.primaryDept, assignee:t.assignee,
                receivedBy:t.receivedBy, pending:t.pendingClosure,
                replyCount:t.messages.length, noteCount:t.internalNotes.length,
                lastEvent:t.history.at(-1)?.event, rated:t.csat,
                ratingComment:t.csatComment, locked:!!t.lockedAt
            };
        }""",
        ticket_id,
    )
    assert actual and all(actual[key] == val for key, val in expected.items()), (expected, actual)


def run_case(page, width, lang, theme):
    mobile = width < 768
    title = f"QA {width} demo allowance verification"
    content = page.locator(PAGE)
    expect(page.locator("html")).to_have_attribute("lang", lang)
    expect(page.locator("html")).to_have_attribute("data-night", str(theme == "dark").lower())

    print(f"{width}px {lang}/{theme}: engineer sends named request", flush=True)
    engineer = sign_in(page, "ENGINEER")
    open_queue(page, mobile)
    content.locator('[data-action="new-ticket"]').last.click()
    form = content.locator("#ticket-form")
    expect(form).to_be_visible()
    expect(form.locator('[data-type="request"]')).to_have_attribute("aria-pressed", "true")
    title_field = form.locator("#ticket-title")
    body_field = form.locator("#ticket-body")
    initial_count = page.evaluate("db.tickets.length")
    form.locator('button[type="submit"]').click()
    expect(title_field).to_be_focused()
    expect(title_field).to_have_attribute("aria-invalid", "true")
    expect(body_field).to_have_attribute("aria-invalid", "true")
    assert page.evaluate("db.tickets.length") == initial_count
    title_field.fill(title)
    expect(title_field).not_to_have_attribute("aria-invalid", "true")
    expect(body_field).to_have_attribute("aria-invalid", "true")
    body = "Please verify the October allowance on the sample payroll record."
    body_field.fill(body)
    expect(body_field).not_to_have_attribute("aria-invalid", "true")
    expect(form.locator("#ticket-body-count")).to_contain_text(
        f"{len(body)} / {body_field.get_attribute('maxlength')}"
    )
    form.locator('button[type="submit"]').click()
    page.wait_for_url(re.compile(r"#ticket/[^/]+$"))
    ticket_id = page.url.rsplit("/", 1)[-1]
    expect(content.get_by_text(title, exact=True)).to_be_visible()
    assert_ticket(page, ticket_id, dict(
        creator=engineer, anonymous=False, status="new", received=False,
        pending=False, lastEvent="eventCreated",
    ))
    expect(content.locator(CLOSE)).to_have_count(0)

    print(f"{width}px: HR opens queue, assigns and receives", flush=True)
    sign_out(page, mobile)
    manager = sign_in(page, "HR_MANAGER")
    open_queue(page, mobile)
    if mobile:
        content.locator('[data-action="set-ticket-stage"][data-stage="triage"]').click()
        row = content.locator(f'[data-action="open-ticket"][data-id="{ticket_id}"]')
        expect(row).to_contain_text(title)
        row.click()
    else:
        desk = content.locator(".ticket-desk")
        desk.locator("#ticket-desk-search").fill(title)
        row = desk.locator(f'[data-action="select-ticket-desk"][data-id="{ticket_id}"]')
        expect(row).to_contain_text(title)
        row.click()
        desk.locator("#ticket-desk-search").fill("qa no matching reference")
        expect(desk.locator(".ticket-desk-detail .ticket-desk-title")).to_have_count(0)
        desk.locator(".ticket-desk-empty-action").click()
        expect(desk.locator("#ticket-desk-search")).to_be_focused()
        expect(desk.locator("#ticket-desk-search")).to_have_value("")
        row.click()
        desk.locator('[data-action="open-ticket-desk-triage"]').click()
    content.locator("#triage-primary-dept").select_option("HR")
    content.locator("#triage-assignee").select_option(manager)
    content.locator('[data-action="complete-triage"]').click()
    assert_ticket(page, ticket_id, dict(
        received=True, receivedBy=manager, team="HR", assignee=manager,
        status="progress", lastEvent="eventReceived",
    ))
    if not mobile:
        content.locator(f'.ticket-desk-actions [data-action="open-ticket"][data-id="{ticket_id}"]').click()
    page.wait_for_url(lambda url: url.endswith(f"#ticket/{ticket_id}"))
    expect(content.locator('[data-action="complete-triage"]')).to_have_count(0)

    print(f"{width}px: HR replies, adds private note and requests CSAT", flush=True)
    content.locator("#ticket-reply").fill(PUBLIC_REPLY)
    content.locator('#ticket-reply-form button[type="submit"]').click()
    expect(content.get_by_text(PUBLIC_REPLY, exact=True)).to_be_visible()
    content.locator(INTERNAL_TAB).click()
    content.locator("#internal-note-input").fill(PRIVATE_NOTE)
    content.locator('#internal-note-form button[type="submit"]').click()
    expect(content.get_by_text(PRIVATE_NOTE, exact=True)).to_be_visible()
    expect(content.get_by_text(PUBLIC_REPLY, exact=True)).to_have_count(0)
    content.locator(CLOSE).click()
    assert_ticket(page, ticket_id, dict(
        pending=True, lastEvent="eventClosure", replyCount=1, noteCount=1, locked=False,
    ))
    expect(content.locator(CLOSE)).to_have_count(0)
    expect(content.locator("#rating-form")).to_have_count(0)

    print(f"{width}px: engineer sees public reply only, rates and verifies locked record", flush=True)
    sign_out(page, mobile)
    assert sign_in(page, "ENGINEER") == engineer
    open_queue(page, mobile)
    row = content.locator(f'[data-action="open-ticket"][data-id="{ticket_id}"]')
    expect(row).to_contain_text(title)
    row.click()
    page.wait_for_url(lambda url: url.endswith(f"#ticket/{ticket_id}"))
    expect(content.get_by_text(PUBLIC_REPLY, exact=True)).to_be_visible()
    expect(content.get_by_text(PRIVATE_NOTE, exact=True)).to_have_count(0)
    expect(content.locator(INTERNAL_TAB)).to_have_count(0)
    expect(content.locator("#internal-note-form")).to_have_count(0)
    rating = content.locator("#rating-form")
    expect(rating).to_be_visible()
    star = rating.locator('[data-action="select-rating"][data-rating="4"]')
    star.click()
    expect(star).to_have_attribute("aria-pressed", "true")
    rating.locator("#csat-comment").fill(RATING_COMMENT)
    rating.locator('button[type="submit"]').click()
    expect(content.get_by_text(RATING_COMMENT, exact=True)).to_be_visible()
    assert_ticket(page, ticket_id, dict(
        locked=True, status="done", pending=False, lastEvent="eventClosed",
        rated=4, ratingComment=RATING_COMMENT, replyCount=1, noteCount=1,
    ))
    for hidden in ("#rating-form", "#ticket-reply-form", "#internal-note-form", CLOSE):
        expect(content.locator(hidden)).to_have_count(0)
    page.reload(wait_until="domcontentloaded")
    expect(content.get_by_text(RATING_COMMENT, exact=True)).to_be_visible()
    expect(content.get_by_text(PRIVATE_NOTE, exact=True)).to_have_count(0)
    expect(content.locator("#ticket-reply-form")).to_have_count(0)
    print(f"{width}px: PASS", flush=True)


def main():
    root = Path(__file__).resolve().parents[2] / "apps" / "portal"
    assert (root / "index.html").is_file(), "Build the portal first."
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(root))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{server.server_port}/"
        try:
            with sync_playwright() as playwright:
                binary = os.getenv("ILD_TICKET_BROWSER")
                launch = {"executable_path": binary} if binary else {"channel": "chrome"}
                browser = playwright.chromium.launch(**launch)
                for width, lang, theme in [(1280, "vi", "light"), (390, "en", "dark")]:
                    phone = width < 768
                    context = browser.new_context(
                        viewport={"width": width, "height": 844},
                        has_touch=phone, is_mobile=phone, color_scheme=theme,
                        reduced_motion="reduce",
                    )
                    prefs = json.dumps(json.dumps({"lang": lang, "theme": theme}))
                    context.add_init_script(
                        f"""if (!localStorage.getItem("ild-together-demo-prefs")) {{
                            localStorage.setItem("ild-together-demo-prefs", {prefs}); }}"""
                    )

                    def handle(route):
                        url = route.request.url
                        if url.startswith(f"{base}api/"):
                            return route.fulfill(status=404, body="Demo test does not use a real API")
                        if url.startswith(base):
                            return route.continue_()
                        return route.abort()

                    context.route("**/*", handle)
                    page = context.new_page()
                    page.set_default_timeout(6000)
                    errors = []
                    page.on("pageerror", lambda error: errors.append(str(error)))
                    page.goto(base + "?demo=1", wait_until="domcontentloaded")
                    run_case(page, width, lang, theme)
                    assert not errors, errors
                    context.close()
                browser.close()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
