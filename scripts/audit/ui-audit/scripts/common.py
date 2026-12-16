"""Shared helpers for the mobile audit (read-only against app source)."""
import json, os, sys
from playwright.sync_api import sync_playwright

BASE = 'http://localhost:8765/index.demo.html'
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SHOTS = os.path.join(ROOT, 'screenshots')
UA = ('Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 '
      '(KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1')
VIEWPORTS = {
    '360x640': (360, 640), '375x667': (375, 667), '390x844': (390, 844),
    '430x932': (430, 932), '844x390': (844, 390), '768x1024': (768, 1024), '1024x768': (1024, 768),
}

def new_ctx(p, vp='390x844', mobile=True, **kw):
    w, h = VIEWPORTS[vp] if isinstance(vp, str) else vp
    b = p.chromium.launch(channel='chrome')
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2,
                        is_mobile=mobile, has_touch=mobile, user_agent=UA if mobile else None, **kw)
    return b, ctx

def login(pg, user=None):
    pg.goto(BASE); pg.wait_for_timeout(1200)
    if user:
        pg.select_option('#login-username', user)
    pg.evaluate("()=>{const f=document.querySelector('#login-form'); f && authenticate(f)}")
    pg.wait_for_timeout(1500)

def shot(pg, name, full=False):
    path = os.path.join(SHOTS, name + '.png')
    pg.screenshot(path=path, full_page=full)
    return path
