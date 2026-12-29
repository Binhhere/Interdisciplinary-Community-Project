"""Responsive layout, native progress and controls of the Recognition masthead."""
import os
import sys
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright
from verify_recognition_workflow import prefs, route, sign_in
from verify_recruitment_e2e import Quiet, fit_layout

CASES = [(1280, 'vi', 'light'), (1024, 'en', 'dark'), (768, 'en', 'light'),
         (844, 'en', 'dark'), (390, 'vi', 'dark'), (320, 'en', 'dark'), (320, 'vi', 'light')]

def verify(page, url, width, lang, theme):
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.goto(url + '?demo=1', wait_until='domcontentloaded')
    page.wait_for_selector('#login-form')
    uid = page.evaluate("""() => [...document.querySelector('#login-username').options]
        .map(o=>o.value).find(id=>id&&hasRole(person(id),'HR_MANAGER'))""")
    sign_in(page, uid)
    route(page, 'settings', 'account-set')
    prefs(page, lang, theme)
    route(page, 'recognition')
    banner = page.locator('.wall-masthead')
    progress = banner.get_by_role('progressbar')
    expect(banner.get_by_role('heading', level=1)).to_be_visible()
    expect(progress).to_have_attribute('max', '40')
    assert progress.get_attribute('aria-valuetext')
    assert int(progress.get_attribute('value')) == banner.locator('.wall-jar-bean').count()
    contrasts = banner.evaluate(r"""el => {
        const lum = color => {
            const rgb = color.match(/[\d.]+/g).slice(0,3).map(value => Number(value)/255);
            return rgb.map(v=>v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4)
                .reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
        };
        const backdrop = getComputedStyle(el).backgroundColor;
        return [...el.querySelectorAll('h1, figcaption > span, figcaption > strong, .wall-heading .btn, .wall-mobile-send')]
            .map(node=>{
                const css = getComputedStyle(node);
                const pair=[lum(css.color),lum(node.matches('.btn') ? css.backgroundColor : backdrop)];
                return (Math.max(...pair)+.05)/(Math.min(...pair)+.05);
            });
    }""")
    assert min(contrasts) >= 4.5, contrasts
    assert not fit_layout(page, ['.wall-masthead','.wall-heading h1','.wall-jar','.wall-jar-summary'])
    assert banner.bounding_box()['height'] <= (152 if width < 768 else 150)
    cards = page.locator('#wall-cards article')
    expect(cards.first).to_be_visible()
    if not banner.evaluate("e=>e.classList.contains('wall-masthead--mobile')"):
        bounds = banner.bounding_box()
        heading = banner.locator('h1').bounding_box()
        jar = banner.locator('.wall-jar').bounding_box()
        head_btn = banner.locator('.dropdown-action-wrap > .btn')
        send = head_btn.bounding_box()
        def center_x(box):
            return box['x'] + box['width'] / 2
        assert abs(center_x(heading) - center_x(bounds)) <= 1, (heading, bounds)
        if width > 720:
            assert jar['x'] + jar['width'] <= heading['x'] + 1, (jar, heading)
            assert heading['x'] + heading['width'] <= send['x'] + 1, (heading, send)
        else:
            assert heading['y'] + heading['height'] <= min(jar['y'], send['y']) + 1
            assert jar['x'] + jar['width'] <= send['x'] + 1
        head_btn.press('Enter')
        menu = banner.locator('.action-dropdown-menu')
        expect(menu.locator('[data-action=new-card]')).to_be_visible()
        expect(menu.locator('[data-action=go-birthday-from-menu]')).to_be_visible()
        head_btn.click()
        expect(menu).to_have_count(0)
    else:
        expect(page.locator('.m-fab')).to_have_count(0)
        send = banner.locator('button[data-action=new-card]')
        expect(send).to_be_visible()
        assert send.bounding_box()['height'] >= 44
        assert not fit_layout(page, ['.wall-mobile-send', '.m-topbar-title'])
    if len(sys.argv)>1:
        folder = Path(sys.argv[1]);folder.mkdir(parents=True,exist_ok=True)
        page.screenshot(path=str(folder/f'wall-{width}-{lang}-{theme}.png'))
    if banner.evaluate("e=>e.classList.contains('wall-masthead--mobile')"):
        send.tap()
        expect(page.locator('#card-form')).to_be_visible()
    assert not errors, errors
    print(f'{width} {lang}/{theme}: masthead, progress, cards and sending controls PASS', flush=True)

def main():
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(Path('apps/portal').resolve()))) as http:
        thread = Thread(target=http.serve_forever, daemon=True)
        thread.start()
        base = f'http://127.0.0.1:{http.server_port}/'
        try:
            with sync_playwright() as api:
                binary = os.environ.get('ILD_RECOGNITION_BROWSER')
                browser = api.chromium.launch(**({'executable_path':binary} if binary else {'channel':'chrome'}))
                for width,lang,theme in CASES:
                    height = 390 if width == 844 else 850
                    with browser.new_context(viewport={'width':width, 'height':height},has_touch=width<768 or height<500,
                                             color_scheme=theme,reduced_motion='reduce') as context:
                        context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) and not r.request.url.startswith(base+'api/') else r.abort())
                        verify(context.new_page(),base,width,lang,theme)
        finally:
            http.shutdown()
            thread.join()

if __name__ == '__main__':
    main()
