"""Verify the rendered site with Python 3. Run after node src/build.mjs."""
import json
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree

DIST = Path(__file__).resolve().parents[1] / 'preview'


class Document(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.tags = []
        self.schemas = []
        self.title = ''
        self.mode = None
        self.feed(path.read_text(encoding='utf-8'))
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.tags.append((tag, attrs))
        if tag == 'title':
            self.mode = 'title'
        if tag == 'script' and attrs.get('type') == 'application/ld+json':
            self.mode = 'ld'

    def handle_endtag(self, tag):
        if tag in ('title', 'script'):
            self.mode = None

    def handle_data(self, data):
        if self.mode == 'title':
            self.title += data
        if self.mode == 'ld':
            self.schemas.append(json.loads(data))

    def get(self, tag, **attrs):
        return [a for t, a in self.tags if t == tag and all(a.get(k) == v for k, v in attrs.items())]


def validate():
    sitemap = ElementTree.parse(DIST / 'sitemap.xml')
    urls = [n.text for n in sitemap.iterfind('.//{*}loc')]
    assert urls and len(set(urls)) == len(urls)
    assert len(urls) == len(list(DIST.rglob('index.html')))
    origin = urls[0].rstrip('/')
    assert origin.startswith('https://')
    assert f'Sitemap: {origin}/sitemap.xml' in (DIST / 'robots.txt').read_text()
    titles, descriptions = set(), set()
    for url in urls:
        path = urlsplit(url).path
        doc = Document(DIST / path.lstrip('/') / 'index.html')
        assert doc.title and doc.title not in titles, url
        titles.add(doc.title)
        desc, = doc.get('meta', name='description')
        assert desc['content'] and desc['content'] not in descriptions, url
        descriptions.add(desc['content'])
        canonical, = doc.get('link', rel='canonical')
        assert canonical['href'] == url and origin + path == url, url
        assert len(doc.get('main')) == len(doc.get('h1')) == 1, url
        assert all('alt' in pic for pic in doc.get('img')), url
        cover, = doc.get('meta', property='og:image')
        assert (DIST / urlsplit(cover['content']).path.lstrip('/')).is_file(), url
        assert doc.get('meta', property='og:url')[0]['content'] == url, url
        ids = [attrs['id'] for _, attrs in doc.tags if 'id' in attrs]
        assert len(ids) == len(set(ids)), url
        for link in doc.get('a'):
            href = link['href']
            if href.startswith('#'):
                assert href[1:] in ids, (url, href)
            elif href.startswith('/'):
                assert origin + urlsplit(href).path in urls, (url, href)
            else:
                assert href == 'mailto:info@balladk.com' or href.startswith('https://'), (url, href)
        schemas = {s['@type']: s for s in doc.schemas}
        assert ('WebSite' if path == '/' else 'BreadcrumbList') in schemas, url
        if path.startswith('/blog/') and path != '/blog/':
            article = schemas['BlogPosting']
            assert article['url'] == url and article['description'] == desc['content'], url
            assert article['author']['url'] == origin + '/#balla', url
            assert doc.get('article'), url
    print(f'PASS: {len(urls)} URLs checked for sitemap coverage, metadata, links, images and structured data.')


if __name__ == '__main__':
    validate()
