"""Full browser flow for the isolated, opt-in shared News demo."""
import os
import re
import subprocess
import tempfile
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

TITLE = 'QA shared News: policy reference'
CATEGORY = 'QA topic: no outside data'
REFERENCE = 'QA-REF-NOT-A-FILE'


def sign_in(browser, base, uid, width, theme):
    ctx = browser.new_context(viewport={'width':width,'height':850},
                              reduced_motion='reduce', color_scheme=theme, has_touch=width<768)
    ctx.route('**/*', lambda route: route.continue_()
              if route.request.url.startswith(base) and '/api/crema/' not in route.request.url
              else route.abort())
    page = ctx.new_page()
    page.set_default_timeout(6000)
    page.goto(base+'?news-demo=1#news',wait_until='domcontentloaded',timeout=20000)
    page.select_option('#login-username', uid)
    page.locator('#login-form button[type=submit]').click()
    page.wait_for_url(lambda url: url.endswith('#news'))
    page.wait_for_function("id=>state.userId===id && sharedNewsEnabled() && NewsDemoSync.categories()!==null",arg=uid)
    page.evaluate("""theme=>{Settings.data.theme=theme;Settings.applyTheme()}""",theme)
    return ctx,page


def field_to_background_contrast(node, bg_selector):
    return node.evaluate("""(el, sel) => {
        const ctx=document.createElement('canvas').getContext('2d');
        const color=val=>{ctx.clearRect(0,0,1,1);ctx.fillStyle=val;ctx.fillRect(0,0,1,1);
            const [r,g,b]=ctx.getImageData(0,0,1,1).data;return [r,g,b];};
        const lum=rgb=>rgb.map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
            .reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);
        const colors=[lum(color(getComputedStyle(el).color)),lum(color(getComputedStyle(el.closest(sel)).backgroundColor))].sort((a,b)=>a-b);
        return (colors[1]+.05)/(colors[0]+.05);
    }""",bg_selector)


def run(browser, base):
    roles = [sign_in(browser, base, uid, width, theme) for uid,width,theme in
             [('ILD-003',1280,'dark'),('ILD-002',1280,'light'),('ILD-001',390,'dark')]]
    manager, writer, reader = [p for _,p in roles]
    errors=[]
    for page in [manager,writer,reader]:
        page.on('pageerror',lambda error: errors.append(str(error)))
    try:
        manager.locator('.news-manage-categories').click()
        manager.locator('#news-category-name').fill(CATEGORY)
        manager.locator('#news-category-name').press('Enter')
        new=manager.locator('[data-action=edit-news-category]').filter(has_text=CATEGORY)
        expect(new).to_be_visible()
        category_id=new.get_attribute('data-id')
        manager.locator('.news-category-compact [data-action=toggle-news-categories]').click()
        writer.wait_for_function("id=>getNewsCategories().some(c=>c.id===id)",arg=category_id)

        writer.locator('[data-action=compose-news]').first.click()
        form=writer.locator('#compose-news-form')
        form.locator('#news-title').fill(TITLE)
        form.locator('#news-category').select_option(category_id)
        form.locator('#news-lead').fill('A synthetic summary to review in a local browser.')
        form.locator('#news-body1').fill('This content is not an iLD policy or company record.')
        form.locator('.news-editor-options summary').click()
        form.locator('[name=docCode]').fill(REFERENCE)
        writer.locator('button[form=compose-news-form][type=submit]').click()
        writer.wait_for_url(re.compile(r'#news-article/[^/]+$'))
        expect(writer.locator('[data-action=approve-news]')).to_have_count(0)
        article=writer.url.rsplit('/',1)[-1]
        candidate=f'[data-action="open-news"][data-id="{article}"]'
        expect(reader.locator(candidate)).to_have_count(0)

        manager.locator('[data-action=set-news-view][data-view=pending]').click()
        expect(manager.locator(candidate)).to_be_visible(timeout=10000)
        manager.locator(candidate).click()
        notice=manager.locator('.news-article-banner').first
        expect(notice).to_be_visible()
        assert field_to_background_contrast(notice,'.news-article-banner') >= 4.5
        manager.locator('[data-action=approve-news]').click()
        expect(reader.locator(candidate)).to_be_visible(timeout=10000)
        reader.locator(candidate).click()
        expect(reader.locator('.news-document-reference')).to_contain_text(REFERENCE)
        expect(reader.locator('.news-document-reference button, .news-document-reference a')).to_have_count(0)
        read=reader.locator('[data-action=toggle-read-news]')
        read.click()
        expect(read).to_be_disabled()
        manager.reload(wait_until='domcontentloaded')
        expect(manager.locator('.news-article-meta-row')).to_contain_text(re.compile('xác nhận đọc: 1|Read acknowledgments: 1'),timeout=10000)
        assert not errors, errors
        print('Shared News UI: category → submit → approve → read receipt: PASS',flush=True)
    finally:
        for context,_ in roles:
            context.close()


def main():
    with tempfile.TemporaryDirectory(prefix='ild-news-shared-') as data_dir:
        env=os.environ.copy()
        env.update(PORT='0', NODE_ENV='test', NEWS_DEMO_SYNC='1', RAILWAY_ENVIRONMENT_ID='',
                   RAILWAY_PROJECT_ID='', PORTAL_HR_PASSWORD='', PORTAL_SESSION_SECRET='local-test-only',
                   PORTAL_DEMO_AUTH='1', PORTAL_DATA_DIR=data_dir,
                   CREMA_BACKEND_URL='http://127.0.0.1:1')
        with subprocess.Popen(['node','server.mjs'],cwd=Path('apps/portal').resolve(),env=env,
                              stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8') as server:
            try:
                line=server.stdout.readline().strip()
                match=re.search(r'http://127\.0.0.1:(\d+)',line)
                assert match, line
                with sync_playwright() as api:
                    browser=api.chromium.launch(channel='chrome')
                    run(browser,f'http://127.0.0.1:{match.group(1)}/')
            finally:
                server.terminate()
                server.wait(timeout=6)

if __name__=='__main__':
    main()
