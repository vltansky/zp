"""Offline checks for the archive reader, no network access needed."""
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from lxml import html

from build import forum, walk, wiki
from fetch import IMAGE, ROOT, cache_name, external, fill, WIKI


class IndexTests(unittest.TestCase):
    def test_forum_quotes_duplicates_and_multiple_headings(self):
        page = html.fromstring("""
            <html><title>Лента • ZaBor</title><body>
            <a name="p24"></a><div style="float: right">2 апр 2015</div>
            <div class="postbody"><div class="quote"><img src="/ignore"></div>
            <strong>А</strong><img src="/a.jpg"><img src="/a.jpg">
            <strong>Б</strong><img src="/b.jpg"><img src="/smiles/hi.gif"></div>
            </body></html>""")
        rows = list(forum(page, '58529'))
        self.assertEqual([r[-1] for r in rows], ['А', 'Б'])
        self.assertEqual(rows[0][5:7], ('2015-04-02', 'posted'))
        self.assertTrue(rows[1][3].endswith('?p=24#p24'))

    def test_wiki_date_and_marker(self):
        url = 'https://photos.wikimapia.org/p/00/03/60/01/38_big.jpg'
        self.assertTrue(IMAGE.fullmatch(url))
        self.assertFalse(IMAGE.fullmatch(url + '?other=1'))
        page = html.fromstring(f"""
            <meta property="place:location:latitude" content="47.85">
            <meta property="place:location:longitude" content="35.11">
            <a data-uploaded="10 years ago" href="{url}">Photo</a>""")
        self.assertEqual(next(wiki(page, '1', {}))[6], 'upload age')
        row = next(wiki(page, '1', {url: '2014-04-04'}))
        self.assertEqual(row[5:9], ('2014-04-04', 'last-modified', '47.85', '35.11'))

    def test_article_images_only(self):
        image = '<img src="https://img-fotki.yandex.ru/a.jpg">'
        page = html.fromstring(f'{image}<article><p>Вокзал</p>{image}</article>')
        self.assertEqual([r[-1] for r in walk(page)], ['Вокзал'])

    @patch('fetch.subprocess.run')
    def test_budget_counts_canonical_redirect_and_rejects_other_hosts(self, run):
        url = WIKI + '123/ru/'
        run.return_value.returncode = 0
        with TemporaryDirectory() as folder, patch('fetch.page_urls', return_value=[url]):
            run.return_value.stdout = f'\n301\n{url}slug'.encode()
            fill(Path(folder), 1)
            self.assertEqual(run.call_count, 1)
            run.return_value.stdout = b'\n301\nhttps://example.org/not-a-card'
            fill(Path(folder), 2)
            self.assertEqual(run.call_count, 2)
            self.assertFalse((Path(folder) / 'raw' / cache_name(url)).exists())

    def test_no_archive_in_repo(self):
        with self.assertRaises(ValueError):
            external(ROOT / 'cache')


if __name__ == '__main__':
    unittest.main()
