"""Check the shared native select skin and real interactions across portal feature areas."""
from base64 import b64encode
import os
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright, expect
from verify_portal_surfaces import login
from verify_recruitment_e2e import Quiet

ROUTES = ('home','tickets','ticket-new','recruitment','talent-pool-new',
          'job-new','news','news-compose','recognition','card-new','birthday','birthday-new',
          'crema-admin','settings')
INSPECT = """() => [...document.querySelectorAll('select:not([multiple],[size]:not([size="1"]),[data-native-picker])')]
    .filter(e=>e.offsetWidth && e.offsetHeight)
    .map(e=>[e.id||e.name||e.className,getComputedStyle(e).appearance,
        getComputedStyle(e,'::picker(select)').appearance,
        getComputedStyle(e,'::picker-icon').alignSelf,
        getComputedStyle(e,'::picker-icon').translate])"""

def check_login_arrow(page):
    shot = b64encode(page.locator('#login-username').screenshot()).decode('ascii')
    stats = page.evaluate("""async png => {
        const image = new Image();
        image.src='data:image/png;base64,'+png;
        await image.decode();
        const canvas=document.createElement('canvas');
        canvas.width=image.width; canvas.height=image.height;
        const ctx=canvas.getContext('2d'); ctx.drawImage(image,0,0);
        const {data}=ctx.getImageData(0,0,image.width,image.height);
        const rows=[];
        for(let y=7;y<image.height-7;y++) for(let x=image.width-34;x<image.width-7;x++){
          const at=(y*image.width+x)*4;
          if(Math.max(data[at],data[at+1],data[at+2])<195) rows.push(y);
        }
        return {height:image.height,top:Math.min(...rows),bottom:Math.max(...rows),count:rows.length};
    }""", shot)
    assert stats['count'] >= 6 and abs((stats['top']+stats['bottom'])/2-(stats['height']-1)/2)<=1.5, stats

def verify(page, base, w, lang, theme):
    page.set_default_timeout(5000)
    page.goto(base+'?demo=1',wait_until='domcontentloaded')
    expect(page.locator('#login-username')).to_be_visible()
    check_login_arrow(page)
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    seen={'login':page.evaluate(INSPECT)}
    login(page,'manager',lang,theme)
    for name in ROUTES:
        page.evaluate("arg=>go(arg)",name)
        page.wait_for_function("name=>document.querySelector('#page')?.dataset.route===name",arg=name)
        if name=='tickets' and w>=1024: page.locator('.ticket-desk-filters summary').click()
        seen[name]=page.evaluate(INSPECT)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),(w,name)
    missed=[(route,id,a,p,align,shift) for route,items in seen.items() for id,a,p,align,shift in items
            if a!='base-select' or p!='base-select' or align!='center' or shift!='none']
    assert not missed,missed
    assert all(seen[route] for route in ['login','ticket-new','recruitment','talent-pool-new','news-compose']),seen
    if w>=1024:
        page.evaluate("go('tickets')")
        stage=page.locator('#ticket-desk-stage-filter')
        stage.press('Space')
        expect(page.locator('#ticket-desk-stage-filter:open')).to_be_visible()
        option=stage.locator('option:checked')
        assert option.evaluate("e=>getComputedStyle(e,'::checkmark').visibility")=='visible'
        page.keyboard.press('ArrowDown')
        page.keyboard.press('Enter')
        expect(stage).to_have_value('triage')
        expect(stage).to_be_focused()
    else:
        page.evaluate("go('recruitment')")
        field=page.locator('#recruit-dept-filter')
        field.tap()
        expect(page.locator('#recruit-dept-filter:open')).to_be_visible()
        page.keyboard.press('ArrowDown')
        page.keyboard.press('Enter')
        assert field.input_value() != 'all'
    assert not errors,errors
    print(w,lang,theme,{route:len(items) for route,items in seen.items()},flush=True)

def main():
    with ThreadingHTTPServer(('127.0.0.1',0), partial(Quiet,directory=str(Path('apps/portal').resolve()))) as http:
        worker=Thread(target=http.serve_forever,daemon=True)
        worker.start()
        base=f'http://127.0.0.1:{http.server_port}/'
        try:
            with sync_playwright() as api:
                exe=os.environ.get('ILD_PICKER_BROWSER')
                b=api.chromium.launch(**({'executable_path':exe} if exe else {'channel':'chrome'}))
                for w,lang,theme in [(1440,'vi','light'),(1024,'en','dark'),(390,'vi','dark'),(320,'en','light')]:
                    with b.new_context(viewport={'width':w,'height':850},has_touch=w<768,reduced_motion='reduce') as context:
                        context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) and not r.request.url.startswith(base+'api/') else r.abort())
                        verify(context.new_page(),base,w,lang,theme)
        finally:
            http.shutdown()
            worker.join()

if __name__=='__main__':
    main()
