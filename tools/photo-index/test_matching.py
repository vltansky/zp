"""Offline checks for place hints from local headings and card titles."""
import unittest
from unittest.mock import patch

from build import HEADING_NOTES, annotate, local_note
from fetch import ROOT


class PlaceMatchingTests(unittest.TestCase):
    def test_playground_fortress_captions(self):
        for caption in ('А ведь когда-то эта крепость была такой.', 'Вот так сегодня крепость выглядит'):
            self.assertEqual(local_note('ZaBor', '53210', caption), 'labour-fortress.md')
            self.assertIsNone(local_note('ZaBor', '31768', caption))
        self.assertIsNone(local_note('ZaBor', '53210', 'Суровая песочница. Кияшко 9'))

    def test_heading_variants(self):
        cases = {
            'Пикет возле мэрии': 'pravdy-6.md',
            'За кинотеатром им. Довженко': 'pravdy-6.md',
            'Рождество на Фествиальной': 'sobornyi-damba-festyvalna.md',
            'На Фестивалке снова аттракционы': 'sobornyi-damba-festyvalna.md',
            'Реконструкция площади перед ОГА': 'sobornyi-damba-festyvalna.md',
            'На пр. Соборный, 190': 'sobornyi-arches.md',
            'Фонтаны на пл. Поляка': 'sobornyi-arches.md',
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
        self.assertEqual(new[9:], ('keyword', 'sobornyi-damba-festyvalna.md', '', '', '', '', ''))
        self.assertEqual(existing[9:11], ('keyword', 'dniprohes.md'))


if __name__ == '__main__':
    unittest.main()
