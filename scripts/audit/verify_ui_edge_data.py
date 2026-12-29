"""Audit short touch screens with valid maximum-length fixtures, in browser memory only."""
from functools import partial
from http.server import ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

from verify_portal_surfaces import login
from verify_recruitment_e2e import Quiet


def maxed(label, size):
    return ((label+" ") * size)[:size-1] + "Z"


def seed(page, lang):
    vi = lang == "vi"
    labels = {
        "headline": maxed("Cập nhật quy trình kiểm tra an toàn sản xuất" if vi else "Manufacturing safety and quality assurance checklist update", 160),
        "category": maxed("Thông tin tuân thủ và an toàn sản xuất" if vi else "Manufacturing compliance and safety notices", 60),
        "job": maxed("Kỹ sư bảo trì hệ thống vận hành và kiểm tra chất lượng" if vi else "Production operations and quality assurance maintenance engineer", 120),
        "name": maxed("Ứng Viên Mẫu Kỹ Thuật Sản Xuất" if vi else "Fictional Applicant for Production Engineering", 100),
        "specialty": "A" * 140,
        "note": maxed("Kinh nghiệm kiểm tra thiết bị và quản lý chất lượng" if vi else "Inspection and quality assurance experience across multiple production systems", 400),
    }
    page.evaluate("""labels=>{
        const n=db.news.find(n=>n.status==='published');
        const date=ENV.businessDate;
        const author=state.userId;
        db.newsCategories=[...getNewsCategories(),{id:'qa-edge-category-token',name:'X'.repeat(60),archived:false},
            {id:'qa-edge-category',name:labels.category,archived:false}];
        const article={...n,categoryId:'qa-edge-category',category:labels.category,kicker:'',
            emergency:false,urgent:false,effective:date,published:date,expires:'2099-12-31',author,kind:'news',
            readBy:[], reactionsMap:{}, docCode:null, body1:['QA synthetic text'], body2:[],lead:'QA synthetic summary',excerpt:'QA synthetic summary'};
        db.news=[{...article,id:'N9898',title:labels.headline},
            {...article,id:'N9899',title:'A'.repeat(160),categoryId:'qa-edge-category-token',category:'X'.repeat(60)},...db.news];
        db.jobs=[{...getJobs()[0],id:'QA-EDGE-JOB',title:labels.job,description:labels.note,deadline:'31/12/2099'}, ...getJobs()];
        db.talentPool=[{...db.talentPool[0],id:'QA-EDGE-POOL',candidate:labels.name,
            note:labels.note,specialty:labels.specialty,owner:author},...db.talentPool];
    }""", labels)
    return labels


def overflow(page, label, selectors, text=()):
    return page.evaluate("""({label,selectors,text})=>{
        const issues=[];
        const report=(selector, detail)=>issues.push(label+' '+selector+' '+detail);
        const root=document.querySelector('#page'), sc=document.querySelector('#content-scroll');
        for(const [name,el] of [['document',document.documentElement],['content',sc],['page',root]])
            if(el.scrollWidth > el.clientWidth + 2) report(name, 'overflow '+(el.scrollWidth-el.clientWidth)+'px');
        for(const selector of selectors) {
            for(const el of root.querySelectorAll(selector)) {
                const b=el.getBoundingClientRect();
                if(b.width && b.height && (b.left < -1 || b.right > innerWidth+1)) report(selector, 'box: '+Math.round(b.left)+'…'+Math.round(b.right));
            }
        }
        for(const selector of text) {
            for(const el of root.querySelectorAll(selector)) {
                const css=getComputedStyle(el);
                if(el.closest('.sr-only,[hidden]') || css.textOverflow==='ellipsis' || Number(css.webkitLineClamp)>0) continue;
                const box=el.getBoundingClientRect();
                if (!box.width || !box.height) continue;
                const r=document.createRange(); r.selectNodeContents(el);
                const textRight=Math.max(...Array.from(r.getClientRects()).map(rect=>rect.right));
                if(textRight > box.right+3) report(selector,'text '+Math.round(textRight-box.right)+'px past box');
            }
        }
        return [...new Set(issues)];
    }""", {"label": label, "selectors": selectors, "text": text})


def audit(page, width, lang, theme):
    login(page, "manager", lang, theme)
    labels = seed(page, lang)
    issues = []
    root = page.locator("#page")
    page.evaluate("go('news')")
    news = root.locator('.story[data-id="N9898"]')
    expect(news).to_have_attribute("aria-label", labels["headline"])
    expect(news.locator("h3")).to_have_text(labels["headline"])
    issues += overflow(page,"News listing",
        [".story", ".news-category-filter", ".news-manage-categories", ".news-search-wrap", ".m-search-box"],
        [".m-topbar-title", ".news-story-category"])
    category = root.locator("#news-category-filter")
    category.tap()
    expect(root.locator("#news-category-filter:open")).to_have_count(1)
    page.keyboard.press("End")
    option = category.locator('option[value="qa-edge-category"]')
    expect(option).to_be_focused()
    expect(option).to_have_text(labels["category"])
    option_box = option.bounding_box()
    assert option_box["height"] >= 44 and 0 <= option_box["x"] < option_box["x"]+option_box["width"] <= width+1
    page.keyboard.press("Enter")
    expect(category).to_have_value("qa-edge-category")
    expect(news).to_be_visible()
    news.tap()
    expect(root.locator(".m-detail-meta h2")).to_have_text(labels["headline"])
    # The sticky header intentionally ellipsizes: the body heading must show everything.
    issues += overflow(page,"News detail (spaced headline)", [".m-detail-meta"], [".m-detail-meta h2",".m-detail-meta .badge"])
    page.evaluate("go('news-article','N9899')")
    expect(root.locator(".m-detail-meta h2")).to_have_text("A"*160)
    issues += overflow(page,"News detail (unbroken headline/category)", [".m-detail-meta",".m-detail-meta .badge"], [".m-detail-meta h2",".m-detail-meta .badge"])
    screenshot_dir = os.environ.get('ILD_EDGE_SCREENSHOTS')
    if screenshot_dir:
        page.screenshot(path=str(Path(screenshot_dir)/f'ild-edge-news-{width}-{lang}-{theme}.png'))
    page.evaluate("go('news')")
    root.locator('[data-action="compose-news"]').tap()
    title = root.locator("#news-title")
    title.fill(labels["headline"])
    expect(title).to_have_value(labels["headline"])
    root.locator("#news-kind").select_option("action")
    root.locator("#news-category").select_option("qa-edge-category")
    root.locator("#news-dept").select_option("QA")
    issues += overflow(page,"News composer",
        [".news-editor-section", ".news-editor-form :is(input:not([type=radio]), select, textarea)", ".news-editor-actions .btn"],
        [".news-editor-form label"])
    root.locator('.news-editor-options summary').tap()
    issues += overflow(page,"News composer (expanded options)", [".news-editor-option-fields", ".news-editor-priority"], [".news-editor-priority label"])
    page.evaluate("go('recruitment')")
    root.locator('[data-action="set-recruit-subtab"][data-tab="jobs"]').tap()
    job = root.get_by_text(labels["job"], exact=True)
    expect(job).to_be_visible()
    issues += overflow(page,"Recruitment jobs", [".m-seg-btn", ".m-pad article", "article .btn"], [".m-topbar-title", ".m-pad article > strong"])
    root.locator('[data-action="set-recruit-subtab"][data-tab="manage"]').tap()
    expect(root.locator('[data-action="open-new-job"]').first).to_be_visible()
    issues += overflow(page,"Recruitment management", [".m-seg-btn", ".m-topbar-actions .m-icon-btn", ".m-kpi-cell"], [".m-topbar-title"])
    root.locator('[data-action="set-recruit-subtab"][data-tab="pool"]').tap()
    pool = root.locator(".pool-card").filter(has_text=labels["name"])
    expect(pool).to_be_visible()
    expect(pool.locator(".pool-name")).to_have_text(labels["name"])
    expect(pool.get_by_text(labels["specialty"], exact=True)).to_be_visible()
    issues += overflow(page,"Talent Pool",
        [".pool-card", ".pool-action.btn", "#recruit-dept-filter", ".m-fab", ".m-topbar-actions .m-icon-btn"],
        [".pool-name", ".pool-secondary", ".pool-department", ".pool-label", ".pool-kind", ".m-topbar-title"])
    width_cta = root.locator('[data-action="open-talent-pool-new"]')
    expect(width_cta).to_be_visible()
    width_cta.tap()
    expect(root.locator("#tp-name")).to_be_visible()
    issues += overflow(page,"Talent Pool form",
        ["#talent-pool-form input:not(.sr-only)", "#talent-pool-form select", "#talent-pool-form textarea", ".m-sticky-footer button"],
        ["#talent-pool-form label"])
    print(f'{width} {lang}/{theme}: {len(issues)} issues', flush=True)
    for issue in issues:
        print('  '+issue, flush=True)
    return issues


def audit_desktop_article(page):
    login(page, "manager", "en", "dark")
    seed(page, "en")
    page.evaluate("go('news-article','N9899')")
    article = page.locator("#page .news-article-container")
    expect(article.locator("h1")).to_have_text("A"*160)
    expect(article.locator(".news-article-kicker > span").first).to_have_text("X"*60)
    return overflow(page,"Desktop News detail (unbroken headline/category)",
        [".news-article-container", ".news-article-kicker", ".news-article-meta-row"],
        [".news-article-title", ".news-article-kicker span", ".news-article-meta-row strong"])


if __name__ == "__main__":
    found = []
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(Path("apps/portal").resolve()))) as http:
        Thread(target=http.serve_forever, daemon=True).start()
        base = f'http://127.0.0.1:{http.server_port}/'
        try:
            with sync_playwright() as api:
                binary = os.environ.get("ILD_EDGE_BROWSER")
                browser = api.chromium.launch(**({"executable_path":binary} if binary else {"channel":"chrome"}))
                for width, lang, theme in ((320,"vi","light"),(320,"en","dark"),(390,"vi","dark"),(390,"en","light")):
                    page = browser.new_page(viewport={"width": width, "height": 820}, has_touch=True,
                                            reduced_motion="reduce", color_scheme=theme)
                    page.set_default_timeout(5500)
                    page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(base) else route.abort())
                    page.goto(base + "?demo=1", wait_until="domcontentloaded", timeout=20000)
                    found.extend(audit(page,width,lang,theme))
                    page.close()
                page = browser.new_page(viewport={"width":1280,"height":820}, reduced_motion="reduce", color_scheme="dark")
                page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(base) else route.abort())
                page.goto(base + "?demo=1", wait_until="domcontentloaded", timeout=20000)
                desktop_issues = audit_desktop_article(page)
                print(f"1280 en/dark News detail: {len(desktop_issues)} issues", flush=True)
                for issue in desktop_issues:
                    print('  '+issue, flush=True)
                found.extend(desktop_issues)
                page.close()
        finally:
            http.shutdown()
    if found:
        raise SystemExit(1)
