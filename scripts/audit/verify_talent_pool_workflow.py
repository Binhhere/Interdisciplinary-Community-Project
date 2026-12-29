"""Verify the Talent Pool profile lifecycle with dummy data and isolated loopback browsers.

Run from any directory after building the portal: python scripts/audit/verify_talent_pool_workflow.py
"""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

from verify_recruitment_e2e import CV_BYTES, Quiet, click
from verify_ticket_workflow import sign_in, sign_out

PORTAL = Path(__file__).resolve().parents[2] / "apps" / "portal"
CANDIDATE = "Synthetic QA Pool Candidate"
PHONE = "0900000899"
SPECIALTY = "Updated synthetic specialty"
SUBMIT = '#talent-pool-form button[type=submit], button[type=submit][form=talent-pool-form]'


def open_pool(page, base):
    page.goto(base + "?demo=1#recruitment", wait_until="domcontentloaded")
    click(page, '[data-action=set-recruit-subtab][data-tab=pool]')


def exercise(page, base, width):
    mobile = width < 768
    sign_in(page, "ENGINEER")
    open_pool(page, base)
    click(page, '[data-action=open-talent-pool-new]')
    page.select_option("#tp-kind", "referral")
    page.fill("#tp-name", CANDIDATE)
    page.fill("#tp-phone", PHONE)
    page.fill("#tp-specialty", "Synthetic maintenance")
    page.locator("#talent-pool-cv").set_input_files({
        "name": "qa-pool.pdf", "mimeType": "application/pdf", "buffer": CV_BYTES
    })
    page.locator("#talent-pool-form [name=consent]").check()
    click(page, SUBMIT)
    page.wait_for_url(lambda url: url.endswith("#recruitment"))
    open_pool(page, base)
    profile_id = page.evaluate("name => db.talentPool.find(t => t.candidate === name)?.id", CANDIDATE)
    assert profile_id, "No submitted synthetic profile"
    click(page, f'[data-action=edit-talent-pool][data-id="{profile_id}"]')
    page.fill("#tp-specialty", SPECIALTY)
    page.locator("#talent-pool-form [name=consent]").check()
    click(page, SUBMIT)
    page.wait_for_url(lambda url: url.endswith("#recruitment"))
    open_pool(page, base)
    expect(page.locator("#page")).to_contain_text(SPECIALTY)

    # A different local formatting of the same phone must not create a second profile.
    click(page, '[data-action=open-talent-pool-new]')
    page.select_option("#tp-kind", "referral")
    page.fill("#tp-name", "Synthetic duplicate")
    page.fill("#tp-specialty", "Synthetic specialty")
    page.fill("#tp-phone", "+84" + PHONE[1:])
    click(page, SUBMIT)
    expect(page.locator("#talent-pool-form .form-error")).to_be_visible()
    assert page.evaluate("key => db.talentPool.filter(t => t.phoneKey === key).length", PHONE) == 1

    open_pool(page, base)
    sign_out(page, mobile)
    sign_in(page, "HR_MANAGER")
    open_pool(page, base)
    expect(page.locator("#page")).to_contain_text(SPECIALTY)
    with page.expect_download() as downloaded:
        click(page, f'[data-action=download-talent-pool-cv][data-id="{profile_id}"]')
    assert downloaded.value.suggested_filename == "qa-pool.pdf"
    assert downloaded.value.path().read_bytes() == CV_BYTES

    remove = page.locator(f'[data-action=delete-talent-pool][data-id="{profile_id}"]').first
    remove.click()
    click(page, ".dialog-cancel-btn")
    expect(remove).to_be_visible()

    # Fail exactly the next demo database write inside this disposable browser.
    page.evaluate("""() => {
        const original = Storage.prototype.setItem;
        Storage.prototype.setItem = function(key, value) {
            if (key === STORAGE.data) {
                Storage.prototype.setItem = original;
                throw new Error('Synthetic storage failure');
            }
            return original.call(this, key, value);
        };
    }""")
    remove.click()
    click(page, ".dialog-confirm-btn")
    expect(remove).to_be_visible()
    assert page.evaluate("id => db.talentPool.some(t => t.id === id)", profile_id)

    remove.click()
    click(page, ".dialog-confirm-btn")
    expect(remove).to_have_count(0)
    page.reload(wait_until="domcontentloaded")
    open_pool(page, base)
    expect(page.locator("#page")).not_to_contain_text(CANDIDATE)
    assert not page.evaluate("id => db.talentPool.some(t => t.id === id)", profile_id)
    print(f"{width}px PASS: upload, edit, duplicate check, download, cancel, failed-save rollback, confirm and reload", flush=True)


def main():
    assert (PORTAL / "index.html").is_file(), "Build the portal before running this suite."
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(PORTAL))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{server.server_port}/"
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(channel="chrome")
                for width in (1280, 390):
                    with browser.new_context(
                        viewport={"width": width, "height": 844}, has_touch=width < 768,
                        is_mobile=width < 768, reduced_motion="reduce"
                    ) as context:
                        def on_request(route):
                            if route.request.url.startswith(base + "api/"):
                                return route.fulfill(status=404, body="Offline demo fixture")
                            if route.request.url.startswith(base):
                                return route.continue_()
                            return route.abort()

                        context.route("**/*", on_request)
                        page = context.new_page()
                        page.set_default_timeout(8000)
                        errors = []
                        page.on("pageerror", lambda error: errors.append(str(error)))
                        page.goto(base + "?demo=1", wait_until="domcontentloaded")
                        exercise(page, base, width)
                        assert not errors, errors
                browser.close()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
