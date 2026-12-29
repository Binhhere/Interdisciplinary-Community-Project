"""Verify that real local Vietnamese faces render, including without external fonts."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright
from verify_portal_surfaces import login
from verify_recruitment_e2e import Quiet, fit_layout

VI = "Tiếng Việt: Trường hợp, Đặng, ă ơ ư đ ộ ễ"
SCREENS = ((1414, "vi", "light"), (1280, "en", "dark"), (390, "vi", "dark"), (320, "en", "light"))


def check_glyphs(page, context):
    page.evaluate("""async text => {
      const rows=[['normal',400],['normal',500],['normal',600],['normal',700],['normal',800],['italic',400]];
      for (const [i,[style,weight]] of rows.entries()) {
        await document.fonts.load(`${style} ${weight} 16px "Be Vietnam Pro"`, text);
        const node=document.createElement('span');
        node.id='type-probe-'+i;
        node.style.cssText=`position:fixed;left:-1000px;top:0;font-family:"Be Vietnam Pro",sans-serif;font-size:16px;font-weight:${weight};font-style:${style}`;
        node.textContent=text;
        document.body.appendChild(node);
      }
    }""", VI)
    cdp=context.new_cdp_session(page)
    cdp.send('DOM.enable')
    cdp.send('CSS.enable')
    root=cdp.send('DOM.getDocument')['root']['nodeId']
    for i in range(6):
        node=cdp.send('DOM.querySelector',{'nodeId':root,'selector':f'#type-probe-{i}'})['nodeId']
        fonts=cdp.send('CSS.getPlatformFontsForNode',{'nodeId':node})['fonts']
        assert fonts and all(f['isCustomFont'] and 'Be Vietnam Pro' in f['familyName'] and f['glyphCount'] for f in fonts), (i,fonts)
    page.evaluate("document.querySelectorAll('[id^=type-probe-]').forEach(e=>e.remove())")


def verify(context, url, width, lang, theme):
    errors=[]
    page=context.new_page()
    page.on('pageerror',lambda err:errors.append(str(err)))
    context.route('**/*',lambda route: route.continue_() if route.request.url.startswith(url) else route.abort())
    page.goto(url+'?demo=1',wait_until='domcontentloaded')
    check_glyphs(page,context)
    login(page,'engineer',lang,theme)
    page.evaluate("go('home')")
    if width>=768:
        page.locator('label[for=overview-topic-1]').click()
        panel=page.locator('.overview-community')
        expect(panel).to_be_visible()
        values=panel.locator('.dashboard-widget-header h3').evaluate_all(
            "nodes=>nodes.map(node=>{const s=getComputedStyle(node);return [s.fontFamily,s.fontSize,s.fontWeight]})")
        assert len(values)==3 and values.count(values[0])==3, values
        quick=page.locator('.overview-aside .dashboard-widget-header h3').evaluate(
            "node=>{const s=getComputedStyle(node);return [s.fontFamily,s.fontSize,s.fontWeight]}")
        assert quick==values[0], (quick,values)
        expect(panel.locator('.overview-community-birthday')).to_be_visible()
        assert not fit_layout(page,['.overview-community','.overview-community-birthday'])
    else:
        expect(page.locator('.m-engineer-home')).to_be_visible()
        assert not fit_layout(page,['.m-engineer-home','.m-engineer-tickets','.m-engineer-news'])
    assert not errors,errors
    print(f'{width} {lang}/{theme}: six local Vietnamese faces; shared hierarchy and layout PASS',flush=True)


if __name__=='__main__':
    root=Path('apps/portal').resolve()
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root))) as http:
        worker=Thread(target=http.serve_forever,daemon=True)
        worker.start()
        try:
            url=f'http://127.0.0.1:{http.server_port}/'
            with sync_playwright() as api:
                browser=api.chromium.launch(channel='chrome')
                for width,lang,theme in SCREENS:
                    with browser.new_context(viewport={'width':width,'height':850},has_touch=width<768,reduced_motion='reduce') as ctx:
                        verify(ctx,url,width,lang,theme)
        finally:
            http.shutdown()
            worker.join()
