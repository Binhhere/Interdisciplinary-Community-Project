"""Smoke-test the main portal routes in both themes and representative roles."""
import os
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

from verify_recruitment_e2e import Quiet

SURFACES = {
    'home': 'home',
    'tickets': 'tickets',
    'recruitment': 'recruitment',
    'chatbot': 'chatbot',
    'news': 'news',
    'recognition': 'recognition',
    'birthday': 'birthday',
    'settings': 'settings',
}
MANAGER_SURFACES = {
    'sla-report': 'sla-report',
    'news-compose': 'news-compose',
    'recognition-report': 'recognition-report',
}
MATRIX = [
    (1280, 'vi', 'light', 'manager'), (1280, 'en', 'dark', 'engineer'),
    (1024, 'en', 'dark', 'manager'), (1024, 'vi', 'light', 'engineer'),
    (768, 'vi', 'dark', 'manager'), (768, 'en', 'light', 'engineer'),
    (390, 'en', 'light', 'manager'), (390, 'vi', 'dark', 'engineer'),
    (320, 'vi', 'dark', 'manager'), (320, 'en', 'light', 'engineer'),
]


def login(page, role, lang, theme):
    page.wait_for_selector('#login-form', state='attached')
    uid = page.evaluate("""role => [...document.querySelector('#login-username').options]
        .map(o => o.value).find(id => id && (role === 'manager'
           ? hasRole(person(id), 'HR_MANAGER')
           : hasRole(person(id), 'ENGINEER', 'EMPLOYEE_FACTORY')))""", role)
    assert uid, role
    page.select_option('#login-username', uid)
    page.evaluate("document.querySelector('#login-form').requestSubmit()")
    page.wait_for_function("id => state.userId === id", arg=uid)
    page.evaluate("""([lang, theme]) => {
        Settings.data.lang=lang; Settings.data.theme=theme;
        applyLocale(lang); Settings.applyTheme();
    }""", [lang, theme])


def check_route(page, route, expected):
    page.evaluate("route => go(route)", route)
    page.wait_for_function("route => document.querySelector('#page')?.dataset.route === route", arg=expected)
    return page.evaluate("""expected => {
        const root = document.querySelector('#page');
        const scroll = document.querySelector('#content-scroll');
        const box = root.getBoundingClientRect();
        const issues = [];
        if (document.documentElement.scrollWidth > innerWidth + 1) issues.push('document x-overflow');
        if (scroll.scrollWidth > scroll.clientWidth + 2) issues.push('main x-overflow');
        if (box.width < 10 || box.height < 10 || !root.innerText.trim()) issues.push('empty page');
        if (/\\uFFFD/.test(root.innerText)) issues.push('replacement character');
        const pixel = document.createElement('canvas').getContext('2d', {willReadFrequently:true});
        const rgb = color => { pixel.clearRect(0,0,1,1); pixel.fillStyle=color; pixel.fillRect(0,0,1,1); return [...pixel.getImageData(0,0,1,1).data]; };
        const brightness = color => color.slice(0,3).map(v=>v/255).map(v=>v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4)
            .reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
        const textContrast = (fg,bg) => {
            const values=[brightness(rgb(fg)),brightness(rgb(bg))].sort((x,y)=>x-y);
            return (values[1]+.05)/(values[0]+.05);
        };
        const nav = document.querySelector('.tabbar');
        if (nav?.getBoundingClientRect().height && document.documentElement.dataset.mobile==='true') {
            const active=nav.querySelector('.tab-item.active');
            const label=active?.querySelector('span:not(.tab-badge)');
            if (!label || textContrast(getComputedStyle(label).color,getComputedStyle(nav).backgroundColor)<4.5)
                issues.push('weak contrast on active mobile navigation label');
            if (nav.querySelectorAll('[aria-current]').length!==1) issues.push('ambiguous mobile navigation selection');
        }
        const banner=root.querySelector('.emergency.safety-stripe');
        if (banner) {
            for (const text of banner.querySelectorAll('strong,p,.text-link')) {
                if (textContrast(getComputedStyle(text).color,getComputedStyle(banner).backgroundColor)<4.5)
                    issues.push('weak contrast on urgent News banner');
            }
        }
        const input=root.querySelector('textarea.m-crema-input');
        if (input) {
            const css=getComputedStyle(input);
            pixel.font=css.font;
            const usable=input.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight);
            if (pixel.measureText(input.placeholder).width>usable+1) issues.push('clipped mobile Crema prompt');
        }
        const ids = new Set();
        for (const el of root.querySelectorAll('[id]')) {
            if (ids.has(el.id)) issues.push('duplicate id: ' + el.id);
            ids.add(el.id);
        }
        return [...new Set(issues)];
    }""", expected)


def main():
    bad = []
    checked = 0
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(Path('apps/portal').resolve()))) as http:
        Thread(target=http.serve_forever, daemon=True).start()
        base = f'http://127.0.0.1:{http.server_port}/'
        try:
            with sync_playwright() as api:
                browser_path = os.environ.get('ILD_SURFACE_BROWSER')
                options = {'executable_path':browser_path} if browser_path else {'channel':'chrome'}
                browser = api.chromium.launch(**options)
                for width, lang, theme, role in MATRIX:
                    page = browser.new_page(viewport={'width':width,'height':900},
                        has_touch=width<=768, color_scheme=theme, reduced_motion='reduce')
                    page.set_default_timeout(3500)
                    page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(base) else route.abort())
                    errors = []
                    page.on('pageerror', lambda error: errors.append(str(error)))
                    page.goto(base+'index.html?demo=1',wait_until='domcontentloaded',timeout=20000)
                    login(page,role,lang,theme)
                    routes = SURFACES | (MANAGER_SURFACES if role == 'manager' else {})
                    for route, expected in routes.items():
                        try:
                            issues = check_route(page, route, expected)
                        except Exception:
                            issues = ['wrong route: '+page.url]
                        if errors:
                            issues.extend('page exception: '+item for item in errors)
                            errors.clear()
                        if issues:
                            bad.append((width, lang, theme, role, route, issues))
                            print('FLAG',bad[-1],flush=True)
                        checked += 1
                    print(f'{width} {lang} {theme} {role}: {len(routes)} screens',flush=True)
                    page.close()
                browser.close()
        finally:
            http.shutdown()
    print(f'{checked} screens; {len(bad)} flagged',flush=True)
    assert not bad, bad

if __name__ == '__main__':
    main()
