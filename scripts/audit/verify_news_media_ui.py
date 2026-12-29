"""News media state, draft retention and local image persistence in real UI."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
import struct
from threading import Thread
import zlib

from playwright.sync_api import expect, sync_playwright
from verify_portal_surfaces import login
from verify_recruitment_e2e import Quiet

TITLE = "QA photo upload with no live backend"
SUMMARY = "Synthetic image test, not official content."
BODY = "A sample paragraph that must survive image work."


def png_pixel(r, g, b):
    def part(kind, body):
        return struct.pack('!I', len(body)) + kind + body + struct.pack('!I', zlib.crc32(kind+body))
    return (b'\x89PNG\r\n\x1a\n'
            + part(b'IHDR',struct.pack('!IIBBBBB',1,1,8,2,0,0,0))
            + part(b'IDAT',zlib.compress(bytes([0,r,g,b])))
            + part(b'IEND',b''))


def check(page, width, lang, theme):
    login(page,'manager',lang,theme)
    page.evaluate("go('news')")
    page.locator('[data-action=compose-news]').first.click()
    form=page.locator('#compose-news-form')
    status = page.locator('[data-news-editor-dirty]')
    expect(status).to_have_text('Chưa có thay đổi' if lang == 'vi' else 'No changes yet')
    form.locator('#news-title').fill(TITLE)
    expect(status).to_have_class('news-editor-change-status is-dirty')
    form.locator('#news-title').fill('')
    expect(status).to_have_class('news-editor-change-status')
    form.locator('#news-title').fill(TITLE)
    form.locator('#news-category').select_option(index=1)
    form.locator('#news-lead').fill(SUMMARY)
    form.locator('#news-body1').fill(BODY)
    cover, illustration = [form.locator('[data-news-editor-media]').nth(i) for i in (0,1)]
    cover.locator('[name=caption]').fill('QA cover caption')
    illustration.locator('[name=caption2]').fill('QA inline caption')

    # Control timing, not the decoder: release the real browser decode after pressing Send.
    page.evaluate("""() => {
        const original = prepareNewsEditorImage;
        prepareNewsEditorImage = file => new Promise((resolve,reject) => {
            window.__qaReleasePhoto = () => original(file).then(resolve,reject);
        });
        window.__qaRestorePhoto = () => { prepareNewsEditorImage = original; };
    }""")
    cover.locator('[data-news-editor-file]').set_input_files(
        {'name':'fixture-cover.png','mimeType':'image/png','buffer':png_pixel(160,120,56)})
    expect(cover).to_have_attribute('aria-busy','true')
    initial_count=page.evaluate("db.news.length")
    send=page.locator('button[form=compose-news-form][type=submit]')
    send.click()
    expect(cover.locator('[data-news-editor-status]')).to_be_visible()
    expect(cover.locator('[aria-invalid=true]')).to_have_count(0)
    assert page.evaluate("db.news.length")==initial_count
    page.evaluate("window.__qaReleasePhoto()")
    expect(cover.locator('.news-editor-preview')).to_be_visible()
    expect(cover).not_to_have_attribute('aria-busy','true')
    expect(cover.locator('[data-news-editor-status]')).to_have_text('fixture-cover.png')
    expect(form.locator('#news-body1')).to_have_value(BODY)
    page.evaluate("window.__qaRestorePhoto()")

    illustration.locator('[data-news-editor-file]').set_input_files(
        {'name':'fixture-inline.png','mimeType':'image/png','buffer':png_pixel(56,120,160)})
    expect(illustration.locator('.news-editor-preview')).to_be_visible()
    page.locator('[data-news-editor-open-preview]').click()
    dialog = page.locator('.news-editor-preview-dialog')
    expect(dialog.get_by_role('heading', name=TITLE)).to_be_visible()
    expect(dialog.locator('figure')).to_have_count(2)
    expect(dialog.get_by_text(BODY)).to_be_visible()
    assert page.evaluate("db.news.length") == initial_count
    page.keyboard.press('Escape')
    expect(dialog).to_be_hidden()
    expect(page.locator('[data-news-editor-open-preview]')).to_be_focused()
    expect(form.locator('#news-title')).to_have_value(TITLE)
    page.locator('[data-news-editor-cancel]').click()
    discard = page.locator('.active-confirm-dialog')
    expect(discard).to_be_visible()
    discard.get_by_role('button', name='Viết tiếp' if lang == 'vi' else 'Keep editing').click()
    expect(discard).to_be_hidden()
    expect(form.locator('#news-title')).to_have_value(TITLE)
    assert page.locator('.news-editor-page').evaluate('(e)=>e.scrollWidth <= e.clientWidth+1')
    send.click()
    page.wait_for_url(lambda url: '#news-article/' in url)
    for reload in (False,True):
        if reload: page.reload(wait_until='domcontentloaded')
        expect(page.get_by_text(TITLE,exact=True).last).to_be_visible()
        expect(page.get_by_text('QA cover caption',exact=True)).to_be_visible()
        expect(page.get_by_text('QA inline caption',exact=True)).to_be_visible()
        assert page.evaluate("title=>db.news.find(n=>n.title===title).image.startsWith('data:image/jpeg')", TITLE)
    print(f'{width} {lang}/{theme}: local media prepares cleanly and persists both photos',flush=True)


if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(Path('apps/portal').resolve()))) as http:
        Thread(target=http.serve_forever,daemon=True).start()
        base=f'http://127.0.0.1:{http.server_port}/'
        try:
            with sync_playwright() as api:
                browser=api.chromium.launch(channel='chrome')
                for width,lang,theme in ((1280,'vi','light'),(390,'en','dark'),(320,'vi','light')):
                    page=browser.new_page(viewport={'width':width,'height':900},has_touch=width<=768,reduced_motion='reduce')
                    page.set_default_timeout(5000)
                    page.route('**/*', lambda route:route.continue_() if route.request.url.startswith(base) and '/api/crema/' not in route.request.url else route.abort())
                    page.goto(base+'index.html?demo=1',wait_until='domcontentloaded',timeout=20000)
                    check(page,width,lang,theme)
                    page.close()
                browser.close()
        finally:
            http.shutdown()
