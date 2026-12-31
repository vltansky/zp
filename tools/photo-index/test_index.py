"""Offline checks for the archive reader, no network access needed."""
from pathlib import Path
from tempfile import TemporaryDirectory
import csv
import json
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from lxml import html

from build import forum, walk, wiki
from fetch import FORUM, IMAGE, ROOT, SAMPLES, SIGHTS, TOPICS, cache_name, external, fill, offsets, WIKI
from inventory import directory, summarize, wiki_inventory


class IndexTests(unittest.TestCase):
    def test_neighbours_are_deduplicated_and_uncached_counts_are_unknown(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / 'raw').mkdir()
            for number in ('12', '14'):
                (root / 'raw' / cache_name(WIKI + number + '/ru/')).write_text("""
                    <title>Кинотеатр</title><a href="http://wikimapia.org/13/ru/x">=name</a>
                    <a href="https://wikimapia.org/13/ru/">again</a>
                    <a href="https://wikimapia.org.invalid/15/ru/">ignore</a>""")
            wiki_inventory(root, [('Wikimapia', '12', '', '', '', '2015-03-01')])
            with (root / 'wikimapia.csv').open() as file:
                result = list(csv.DictReader(file))
            self.assertEqual([r['records_2015_2016'] for r in result], ['1', '', '0'])
            self.assertEqual(result[1]['referring_cards'], '12 14')
            self.assertEqual(result[1]['status'], 'candidate')
            self.assertEqual(result[1]['title'], "'=name")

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

    def test_forum_signature_is_not_a_photo(self):
        page = html.fromstring("""
            <a name="p24"></a><div style="float: right">2 апр 2015</div>
            <div class="postbody"><img src="/street.gif"></div>
            <div class="postbody"><br>_________________<br><img src="/signature.gif"></div>""")
        self.assertEqual([row[4] for row in forum(page, '24')],
                         ['https://forum.zabor.zp.ua/street.gif'])

    def test_broken_quoted_card_title(self):
        page = html.fromstring("""
            <title>Кафе "Проспект" - Запорожье</title>
            <meta property="og:title" content="Кафе "Проспект" - Wikimapia">
            <meta property="place:location:latitude" content="47.85">
            <meta property="place:location:longitude" content="35.11">
            <a data-uploaded="10 years ago" href="https://example.org/photo">Photo</a>""")
        self.assertEqual(next(wiki(page, '10607762', {}))[2], 'Кафе "Проспект" - Запорожье')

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

    @patch('fetch.time.sleep')
    @patch('fetch.subprocess.run')
    def test_same_card_can_redirect_to_ukrainian(self, run, sleep):
        url = WIKI + '39712872/ru/'
        target = WIKI + '39712872/uk/cafe'
        run.return_value.returncode = 0
        with TemporaryDirectory() as tmp, patch('fetch.wiki_urls', return_value=[url]):
            root = Path(tmp)
            for other in (WIKI + '39712873/uk/cafe', WIKI + '39712872/ukraine/cafe'):
                run.return_value.stdout = f'\n301\n{other}'.encode()
                fill(root, 2, 'cards')
                self.assertEqual(run.call_args.args[0][-1], url)
            run.side_effect = [
                SimpleNamespace(returncode=0, stdout=f'\n301\n{target}'.encode()),
                SimpleNamespace(returncode=0, stdout=b'<meta property="place:location:latitude">\n200\n'),
            ]
            fill(root, 2, 'cards')
            self.assertEqual(run.call_args.args[0][-1], target)
            self.assertTrue((root / 'raw' / cache_name(url)).is_file())
            sleep.assert_called_once()

    @patch('fetch.subprocess.run')
    def test_source_batches_are_independent_and_resume(self, run):
        url = 'https://photos.wikimapia.org/p/00/03/60/01/38_big.jpg'
        run.return_value.returncode = 0
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            raw = root / 'raw'
            raw.mkdir()
            (raw / cache_name(SIGHTS)).write_text('<a href="other">ignored</a>')
            (raw / cache_name(WIKI + '12/ru/')).write_text(f'<a data-uploaded="10" href="{url}"></a>')
            run.return_value.stdout = b'\n404\n'
            fill(root, 1, 'forum')
            self.assertEqual(run.call_args.args[0][-1], FORUM + '31768')
            fill(root, 1, 'cards')
            self.assertTrue(run.call_args.args[0][-1].startswith(WIKI))
            run.return_value.stdout = b'Last-Modified: Mon, 20 Jun 2016 15:00:00 GMT\n200\n'
            fill(root, 1, 'dates')
            self.assertEqual(run.call_args.args[0][-2:], ['--head', url])
            self.assertEqual(json.loads((root / 'dates.json').read_text()), {url: '2016-06-20'})
            fill(root, 1, 'dates')
            self.assertEqual(run.call_count, 3)

    def test_forum_fetch_plan_has_unambiguous_coverage(self):
        self.assertEqual(len(TOPICS), len(set(TOPICS)))
        self.assertEqual(len(SAMPLES), len(set(SAMPLES)))
        self.assertTrue(set(TOPICS).isdisjoint(topic for topic, _ in SAMPLES))
        for topic, offset in SAMPLES:
            with self.subTest(topic=topic, offset=offset):
                self.assertGreaterEqual(offset, 0)
                self.assertEqual(offset % 25, 0)

    def test_paging_is_scoped_to_one_topic(self):
        with TemporaryDirectory() as folder:
            page = Path(folder) / 'page'
            page.write_text("""
            <a href="./viewtopic.php?t=120&amp;start=100"></a>
            <a href="./viewtopic.php?t=12&amp;start=50"></a>
            <a href="./viewtopic.php?start=25&amp;t=12"></a>
            <a href="./viewtopic.php?start=25&amp;t=12"></a>
            <a href="./viewforum.php?f=12&amp;start=200"></a>
            """)
            self.assertEqual(list(offsets(page, 'viewtopic.php', 't', 12, 25)), [25, 50])
            self.assertEqual(list(offsets(page, 'viewforum.php', 'f', 12, 50)), [50, 100, 150, 200])

    def test_sights_year_intersection_and_deduplication(self):
        def listing(topic, first, last):
            return f"""<tr><td><a class="topictitle" title="Добавлено: 1 янв {first}"
                       href="./viewtopic.php?f=115&amp;t={topic}">Парк</a></td>
                       <td><p class="topicdetails">3</p><p class="topicdetails">19</p>
                       <p class="topicdetails">2 янв {last}</p></td></tr>"""
        with TemporaryDirectory() as folder:
            raw = Path(folder)
            (raw / cache_name(SIGHTS)).write_text('<table>' + listing(10, 2012, 2014)
                + listing(11, 2018, 2020) + listing(12, 2011, 2012) + '</table>')
            (raw / cache_name(SIGHTS + '&start=50')).write_text(
                '<table>' + listing(10, 2012, 2014) + listing(13, 2016, 2024) + '</table>')
            self.assertEqual(set(directory(raw)), {10, 13})

    def test_manifest_reports_missing_pages_and_is_deterministic(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            raw = root / 'raw'
            raw.mkdir()
            for name in ('matched.csv', 'matched-2015-2016.csv'):
                (root / name).write_text('')
            first, second = FORUM + '31768', FORUM + '31768&start=25'
            (raw / cache_name(first)).write_text('page')
            undated = ('Wikimapia', '12', '', '', 'photo1', '10 years ago', 'upload age')
            dated = ('Wikimapia', '12', '', '', 'photo2', '2016-01-01', 'last-modified')
            with patch('inventory.page_urls', return_value=[first, second]):
                summarize(root, [undated, dated, undated])
                initial = (root / 'manifest.json').read_bytes()
                self.assertEqual(json.loads(initial)['missing_pages'], [second])
                self.assertEqual(json.loads(initial)['undated_images'], ['photo1'])
                summarize(root, [undated, dated, undated])
                self.assertEqual((root / 'manifest.json').read_bytes(), initial)

    def test_no_archive_in_repo(self):
        with self.assertRaises(ValueError):
            external(ROOT / 'cache')


if __name__ == '__main__':
    unittest.main()
