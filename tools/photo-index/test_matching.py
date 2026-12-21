"""Offline checks for place hints from local headings and card titles."""
import re
import unittest
from unittest.mock import patch

from build import HEADING_NOTES, KEYWORDS, LANDMARKS, annotate, citation_key, image_key, local_note
from fetch import ROOT


class PlaceMatchingTests(unittest.TestCase):
    def test_playground_fortress_captions(self):
        for caption in ('А ведь когда-то эта крепость была такой.', 'Вот так сегодня крепость выглядит'):
            self.assertEqual(local_note('ZaBor', '53210', caption), 'labour-fortress.md')
            self.assertIsNone(local_note('ZaBor', '31768', caption))
        self.assertIsNone(local_note('ZaBor', '53210', 'Суровая песочница. Кияшко 9'))

    def test_only_wikimapia_sizes_share_an_image_key(self):
        photo = 'photos.wikimapia.org/p/00/05/39/55/90'
        self.assertEqual(image_key(photo + '_full.jpg'), photo + '_big.jpg')
        for other in ('example.org', 'photos.wikimapia.org.example', 'photos.wikimapia.org/p'):
            url = other + '/90_full.jpg'
            self.assertEqual(image_key(url), url)

    def test_captions_with_specific_landmarks(self):
        for name, caption in [
            ('dnipro-khortytsia.md', 'Фото Арочного моста в Запорожье'),
            ('dnipro-khortytsia.md', 'Арковий міст'),
            ('dnipro-khortytsia.md', 'Мосты Преображенского'),
            ('cafe-terrace-seats.md', 'Тут колись був шаховий клуб “Думка”.'),
            ('shevchenka-maiakovskoho.md', 'Годинник закоханих.'),
        ]:
            self.assertTrue((ROOT / 'docs/places' / name).is_file())
            self.assertRegex(caption, re.compile(KEYWORDS[name], re.I))
        self.assertNotRegex('Арочный вход в парк', re.compile(KEYWORDS['dnipro-khortytsia.md'], re.I))

    def test_card_citations_match_with_or_without_language(self):
        card = 'wikimapia.org/11803394/'
        self.assertEqual(citation_key(card + 'ru/#photo'), card)
        self.assertEqual(citation_key(card), card)
        for other in (card + 'ru/slug', card + 'ru/?id=2', 'example.org/11803394/ru/'):
            self.assertEqual(citation_key(other), other)

    @patch('build.records')
    def test_walk_targets_are_keyed_by_photo_not_page_position(self, records):
        records.return_value = [
            ('Vmylenko', str(i), 'Прогулянка', 'https://example.org/article',
             f'https://img-fotki.yandex.ru/get/0_{key}_x.jpg', '2015-12-30', 'published', '', '', '')
            for i, key in enumerate([*reversed(LANDMARKS), '116fff'])
        ]
        *matched, unknown = annotate(None)
        self.assertEqual([r[14] for r in matched], list(reversed(LANDMARKS.values())))
        for row in matched:
            self.assertEqual(row[13], 'caption_target')
            self.assertTrue(all(isinstance(n, (int, float)) for n in row[11:13]))
        self.assertEqual(unknown[11:15], ('', '', '', ''))

    @patch('build.records')
    def test_archive_matches_require_the_post_and_the_attachment(self, records):
        records.return_value = [
            ('ZaBor', topic, 'Архив', f'https://forum.zabor.zp.ua/viewtopic.php?p={post}#p{post}',
             'https://example.org/' + filename, '2015-03-06', 'posted', '', '', '')
            for topic, post, filename in [
                ('31768', '622021', 'n_D2n_ZVBM_a_E.jpg'),
                ('43994', '616245', '7vhq_B9bh_CWI.jpg'),
                ('31768', '622021', 'another.jpg'),
                ('31768', '622022', 'n_D2n_ZVBM_a_E.jpg'),
                ('43994', '622021', 'n_D2n_ZVBM_a_E.jpg'),
            ]
        ]
        island, circus, *other = annotate(None)
        self.assertEqual(island[13:15], ('caption_target', 'island'))
        self.assertEqual(circus[13:15], ('caption_target', 'circus'))
        self.assertTrue(all(row[11:15] == ('', '', '', '') for row in other))
        self.assertEqual(island[7:9], ('', ''))

    def test_heading_variants(self):
        cases = {
            'Пикет возле мэрии': 'pravdy-6.md',
            'За кинотеатром им. Довженко': 'pravdy-6.md',
            'Рождество на Фествиальной': 'sobornyi-damba-festyvalna.md',
            'На Фестивалке снова аттракционы': 'sobornyi-damba-festyvalna.md',
            'Реконструкция площади перед ОГА': 'sobornyi-damba-festyvalna.md',
            'На пр. Соборный, 190': 'sobornyi-arches.md',
            'Фонтаны на пл. Поляка': 'sobornyi-arches.md',
            'В парке Трудовой славы мастерят дорожку': 'labour-park.md',
            'Пожар в Запорожской Сечи на Хортице': 'dnipro-khortytsia.md',
            'Казаки у Запорожской Сечи': 'dnipro-khortytsia.md',
            'На «Радуге»': 'balka-raduga.md',
            'На каскаде фонтанов "Радуга"': 'rainbow-cascade.md',
        }
        self.assertEqual(set(cases.values()), set(HEADING_NOTES))
        for caption, note in cases.items():
            with self.subTest(caption=caption):
                self.assertTrue((ROOT / 'docs/places' / note).is_file())
                self.assertEqual(local_note('ZaBor', '58529', caption), note)
                self.assertIsNone(local_note('ZaBor', '31768', caption))

    def test_unrelated_or_ambiguous(self):
        for caption in ('Радуга в Запорожье', 'Фестиваль в парке', 'Газета Запорожской Сечи',
                        'У мэрии и на Фестивалке', 'пр. Соборный, 190а', 'Пресс-служба ОГА'):
            with self.subTest(caption=caption):
                self.assertIsNone(local_note('ZaBor', '58529', caption))
        self.assertIsNone(local_note('ZaBor', '63942', 'Стена любви в Париже'))
        self.assertEqual(local_note('ZaBor', '63942', 'на стене кинотеатра Довженко'), 'pravdy-6.md')
        title = 'Запорожский городской совет - Wikimapia'
        self.assertEqual(local_note('Wikimapia', '299867', title), 'pravdy-6.md')
        self.assertIsNone(local_note('Wikimapia', '299867', 'Другой объект'))
        self.assertIsNone(local_note('Wikimapia', '1', title))

    @patch('build.records')
    def test_heading_adds_only_keyword_and_preserves_existing_match(self, records):
        records.return_value = [
            ('ZaBor', '58529', 'Лента', 'https://example.org/post', 'https://example.org/photo',
             '2015-01-01', 'posted', '', '', caption)
            for caption in ('Рождество на Фествиальной', 'Днепрогэс и площадь перед ОГА')
        ]
        new, existing = annotate(None)
        self.assertEqual(new[9:-1], ('keyword', 'sobornyi-damba-festyvalna.md', '', '', '', '', ''))
        self.assertEqual(new[-1], 'Рождество на Фествиальной')
        self.assertEqual(existing[9:11], ('keyword', 'dniprohes.md'))


if __name__ == '__main__':
    unittest.main()
