"""Verify the genuine News popup and composer controls in the built portal."""
import os
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

from verify_recruitment_e2e import Quiet


def sign_in(page, lang, theme):
    page.wait_for_selector('#login-form', state='attached')
    manager = page.evaluate("""() => [...document.querySelector('#login-username').options]
        .map(o=>o.value).find(id=>id && canManageNewsCategories(person(id)))""")
    page.select_option('#login-username', manager)
    page.evaluate("document.querySelector('#login-form').requestSubmit()")
    page.wait_for_function("id=>state.userId===id", arg=manager)
    page.evaluate("""([lang,theme])=>{ Settings.data.lang=lang; Settings.data.theme=theme;
        applyLocale(lang); Settings.applyTheme(); go('news'); }""", [lang, theme])


def opened(page, field, touch):
    (field.tap if touch else field.click)()
    expect(page.locator(f'#{field.get_attribute("id")}:open')).to_have_count(1)


def menu_geometry(field):
    return field.evaluate("""el=>{
      const p=getComputedStyle(el,'::picker(select)');
      const box=el.getBoundingClientRect();
      const option=el.querySelector('option');
      const r=option.getBoundingClientRect();
      const check=getComputedStyle(el.querySelector('option:checked'),'::checkmark');
      return { width:parseFloat(p.width), height:parseFloat(p.height), pickerBg:p.backgroundColor,
               pickerFg:p.color, fieldBg:getComputedStyle(el).backgroundColor,
               fieldWidth:box.width, firstWidth:r.width, firstHeight:r.height,
               edgeLeft:r.left, edgeRight:r.right, checkVisible:check.visibility,
               lastTop:el.options[el.options.length-1].getBoundingClientRect().top, firstTop:r.top };
    }""")


def contrast(fg, bg):
    def luminance(color):
        levels = [int(v)/255 for v in color.removeprefix('rgb(').removesuffix(')').split(', ')]
        levels = [v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4 for v in levels]
        return sum(v*k for v,k in zip(levels, [.2126, .7152, .0722]))
    a, b = sorted([luminance(fg), luminance(bg)])
    return (b+.05)/(a+.05)


def check(page, width, lang, theme):
    touch = width <= 768
    sign_in(page, lang, theme)
    manage_label = 'Quản lý chuyên mục' if lang == 'vi' else 'Manage categories'
    manage_button = page.get_by_role('button', name=manage_label, exact=True)
    topbar_title = page.locator('#content-scroll .m-topbar-title')
    if topbar_title.count():
        expect(topbar_title).to_have_text('Bản tin' if lang == 'vi' else 'News')
        assert topbar_title.evaluate("el=>el.scrollWidth <= el.clientWidth + 1")
        expect(manage_button).to_have_attribute('title',manage_label)
        assert manage_button.bounding_box()['width'] >= 44
    else:
        expect(manage_button).to_have_text(manage_label)
    manage_button.click()
    long_title = 'Phòng kỹ thuật vận hành và bảo trì thiết bị công nghiệp số 1'
    page.locator('#news-category-name').fill(long_title)
    page.locator('#news-category-name').press('Enter')
    new_category = page.locator('[data-action=edit-news-category]').filter(has_text=long_title)
    expect(new_category).to_be_visible()
    cat_id = new_category.get_attribute('data-id')
    page.locator('.news-category-compact [data-action=toggle-news-categories]').click()
    field = page.get_by_role('combobox', name='Chuyên mục' if lang == 'vi' else 'Category')
    expect(field).to_be_visible()
    assert field.evaluate("el => getComputedStyle(el).appearance === 'base-select'")
    assert field.bounding_box()['height'] >= 44
    desktop_search = page.locator('.news-search-wrap #news-search')
    if desktop_search.count():
        assert desktop_search.bounding_box()['height'] == field.bounding_box()['height']
        assert desktop_search.evaluate("el=>getComputedStyle(el).fontSize") == field.evaluate("el=>getComputedStyle(el).fontSize")
    before = field.bounding_box()
    opened(page, field, touch)
    assert field.bounding_box() == before, 'Opening the picker changed the trigger layout'
    d = menu_geometry(field)
    assert 200 <= d['width'] <= width - 12 and d['firstHeight'] >= 44, d
    assert d['edgeLeft'] >= 0 and d['edgeRight'] <= width, d
    assert d['lastTop'] > d['firstTop'] + d['height'], d
    assert d['checkVisible'] == 'visible' and d['pickerBg'] == d['fieldBg'], d
    assert contrast(d['pickerFg'], d['pickerBg']) >= 4.5, d
    screenshot_dir = os.environ.get('ILD_PICKER_SCREENSHOTS')
    if screenshot_dir:
        page.screenshot(path=str(Path(screenshot_dir) / f'ild-news-picker-{width}-{theme}.png'))
    (page.touchscreen.tap if touch else page.mouse.click)(width - 3, before['y'] + before['height']/2)
    expect(page.locator('#news-category-filter:open')).to_have_count(0)
    expect(field).to_have_value('')
    if touch:
        opened(page, field, touch)
    else:
        field.press('Space')
        expect(page.locator('#news-category-filter:open')).to_have_count(1)
    page.keyboard.press('End')
    target = field.locator(f'option[value="{cat_id}"]')
    expect(target).to_be_focused()
    wrap_info = target.evaluate("""e=>[e.getBoundingClientRect().height,e.textContent,getComputedStyle(e).whiteSpace]""")
    assert wrap_info[0] > 44 and wrap_info[1] == long_title and wrap_info[2] == 'normal', wrap_info
    page.keyboard.press('Escape')
    expect(field).to_be_focused()
    expect(field).to_have_value('')
    page.keyboard.press('Space')
    page.keyboard.press('ArrowDown')
    page.keyboard.press('Enter')
    expect(field).to_have_value('news-life')
    assert page.evaluate("state.newsCategoryFilter") == 'news-life'
    expect(field).to_be_focused()
    opened(page, field, touch)
    expect(field.locator('option:checked')).to_have_attribute('value','news-life')
    page.keyboard.press('Tab')
    expect(page.locator('#news-category-filter:open')).to_have_count(0)
    # Chromium dismisses its picker before resuming ordinary Tab traversal.
    if field.evaluate("el=>document.activeElement===el"):
        page.keyboard.press('Tab')
    assert not field.evaluate("el=>document.activeElement===el || el.contains(document.activeElement)")

    opened(page, field, touch)
    page.keyboard.press('End')
    long_bounds = target.bounding_box()
    x, y = long_bounds['x']+36, long_bounds['y']+long_bounds['height']/2
    assert 0 <= x <= width and 0 <= y <= 850, long_bounds
    (page.touchscreen.tap if touch else page.mouse.click)(x,y)
    expect(field).to_have_value(cat_id)
    assert field.evaluate("""el=>{const c=el.querySelector('selectedcontent');
        return c.scrollWidth>c.clientWidth && getComputedStyle(c).textOverflow==='ellipsis'}""")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")

    page.locator('[data-action=compose-news]').first.click()
    form = page.locator('#compose-news-form')
    expect(form).to_be_visible()
    type_field = form.locator('#news-kind')
    category_field = form.locator('#news-category')
    dept_field = form.locator('#news-dept')
    expect(form.locator('select.news-picker')).to_have_count(3)
    assert not category_field.evaluate("el=>el.checkValidity()")
    headline_field = form.locator('#news-title')
    send = page.locator('button[type=submit][form=compose-news-form]')
    send.click()
    expect(headline_field).to_be_focused()
    expect(headline_field).to_have_attribute('aria-describedby', 'news-title-error')
    expect(form.locator('#news-title-error')).to_be_visible()
    headline_field.fill('QA localized headline')
    expect(form.locator('#news-title-error')).to_have_count(0)
    send.click()
    expect(category_field).to_be_focused()
    expect(form.locator('#news-category-error')).to_be_visible()
    for control in [type_field, category_field, dept_field]:
        opened(page, control, touch)
        assert menu_geometry(control)['checkVisible'] == 'visible'
        page.keyboard.press('End' if control == category_field else 'ArrowDown')
        page.keyboard.press('Enter')
    values = form.evaluate("form=>Object.fromEntries(new FormData(form))")
    assert (values['kind'],values['category']) == ('action',cat_id), values
    assert category_field.evaluate("el=>el.checkValidity()")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")

    page.locator('#news-title').fill('Kiểm tra danh mục mới')
    page.locator('#news-lead').fill('QA draft summary for dropdown coverage')
    page.locator('#news-body1').fill('QA article body for dropdown coverage')
    options = form.locator('.news-editor-options')
    options.locator('summary').click()
    form.locator('#news-effective').fill('2026-12-15')
    form.locator('#news-expires').fill('2026-12-14')
    options.locator('summary').click()
    send.click()
    expect(options).to_have_attribute('open', '')
    expect(form.locator('#news-expires')).to_be_focused()
    expect(form.locator('#news-expires-error')).to_be_visible()
    expect(form.locator('#news-lead')).to_have_value('QA draft summary for dropdown coverage')
    form.locator('#news-expires').fill('2026-12-16')
    expect(form.locator('#news-expires-error')).to_have_count(0)
    page.locator('button[type=submit][form=compose-news-form]').click()
    page.wait_for_function("""id=>db.news.some(n=>n.title==='Kiểm tra danh mục mới' && n.categoryId===id && n.kind==='action' && n.status==='pending')""", arg=cat_id)
    print(f'{width} {lang} {theme}: PASS', flush=True)


def check_short_viewport_and_fallback(page):
    page.set_viewport_size({'width':390,'height':430})
    sign_in(page, 'vi', 'dark')
    field = page.locator('#news-category-filter')
    opened(page, field, True)
    result = field.evaluate("""el=>{
        const a=el.getBoundingClientRect(), first=el.options[0].getBoundingClientRect();
        const height=parseFloat(getComputedStyle(el,'::picker(select)').height);
        return [a.top, a.bottom, first.top, height, innerHeight];
    }""")
    top, bottom, first, height, view = result
    # The first row begins after the popup's 1px border and 4px padding.
    menu_top = first - 5
    assert 0 <= menu_top and menu_top + height <= view + 1, result
    assert menu_top >= bottom or menu_top + height <= top, result
    page.keyboard.press('Escape')
    # Disable only the enhancement, retaining all baseline select styles and handlers.
    page.evaluate("""() => {
        for (const sheet of document.styleSheets) {
          let rules;
          try { rules = sheet.cssRules; } catch { continue; }
          for (let i = rules.length - 1; i >= 0; i--) {
            if (rules[i].conditionText?.includes('appearance: base-select')) sheet.deleteRule(i);
          }
        }
    }""")
    assert field.evaluate("el=>getComputedStyle(el).appearance !== 'base-select'")
    field.select_option('news-hr')
    expect(field).to_have_value('news-hr')
    assert page.evaluate("state.newsCategoryFilter === 'news-hr'")
    print('390x430 clamping and classic select fallback: PASS',flush=True)


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(Path('apps/portal').resolve()))) as http:
        Thread(target=http.serve_forever, daemon=True).start()
        base = f'http://127.0.0.1:{http.server_port}/'
        try:
            with sync_playwright() as api:
                binary = os.environ.get('ILD_PICKER_BROWSER')
                kwargs = {'executable_path':binary} if binary else {'channel':'chrome'}
                browser = api.chromium.launch(**kwargs)
                cases=[(1280,'vi','light'),(1024,'en','dark'),(768,'vi','dark'),(390,'en','light'),(767,'en','dark'),(769,'en','light')]
                for width, lang, tone in cases:
                    page = browser.new_page(viewport={'width':width,'height':850},
                                            has_touch=width<=768, reduced_motion='reduce')
                    page.set_default_timeout(5500)
                    page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(base) else route.abort())
                    try:
                        page.goto(base+'index.html?demo=1', wait_until='domcontentloaded', timeout=20000)
                        check(page,width,lang,tone)
                    finally:
                        page.close()
                page = browser.new_page(viewport={'width':390,'height':430}, has_touch=True, reduced_motion='reduce')
                page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(base) else route.abort())
                page.goto(base+'index.html?demo=1', wait_until='domcontentloaded', timeout=20000)
                check_short_viewport_and_fallback(page)
                page.close()
        finally:
            http.shutdown()
