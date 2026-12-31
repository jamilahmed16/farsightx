"""Builds one self-contained preview page from the local home page. Usage: build.py <home url> <links url> <output>"""
import base64, mimetypes, re, sys, urllib.parse, urllib.request
from pathlib import Path
src, links, out = sys.argv[1:4]
here = Path(__file__).parent
get = lambda u: urllib.request.urlopen(u).read()
def data(u):
    p = urllib.parse.urlparse(u).path
    t = {'.woff2': 'font/woff2', '.webp': 'image/webp', '.svg': 'image/svg+xml'}.get(Path(p).suffix) or mimetypes.guess_type(p)[0]
    return f'data:{t};base64,' + base64.b64encode(get(u)).decode()
def css(text, base):
    def f(m):
        u = m[1].strip('\'"')
        return m[0] if u.startswith(('data:', '#')) else f'url({data(urllib.parse.urljoin(base, u))})'
    return re.sub(r'url\(([^)]+)\)', f, text)
h = get(src).decode()
def sheet(m):
    u = urllib.parse.urljoin(src, re.search(r'href=[\'"]([^\'"]+)', m[0])[1].replace('&#038;', '&'))
    return '<style>' + css(get(u).decode(), u) + '</style>'
h = re.sub(r'<link[^>]+rel=[\'"]stylesheet[\'"][^>]*>', sheet, h)
h = re.sub(r'(<style[^>]*>)(.*?)(</style>)', lambda m: m[1] + css(m[2], src) + m[3], h, flags=re.S)
h = re.sub(r'<script.*?</script>|<link[^>]+>', '', h, flags=re.S)
h = re.sub(r'<img[^>]+src="([^"]+)"', lambda m: m[0].replace(m[1], data(urllib.parse.urljoin(src, m[1]))), h)
root = src.rstrip('/')
h = re.sub(r'href="(?:%s)?/?#' % re.escape(root), 'href="#', h).replace(root, links.rstrip('/'))
h = h.replace('</head>', '<style>' + (here / 'hero-3d.css').read_text() + '</style></head>').replace('</body>', '<script>' + (here / 'hero-3d.js').read_text() + '</script></body>')
Path(out).write_text(h)
