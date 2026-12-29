"""Measure real control boxes on the two mobile layouts. Run after the portal build."""
from pathlib import Path
from tempfile import TemporaryDirectory
from argparse import ArgumentParser
import json
from playwright.sync_api import sync_playwright, expect
import verify_wave1_crema_hr_ui as w1


def measure(page, width, area, selectors, rows):
    for selector in selectors:
        controls = page.locator(selector + ":visible")
        expect(controls.first).to_be_visible(timeout=5000)
        boxes = controls.evaluate_all("""items => items.map(el => {
          const r = el.getBoundingClientRect();
          return [r.width, r.height, el.dataset.value || el.dataset.action || el.className];
        })""")
        if not boxes:
            raise AssertionError(f"no control at {width} {selector}")
        for w,h,label in boxes:
            rows.append(dict(viewport=width, area=area, selector=selector, label=label,
                             w=round(w,2), h=round(h,2), ok=min(w,h) >= 44))


def audit(browser, width, rows, out):
    theme = "dark" if width == 390 else "light"
    with TemporaryDirectory(prefix="ild-control-") as data:
        proc, base = w1.start_server(data)
        try:
            for uid, route in [("ILD-001","chatbot"),("ILD-002","tickets")]:
                ctx = browser.new_context(viewport={"width":width, "height":844 if width == 390 else 1024},
                                          has_touch=True, reduced_motion="reduce", color_scheme=theme)
                try:
                    w1.install_routes(ctx,base,[])
                    p=ctx.new_page()
                    p.set_default_timeout(7000)
                    w1.login(p,base,uid,theme)
                    w1.go(p,route)
                    if uid=="ILD-001":
                        measure(p,width,"Crema",[".crema-ai-profile-toggle"],rows)
                        p.locator(".crema-ai-profile-toggle:visible").first.click()
                        p.fill("#ai-memory-new-input","Short answers")
                        p.locator("[data-action=add-ai-memory]").click()
                        measure(p,width,"Profile",[".ai-style-chip",".ai-style-range","[data-action=save-ai-profile]",
                                "[data-action=add-ai-memory]",".ai-memory-chip-del"],rows)
                        p.screenshot(path=out/f"profile-{width}.png")
                    else:
                        tab = p.locator("[data-action=set-tickets-workspace-tab][data-tab=hr-chat]").first
                        with p.expect_response(lambda r: r.url.endswith("/api/portal/hr-chat") and r.request.method=="GET"):
                            tab.click()
                        row = p.locator(".hr-inbox-row[data-id='HRC-001']")
                        expect(row).to_be_visible()
                        measure(p,width,"Inbox",[".hr-workspace-tab",".hr-filter-chip",".hr-inbox-refresh-btn",
                                ".hr-inbox-row",".hr-presence-switch"],rows)
                        p.screenshot(path=out/f"inbox-{width}.png")
                        row.click()
                        measure(p,width,"Thread",["[data-action=hr-inbox-mobile-back]","[data-action=escalate-hr-chat]",
                                                  "#hr-inbox-reply-form button[type=submit]"],rows)
                        p.screenshot(path=out/f"thread-{width}.png")
                    if p.evaluate("document.documentElement.scrollWidth > innerWidth + 1"):
                        raise AssertionError(f"{route} overflow at {width}")
                finally:
                    ctx.close()
        finally:
            proc.kill()
            proc.wait(timeout=5)


def main():
    cli=ArgumentParser()
    cli.add_argument("--out", required=True, type=Path)
    out=cli.parse_args().out
    out.mkdir(exist_ok=True,parents=True)
    rows=[]
    with sync_playwright() as api:
        try:
            browser=api.chromium.launch(channel="chrome")
        except Exception:
            browser=api.chromium.launch()
        try:
            for width in (390,768):
                audit(browser,width,rows,out)
        finally:
            browser.close()
    (out/"touch.json").write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding="utf-8")
    failures=[r for r in rows if not r["ok"]]
    for r in failures:
        print("{viewport} {area} {selector} {label} {w}x{h}".format(**r))
    print(f"Touch targets below 44 CSS px: {len(failures)} / {len(rows)}")
    return int(bool(failures))


if __name__=="__main__":
    raise SystemExit(main())
