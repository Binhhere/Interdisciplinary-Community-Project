"""Check compact News category management in the built local portal."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright
from verify_recruitment_e2e import Quiet


def check(page, width, lang, theme):
    page.wait_for_selector('#login-form', state='attached')
    manager = page.evaluate("""() => [...document.querySelector('#login-username').options]
        .map(o=>o.value).find(id=>id && canManageNewsCategories(person(id)))""")
    page.select_option('#login-username', manager)
    page.evaluate("document.querySelector('#login-form').requestSubmit()")
    page.wait_for_function("id=>state.userId===id", arg=manager)
    page.evaluate("""([lang,theme])=>{ Settings.data.lang=lang; Settings.data.theme=theme;
        applyLocale(lang); Settings.applyTheme(); go('news'); }""", [lang, theme])
    page.locator('[data-action=set-news-view][data-view=pending]').first.click()
    page.locator('.news-manage-categories').click()
    manager_view = page.locator('.news-category-compact')
    expect(manager_view).to_be_visible()
    expect(page.locator('form[data-news-category-form]')).to_have_count(1)
    page.locator('#news-category-name').fill('QA original')
    page.locator('#news-category-name').press('Enter')
    rename = manager_view.locator('[data-action=edit-news-category]').filter(has_text='QA original')
    expect(rename).to_be_visible()
    cat_id = rename.get_attribute('data-id')
    rename.click()
    edit = page.locator(f'#news-category-name-{cat_id}')
    expect(edit).to_be_focused()
    expect(page.locator('form[data-news-category-form]')).to_have_count(2)
    edit.fill('QA renamed')
    edit.press('Enter')
    expect(manager_view.get_by_text('QA renamed', exact=True)).to_be_visible()
    expect(page.locator('form[data-news-category-form]')).to_have_count(1)
    manager_view.locator(f'[data-action=archive-news-category][data-id="{cat_id}"]').click()
    page.locator('.active-confirm-dialog .dialog-confirm-btn').click()
    details = manager_view.locator('details')
    expect(details).to_be_visible()
    details.locator('summary').click()
    manager_view.locator(f'[data-action=restore-news-category][data-id="{cat_id}"]').click()
    expect(manager_view.get_by_text('QA renamed', exact=True)).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
    manager_view.locator('[data-action=toggle-news-categories]').click()
    expect(manager_view).to_have_count(0)
    assert page.evaluate("state.newsView === 'pending'")
    expect(page.locator('.news-manage-categories')).to_be_focused()
    print(f'{width} {lang} {theme}: PASS', flush=True)


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet,directory=str(Path('apps/portal').resolve()))) as http:
        Thread(target=http.serve_forever, daemon=True).start()
        base=f'http://127.0.0.1:{http.server_port}/'
        try:
            with sync_playwright() as api:
                browser=api.chromium.launch(channel='chrome')
                for width, lang, tone in ((1280,'vi','light'),(1024,'en','dark'),(768,'vi','dark'),(390,'en','light')):
                    page=browser.new_page(viewport={'width':width,'height':850},has_touch=width<=768,reduced_motion='reduce')
                    page.set_default_timeout(4000)
                    page.route('**/*',lambda route: route.continue_() if route.request.url.startswith(base) else route.abort())
                    page.goto(base+'index.html?demo=1',wait_until='domcontentloaded',timeout=20000)
                    check(page,width,lang,tone)
                    page.close()
        finally:
            http.shutdown()
