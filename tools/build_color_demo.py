"""Color demo (not live): the site in brown + pale gold + glowing gold.
Builds preview-colors.html from index.html by remapping the colors inside the <style> blocks only.
Run: python3 tools/build_color_demo.py"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = (root / 'index.html').read_text(encoding='utf-8')

BROWN, BROWN2, BROWN3 = '#2a1c14', '#33231a', '#3d2b20'
PALE = '#ead9b0'          # pale gold: body text
PALE2 = '#cdb68c'         # pale gold, muted
GLOW = '#f0c35e'          # glowing gold: accents
MAP = {
    # light backgrounds -> brown
    '#efe6da': BROWN, '#f2eee6': BROWN, '#f4f0e8': BROWN, '#ebe5da': BROWN2, '#e9e2d6': BROWN2, '#e1d9cb': BROWN3,
    '#fffaf2': BROWN2, '#fffdf9': BROWN2, '#d6ccbc': '#5c4431', '#cdbfa9': '#6e5439', '#b8a990': '#7d6244',
    # dark text -> pale gold
    '#231812': PALE, '#1d140f': '#f6e6bd', '#2c1f18': PALE, '#4a3426': '#dcc69a', '#4a3a2e': '#dcc69a', '#3a2d23': '#d4bd92',
    '#7a6a5c': PALE2, '#8a7a6a': '#bfa780', '#9a8a7a': '#b49c76',
    # golds -> glowing gold
    '#8a5c2e': GLOW, '#7c5129': '#e3ae48', '#b48a56': '#f2c870', '#b88a52': '#efc062', '#c79a5c': '#f1c46a', '#c9a46c': '#f3cb7a',
    '#e6cc9c': '#f8dfa2', '#e8cc95': '#f9e0a4', '#fff3d4': '#fff2c8',
}
EXTRA = f"""
/* ===== color demo: brown · pale gold · glowing gold ===== */
:root{{--metal:linear-gradient(115deg,#a8742a 0%,#e0aa4a 18%,#ffe39a 38%,#fff6d6 46%,#f2c35e 58%,#c98f34 78%,#ffd779 100%)}}
html,body{{background:{BROWN}!important;color:{PALE}}}
h1,h2,.tagline,.metal{{text-shadow:0 0 22px rgba(255,200,90,.28)}}
.btn-gold{{box-shadow:0 0 0 1px rgba(255,215,120,.35),0 8px 28px -6px rgba(255,190,70,.55)}}
.btn-gold:hover{{box-shadow:0 0 0 1px rgba(255,225,140,.6),0 10px 34px -4px rgba(255,200,80,.75)}}
img.person,.hwin img{{filter:none}}
.prevtag{{position:fixed;inset-inline-start:12px;bottom:12px;z-index:999;background:{GLOW};color:#2a1c14;font:500 12px/1 Heebo,sans-serif;letter-spacing:.08em;padding:8px 12px;border-radius:2px;box-shadow:0 0 18px rgba(255,200,90,.5)}}
"""

def remap(css):
    for a, b in MAP.items():
        css = re.sub(re.escape(a), b, css, flags=re.I)
    return css

out = re.sub(r'(<style[^>]*>)(.*?)(</style>)', lambda m: m.group(1) + remap(m.group(2)) + m.group(3), src, flags=re.S)
out = out.replace('</head>', f'<meta name="robots" content="noindex"><style id="color-demo">{EXTRA}</style>\n</head>', 1)
out = out.replace('<body>', '<body><div class="prevtag">דמו צבעים · לא באוויר</div>', 1)
(root / 'preview-colors.html').write_text(out, encoding='utf-8')
print('built preview-colors.html')
