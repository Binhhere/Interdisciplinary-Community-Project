"""Exercise seeded recognition approval and persisted preferences in disposable browser tabs."""
from functools import partial
from http.server import ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

from verify_recruitment_e2e import Quiet


def sign_in(page, uid):
    page.locator("#login-username").select_option(uid)
    page.locator("#login-form button[type=submit]").click()
    page.wait_for_function("id=>state.userId===id", arg=uid)


def route(page, name, param=None):
    page.evaluate("([name,param])=>go(name,param)", [name, param])
    page.wait_for_function("name=>document.querySelector('#page')?.dataset.route===name", arg=name)


def prefs(page, lang, theme):
    for key,value in (("lang",lang),("theme",theme)):
        button = page.locator(f'#page button[data-action="set-pref"][data-key="{key}"][data-val="{value}"]')
        button.click()
        expect(button).to_have_class("mode-tab active")
    expect(page.locator("html")).to_have_attribute("lang", lang)
    page.wait_for_function("dark=>(document.documentElement.dataset.night==='true')===dark", arg=theme=="dark")


def moderator_and_employee(page):
    return page.evaluate("""() => {
        const ids=[...document.querySelector('#login-username').options].map(o=>o.value).filter(Boolean);
        const hr=ids.find(id=>hasRole(person(id),'HR_MANAGER'));
        const pending=db.cards.find(c=>c.visibility==='public' && c.status==='pending' && ids.some(id=>
            hasRole(person(id),'EMPLOYEE_FACTORY','ENGINEER') && !moderator(person(id)) && id!==c.sender && id!==c.recipient));
        const employee=ids.find(id=>hasRole(person(id),'EMPLOYEE_FACTORY','ENGINEER') && !moderator(person(id)) &&
            id!==pending?.sender && id!==pending?.recipient);
        return [hr,employee,pending?.id];
    }""")


def verify(context, base, width, lang, theme):
    h = context.new_page()
    page_errors = []
    h.on("pageerror", lambda err: page_errors.append(str(err)))
    h.goto(base + "?demo=1", wait_until="domcontentloaded", timeout=20000)
    h.wait_for_selector("#login-form")
    moderator, employee, card = moderator_and_employee(h)
    assert all([moderator, employee, card]), "Expected existing seeded roles and a public pending card"
    sign_in(h, moderator)
    route(h, "settings", "account-set")
    prefs(h, lang, theme)
    route(h, "recognition")
    h_pending = h.locator('#page button[data-action="recognition-tab"][data-tab="pending"]')
    h_wall = h.locator('#page button[data-action="recognition-tab"][data-tab="wall"]')
    pending_card = h.locator(f'#wall-cards article[data-card="{card}"]')
    h_pending.click()
    expect(h_pending).to_be_focused()
    expect(pending_card.locator(".wall-note-status")).to_have_attribute("data-status", "pending")
    count_before = int(h_pending.locator('.num').inner_text())

    e = context.new_page()
    e.on("pageerror", lambda err: page_errors.append(str(err)))
    e.goto(base + "?demo=1", wait_until="domcontentloaded", timeout=20000)
    e.wait_for_selector("#login-form")
    sign_in(e, employee)
    route(e, "recognition")
    expect(e.locator('#page button[data-action="recognition-tab"][data-tab="wall"]')).to_be_visible()
    public_card = e.locator(f'#wall-cards article[data-card="{card}"]')
    expect(e.locator('#page button[data-tab="pending"]')).to_have_count(0)
    expect(public_card).to_have_count(0)
    assert e.evaluate("card=>!canReadCard(db.cards.find(c=>c.id===card),currentUser())", card)

    approve = pending_card.locator('[data-action="approve-card"]')
    expect(approve).to_be_visible()
    if width <= 390:
        assert approve.bounding_box()["height"] >= 44
        approve.tap()
    else:
        approve.press("Enter")
    expect(pending_card).to_have_count(0)
    expect(h_pending.locator('.num')).to_have_text(str(count_before - 1))
    h_wall.click()
    expect(pending_card.locator(".wall-note-status")).to_have_attribute("data-status", "approved")
    expect(pending_card.locator('[data-action="approve-card"]')).to_have_count(0)
    assert h.evaluate("([id,user])=>db.cards.some(c=>c.id===id && c.status==='approved' && c.moderator===user)", [card,moderator])
    # The employee tab sees the browser-local storage update without signing in again.
    expect(public_card.locator(".wall-note-status")).to_have_attribute("data-status", "approved")
    assert e.evaluate("id=>state.userId===id", employee)
    e.reload(wait_until="domcontentloaded")
    expect(public_card).to_be_visible()
    expect(public_card.locator(".wall-note-status")).to_have_attribute("data-status", "approved")

    route(h, "settings", "account-set")
    target_lang = 'en' if lang=='vi' else 'vi'
    target_theme = 'light' if theme=='dark' else 'dark'
    prefs(h, target_lang, target_theme)
    h.reload(wait_until="domcontentloaded")
    expect(h.locator("html")).to_have_attribute("lang", target_lang)
    h.wait_for_function("dark=>(document.documentElement.dataset.night==='true')===dark", arg=target_theme=="dark")
    for key,val in (("lang",target_lang),("theme",target_theme)):
        expect(h.locator(f'#page button[data-key="{key}"][data-val="{val}"]')).to_have_class("mode-tab active")
    expect(h.locator("#page .setting-label").filter(has_text='Appearance' if target_lang=='en' else 'Chế độ hiển thị')).to_be_visible()
    assert not page_errors, page_errors
    print(f'{width} {lang}/{theme}: seeded approval, employee wall sync, reload, and Settings persistence PASS',flush=True)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(Path("apps/portal").resolve()))) as http:
        Thread(target=http.serve_forever, daemon=True).start()
        base = f'http://127.0.0.1:{http.server_port}/'
        try:
            with sync_playwright() as api:
                binary = os.environ.get("ILD_RECOGNITION_BROWSER")
                browser = api.chromium.launch(**({"executable_path":binary} if binary else {"channel":"chrome"}))
                for width, lang, theme in ((390,"vi","dark"),(1280,"en","light")):
                    context = browser.new_context(viewport={"width":width,"height":850}, has_touch=width<768,
                                                  color_scheme=theme, reduced_motion="reduce")
                    context.set_default_timeout(5500)
                    context.route("**/*",lambda r: r.continue_() if r.request.url.startswith(base) and not r.request.url.startswith(base+"api/") else r.abort())
                    try:
                        verify(context,base,width,lang,theme)
                    finally:
                        context.close()
        finally:
            http.shutdown()
