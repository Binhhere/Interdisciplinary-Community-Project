"""Regression for News reaction disclosure, selection, feedback and focus."""
import os
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

from verify_recognition_workflow import route, sign_in
from verify_recruitment_e2e import Quiet


CASES = [(1280, 'light', 'no-preference'), (1280, 'dark', 'reduce'), (390, 'dark', 'reduce')]


def verify(page, url, width, theme, motion):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.add_init_script("""(() => {
        window.qaReactionBursts = 0;
        const animate = Element.prototype.animate;
        Element.prototype.animate = function (...args) {
            if (this.matches('.rc-emoji')) window.qaReactionBursts++;
            return animate.apply(this, args);
        };
    })()""")
    page.goto(url + '?demo=1', wait_until='domcontentloaded')
    page.wait_for_selector('#login-form')
    user = page.evaluate("""() => [...document.querySelector('#login-username').options]
        .map(o => o.value).find(id => id && hasRole(person(id), 'HR_MANAGER'))""")
    sign_in(page, user)
    route(page, 'news')
    page.locator('.story').filter(has_text='FSSC 22000').first.click()
    expect(page.locator('.news-document-reference')).to_contain_text('QA-FSSC22000-SMETA-ILD-2026')
    expect(page.locator('.news-internal-review-note, .news-article-signoff')).to_have_count(0)
    footer = page.locator('.news-reaction-bar' if width >= 768 else '.m-sticky-footer')
    expect(footer).to_have_css('border-top-width', '0px')
    heart = page.locator('.reaction-count-chip[data-key="heart"]')
    expect(heart).to_be_visible()
    page.evaluate("(night) => document.documentElement.dataset.night = String(night)", theme == 'dark')

    if width >= 768:
        trigger = page.locator('[data-action="toggle-reaction-picker"]')
        picker = page.locator('.reaction-picker-capsule')
        expect(trigger).to_have_attribute('aria-expanded', 'false')
        trigger.hover()
        expect(picker).to_be_hidden()

        before_count = int(heart.locator('.rc-num').inner_text())
        before_active = heart.get_attribute('aria-pressed') == 'true'
        after_active = str(not before_active).lower()

        trigger.click()
        expect(trigger).to_have_attribute('aria-expanded', 'true')
        expect(picker).to_be_visible()
        picker.locator('[data-key="heart"]').click()
        expect(picker).to_be_hidden()
        expect(trigger).to_have_attribute('aria-expanded', 'false')
        expect(trigger).to_be_focused()
        expect(heart).to_have_attribute('aria-pressed', after_active)
        expect(heart.locator('.rc-num')).to_have_text(str(before_count + (-1 if before_active else 1)))

        trigger.press('Enter')
        expect(picker).to_be_visible()
        page.keyboard.press('Tab')
        expect(picker.locator('button').first).to_be_focused()
        page.keyboard.press('Escape')
        expect(picker).to_be_hidden()
        expect(trigger).to_be_focused()

        trigger.press('Space')
        expect(picker).to_be_visible()
        page.locator('.news-article-title').click()
        expect(picker).to_be_hidden()
        expect(trigger).to_have_attribute('aria-expanded', 'false')

        trigger.click()
        picker.locator('button').last.focus()
        page.keyboard.press('Tab')
        expect(picker).to_be_hidden()
        expect(heart).to_be_focused()
        assert page.evaluate('() => window.qaReactionBursts') == (0 if motion == 'reduce' else 1)
        page.reload(wait_until='domcontentloaded')
        expect(heart).to_have_attribute('aria-pressed', after_active)
        expect(picker).to_be_hidden()
    else:
        expect(page.locator('.reaction-picker-capsule')).to_have_count(0)
        send_reaction = page.locator('.news-reaction-shortcut')
        clap = page.locator('.reaction-count-chip[data-key="clap"]')
        after = 'false' if send_reaction.get_attribute('aria-pressed') == 'true' else 'true'
        send_reaction.tap()
        expect(send_reaction).to_have_attribute('aria-pressed', after)
        expect(clap).to_have_attribute('aria-pressed', after)
        expect(send_reaction).to_be_focused()
        assert page.evaluate('() => window.qaReactionBursts') == 0

    page.evaluate("""() => {
        const source = db.news.find(n => n.docCode === 'QA-FSSC22000-SMETA-ILD-2026');
        db.news.push({...source, id: 'qa-private-review', status: 'pending', signedBy: 'QA review fixture'});
        go('news-article', 'qa-private-review');
    }""")
    expect(page.locator('.news-internal-review-note')).to_contain_text('QA review fixture')
    expect(page.locator('[data-action="approve-news"]')).to_be_visible()
    assert not errors, errors
    print(f'{width} {theme}/{motion}: reaction close, focus, pressed state and motion PASS', flush=True)


def main():
    root = str(Path('apps/portal').resolve())
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=root)) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        url = f'http://127.0.0.1:{server.server_port}/'
        try:
            with sync_playwright() as playwright:
                binary = os.environ.get('ILD_RECOGNITION_BROWSER')
                browser = playwright.chromium.launch(**({'executable_path': binary} if binary else {'channel': 'chrome'}))
                for width, theme, motion in CASES:
                    with browser.new_context(viewport={'width': width, 'height': 850}, has_touch=width < 768,
                                             color_scheme=theme, reduced_motion=motion) as context:
                        context.route('**/*', lambda request: request.continue_()
                                      if request.request.url.startswith(url) and not request.request.url.startswith(url + 'api/')
                                      else request.abort())
                        verify(context.new_page(), url, width, theme, motion)
        finally:
            server.shutdown()
            thread.join()


if __name__ == '__main__':
    main()
