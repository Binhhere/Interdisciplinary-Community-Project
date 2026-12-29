"""Browser regression for overview, Candidate Pool, mobile moderation and settings."""

from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import re

from playwright.sync_api import expect, sync_playwright
from verify_recruitment_e2e import Quiet


def verify(page, width, lang, theme, role):
    errs = []
    page.on("pageerror", lambda err: errs.append(str(err)))
    page.wait_for_selector("#login-form", state="attached")
    ident = page.evaluate("""role => [...document.querySelector('#login-username').options]
      .map(o => o.value).find(id => id && (role === 'HR_MANAGER' ? hasRole(person(id), role)
      : hasRole(person(id), 'ENGINEER', 'EMPLOYEE_FACTORY')))""", role)
    page.select_option("#login-username", ident)
    page.evaluate("document.querySelector('#login-form').requestSubmit()")
    page.wait_for_function("id => state.userId === id", arg=ident)
    page.evaluate("""([lang, theme]) => {
      Settings.data.lang = lang; applyLocale(lang);
      Settings.data.theme = theme; Settings.data.motion = 'reduce'; Settings.applyTheme();
    }""", [lang, theme])
    mobile = page.evaluate("isMobileShell()")
    page.evaluate("go('home')")
    if role == "HR_MANAGER":
        expect(page.locator("#page")).to_contain_text(re.compile(
            r"Trễ\s+\d+\s+ngày" if lang == "vi" else r"\d+\s+days?\s+late"))
        expect(page.locator("#page")).to_contain_text(re.compile(
            r"Còn\s+\d+\s+ngày" if lang == "vi" else r"\d+\s+days?\s+left"))

    page.evaluate("go('recruitment')")
    job = page.locator('#page [data-action="set-recruit-subtab"][data-tab="jobs"]')
    pool = page.locator('#page [data-action="set-recruit-subtab"][data-tab="pool"]')
    select = page.locator("#recruit-dept-filter")
    job.click()
    jobs = set(select.locator("option").evaluate_all("nodes => nodes.map(o => o.value)"))
    pool.click()
    cta = page.locator('#page [data-action="open-talent-pool-new"]')
    expect(cta).to_have_count(1)
    if mobile:
        expect(cta.locator("span")).to_be_visible()
        assert cta.bounding_box()["height"] >= 44
    cta.press("Enter")
    expect(page.locator("#tp-dept")).to_be_visible()

    if role == "HR_MANAGER":
        form_options = page.locator("#tp-dept option").evaluate_all("nodes => nodes.map(o => o.value)")
        dept = next(value for value in form_options if value not in jobs)
        page.evaluate("go('recruitment')")
        pool.click()
        # Run an unposted department and an unspecified record in this browser only.
        page.evaluate("""dept => {
          const first = db.talentPool[0];
          db.talentPool = [
            {...first, id:'QA-UI-DEPT', candidate:'QA Department', desiredDept:dept},
            {...first, id:'QA-UI-NONE', candidate:'QA Unspecified', desiredDept:''},
            ...db.talentPool
          ];
          renderPage(true);
        }""", dept)
        select.select_option(dept)
        expect(page.get_by_text("QA Department", exact=True)).to_be_visible()
        expect(page.get_by_text("QA Unspecified", exact=True)).to_have_count(0)
        job.click()
        expect(select).to_have_value("all")
        pool.click()
        page.evaluate("lang=>{Settings.data.lang=lang;applyLocale(lang);renderPage(true)}",
                      "en" if lang == "vi" else "vi")
        expect(select).to_have_value(dept)
        select.select_option("pool:unspecified")
        expect(page.get_by_text("QA Unspecified", exact=True)).to_be_visible()
        page.evaluate("db.talentPool=db.talentPool.filter(p=>p.id!=='QA-UI-NONE');renderPage(true);")
        expect(select).to_have_value("all")
        page.evaluate("lang=>{Settings.data.lang=lang;applyLocale(lang);renderPage(true)}", lang)

    page.evaluate("go('recognition')")
    pending = page.locator('#page [data-action="recognition-tab"][data-tab="pending"]')
    if role == "HR_MANAGER":
        expect(pending).to_be_visible()
        if mobile:
            tabs = page.locator(".recognition-approval-tabs .m-chip")
            expect(tabs).to_have_count(4)
            for tab in tabs.all():
                rect = tab.bounding_box()
                assert rect["height"] >= 44 and rect["x"] >= 0 and rect["x"] + rect["width"] <= width
        route = page.evaluate("location.hash")
        pending.press("Enter")
        expect(pending).to_be_focused()
        expect(page.locator("#wall-cards .thank-card")).not_to_have_count(0)
        assert page.evaluate("location.hash") == route
    else:
        expect(pending).to_have_count(0)

    page.evaluate("go('settings', 'account-set')")
    expect(page.get_by_text("Appearance" if lang == "en" else "Chế độ hiển thị", exact=True)).to_be_visible()
    if mobile:
        expect(page.get_by_role("heading", level=1, name=(
            "Account & Security" if lang == "en" else "Tài khoản và bảo mật"))).to_have_count(1)
        expect(page.locator("#page .settings-group-title, #page .settings-group-desc")).to_have_count(0)
    other_theme = "light" if theme == "dark" else "dark"
    page.locator(f'#page [data-key="theme"][data-val="{other_theme}"]').click()
    page.wait_for_function("dark => (document.documentElement.dataset.night === 'true') === dark",
                           arg=other_theme == "dark")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
    assert not errs, errs
    print(f"{width} {lang}/{theme} {role}: PASS", flush=True)


def run(browser, base):
    for width, lang, theme, role in [
        (1280, "vi", "light", "HR_MANAGER"), (768, "en", "dark", "HR_MANAGER"),
        (390, "vi", "dark", "HR_MANAGER"), (390, "en", "light", "ENGINEER"),
    ]:
        page = browser.new_page(viewport={"width": width, "height": 875}, color_scheme=theme,
                                has_touch=width <= 768, reduced_motion="reduce")
        page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
        page.goto(base + "?demo=1", wait_until="domcontentloaded")
        verify(page, width, lang, theme, role)
        page.close()


def main():
    directory = Path("apps/portal").resolve()
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(directory))) as http:
        Thread(target=http.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(channel="chrome")
                run(browser, f"http://127.0.0.1:{http.server_port}/")
                browser.close()
        finally:
            http.shutdown()


if __name__ == "__main__":
    main()
