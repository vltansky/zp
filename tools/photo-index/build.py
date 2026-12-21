"""Build a source index offline. The image files themselves are never copied."""
import argparse
from collections import Counter
import csv
from datetime import date
from functools import lru_cache
import json
import re
from urllib.parse import urljoin, urlsplit

from lxml import html

from fetch import FORUM, ROOT, WALK, WIKI, external
from inventory import summarize, wiki_title

MONTHS = 'янв фев мар апр май июн июл авг сен окт ноя дек'.split()
TOPIC_NOTES = {'52978': 'sobornyi-damba-festyvalna.md', '71683': 'street-surface.md',
               '72117': 'shevchenka-maiakovskoho.md', '53821': 'shevchenka-maiakovskoho.md',
               '52140': 'dnipro-khortytsia.md', '59445': 'dniprohes.md'}
# Captioned landmarks in the 2015 walk. Key by image filename, not order on the page.
LANDMARKS = {'116090': 'station', '116091': 'station', '1160ef': 'damba',
             '1160f0': 'damba', '1160ff': 'festival', '116108': 'dovzhenko',
             '11610b': 'circus', '116126': 'college', '11612f': 'city-hall',
             '116131': 'bulvar', '116132': 'bulvar', '116133': 'bulvar',
             '116136': 'bulvar', '116137': 'dk', '116138': 'city-hall'}
KEYWORDS = {
    'dniprohes.md': r'днепрог[эе]с|дніпрогес|плотин[аеуы]',
    'teatralnyi-hotel.md': r'(?:гостиниц[ауеы]|готел[іюь]) [«"]?театральн',
    'shevchenka-maiakovskoho.md': r'годинник закоханих|(?:бульвар\w*|б[.-]р|бул\.)\s*шевченк|маяковс',
    'rainbow-cascade.md': r'каскад.{0,6}ра(?:ду|йду)г',
    'round-house.md': r'кругл(?:ый|ого|ом) дом',
    'labour-fortress.md': r'трудовой славы.{0,60}городок-крепость',
    'labour-park.md': r'трудовой славы|трудової слави',
    'dnipro-khortytsia.md': (
        r'хортиц|\b(?:арочн(?:ый|ого|ом)|арков(?:ий|ого|ому)) м[оі]ст'
        r'|\bм[оі]ст[аыи]? преображенс'
    ),
    'cafe-terrace-seats.md': r'шаховий клуб [«“"]Думка[»”"]',
    'krytyi-rynok.md': r'крыт(?:ый|ого|ом) рын',
    'puppet-theatre.md': r'театр[ае]? кукол',
    'borodynskyi.md': r'бородинс',
    'sobornyi-damba-festyvalna.md': r'фестивальн|\bдамб[аеуыі]',
    'stalevariv.md': r'\bсталевар[оі]в\b',
    'vakhtenna.md': r'вахтенн',
    'sobornyi-dniprohes-festyvalna.md': r'соборн(?:ый|ий) просп',
    'footbridge.md': r'пешеходн\w* мост.{0,30}набережн|мост возле отеля .шератон.{0,28}набережн',
    'creativity-palace.md': r'двор(?:ец|ца) (?:детского творчества|пионеров)',
    'balka-raduga.md': r'балк[аеуы] (?:радуг|райдуг)',
    'sobornyi-arches.md': r'площади поляка|площі поляка',
    'cable-fork.md': r'вантов\w* м[оі]ст',
}
COLUMNS = ['provider', 'id', 'topic_or_place', 'source', 'image_url', 'date',
           'date_type', 'place_lat', 'place_lon', 'match_type', 'places_notes',
           'game_x', 'game_z', 'coordinate_type', 'game_place_id', 'building_ways', 'feed_heading']


# Single-image posts in the two requested collections. The target is a
# navigation aid, never the camera position or evidence of the capture year.
# Check the linked file too, in case a post is edited or gains another image.
POST_TARGETS = {
    ('31768', '608156', '0_1755f_16824feb_XL.jpg'): 'island',
    ('31768', '616262', 'v9f_Aa_Iaq0_DI.jpg'): 'island',
    ('31768', '622021', 'n_D2n_ZVBM_a_E.jpg'): 'island',
    ('31768', '639749', 'IKa6q_HGqfq_U.jpg'): 'island',
    ('31768', '735822', 'IMG_5984.jpg'): 'island',
    ('43994', '616245', '7vhq_B9bh_CWI.jpg'): 'circus',
    ('43994', '764880', 'ey_Ea_Fs_J_Tsg.jpg'): 'festival',
}


# Local captions only. In a general discussion a post can mention several
# unrelated places, e.g. the Paris wall in the Dovzhenko mural thread.
HEADING_NOTES = {
    'pravdy-6.md': (
        r'\b(?:в|у|под|возле|перед|под стенами|на площади) (?:мэри(?:и|ей)|горсовет(?:а|е|ом))\b'
        r'|\bмэрия\b'
        r'|\b(?:кинотеатр(?:а|е|ом)?|кт|возле) (?:им\. )?довженко\b'
    ),
    'sobornyi-damba-festyvalna.md': (
        r'\bфестивалк[аеуи]\b|\bна фествиальной\b'  # typo in Christmas heading
        r'|\b(?:возле|под|перед) (?:запорожской )?з?ога\b'
    ),
    'sobornyi-arches.md': r'\bпл\. поляка\b|\bпр\. соборный, 190(?![\w/-])',
    'labour-park.md': r'\bпарк[аеу]? трудовой славы\b',
    'dnipro-khortytsia.md': r'\b(?:у|на|в) запорожской сечи\b',
    'balka-raduga.md': r'\bна [«"]?радуге\b|\bвознесеновском парке\b',
    'rainbow-cascade.md': r'\bкаскаде фонтанов [«"]?радуга\b',
}


def local_note(provider, ident, text):
    if provider == 'Wikimapia' and ident == '299867' and text == 'Запорожский городской совет - Wikimapia':
        return 'pravdy-6.md'
    if provider != 'ZaBor':
        return None
    if ident == '53210' and re.search(r'\b(?:эта крепость была такой|сегодня крепость выглядит)\b', text, re.I):
        return 'labour-fortress.md'
    if ident == '63942' and re.search(r'\bкинотеатра (?:им\. )?довженко\b', text, re.I):
        return 'pravdy-6.md'
    if ident == '58529':
        hits = [name for name, pattern in HEADING_NOTES.items() if re.search(pattern, text, re.I)]
        if len(hits) == 1:
            return hits[0]
    return None


def forum(page, topic):
    title = page.xpath('string(//title)').split('•')[0].strip()
    for body in page.xpath('//div[@class="postbody"]'):
        # ZaBor renders signatures as a second postbody with a fixed divider.
        if body.xpath('preceding-sibling::*[1][@class="postbody"]') and (
                len(body) >= 2 and body[0].tag == body[1].tag == 'br'
                and (body[0].tail or '').strip() == '_________________'):
            continue
        post = body.xpath('string(preceding::a[starts-with(@name,"p")][1]/@name)')[1:]
        head = body.xpath('string(preceding::div[contains(@style,"float: right")][1])')
        stamp = re.search(r'(\d+)\s+(\w+)\s+(\d{4})', head)
        if not post.isdigit() or not stamp:
            raise ValueError(f'Unrecognized ZaBor post header in topic {topic}')
        day, month, year = stamp.groups()
        if not 2013 <= int(year) <= 2017:
            continue
        published = date(int(year), MONTHS.index(month.lower()) + 1, int(day)).isoformat()
        source = f'https://forum.zabor.zp.ua/viewtopic.php?p={post}#p{post}'
        for quote in body.xpath('.//*[contains(@class,"quote")]'):
            quote.drop_tree()
        caption = ''
        seen = set()
        for element in body.iter():
            if element.tag == 'strong':
                caption = element.text_content()
            src = element.get('src') if element.tag == 'img' else None
            if not src or src in seen:
                continue
            seen.add(src)
            if any(s in src.lower() for s in ('usagif.com', 'smilies', 'smiles', 'data:')):
                continue
            image = urljoin(FORUM, src)
            if urlsplit(image).scheme in ('http', 'https'):
                yield ('ZaBor', topic, title, source, image, published, 'posted',
                       '', '', caption if topic == '58529' else body.text_content())


def wiki(page, number, dates):
    def meta(name):
        return page.xpath('string(//meta[@property=$key]/@content)', key=name)

    lat, lon = meta('place:location:latitude'), meta('place:location:longitude')
    if not (lat and lon):
        return
    title = wiki_title(page)
    for link in page.xpath('//a[@data-uploaded and @href]'):
        image = link.get('href').replace('http:', 'https:')
        if urlsplit(image).scheme not in ('http', 'https'):
            continue
        stamp = dates.get(image)
        yield ('Wikimapia', number, title, WIKI + number + '/ru/', image,
               stamp or link.get('data-uploaded'), 'last-modified' if stamp else 'upload age',
               lat, lon, title)


def walk(page):
    title = page.xpath('string(//title)').strip()
    stamp = page.xpath('string(//meta[@property="article:published_time"]/@content)')[:10]
    for i, image in enumerate(page.xpath('//img')):
        src = image.get('src', '')
        if not src.startswith('https://img-fotki.yandex.ru/') or not image.xpath('ancestor::article'):
            continue
        caption = image.xpath('string(preceding::p[normalize-space(.)][1])')
        yield ('Vmylenko', str(i), title, WALK, src, stamp, 'published', '', '', caption)


def records(folder):
    dates = folder / 'dates.json'
    known = json.loads(dates.read_text()) if dates.exists() else {}
    for file in sorted((folder / 'raw').iterdir()):
        topic = re.fullmatch(r'httpsforumzaborzpuaviewtopicphpt(\d+)(?:start\d+)?', file.name)
        number = re.fullmatch(r'httpswikimapiaorg(\d+)ru', file.name)
        if not (topic or number or file.name == 'walk-2015.html'):
            continue
        page = html.fromstring(file.read_text())
        if topic:
            yield from forum(page, topic[1])
        elif number:
            yield from wiki(page, number[1], known)
        else:
            yield from walk(page)


def citation_key(host_path):
    # A card cited without a language suffix has the same numbered object.
    key = host_path.split('#')[0]
    return re.sub(r'^(wikimapia[.]org/[1-9][0-9]*)/(?:ru/)?$', r'\1/', key)


def image_key(host_path):
    # The card links to the preview even when a note cites the full photograph.
    return re.sub(r'^(photos\.wikimapia\.org/p/(?:\d{2}/){4}\d{2})_full\.jpg$', r'\1_big.jpg', host_path)


def annotate(folder):
    docs = {p.name: p.read_text() for p in sorted((ROOT / 'docs/places').glob('*.md'))}
    city = json.loads((ROOT / 'data/city.json').read_text())
    places = {p['id']: p['target'] for p in city['places']}

    @lru_cache(None)
    def footprints(x, z):
        # A marker inside a footprint suggests a candidate for inspection.
        # Keep all overlaps and never snap a park marker to the nearest house.
        ways = []
        for b in city['buildings']:
            p = b['p']
            inside = False
            for i, (u, v) in enumerate(p):
                a, c = p[i - 1]
                if (v > z) != (c > z) and x < u + (a - u) * (z - v) / (c - v):
                    inside = not inside
            if inside:
                ways.append(str(b['id']))
        return ' '.join(sorted(ways))

    # One citation can cover many attachments. Index links once per note.
    links = {}
    for name, markdown in docs.items():
        for host_path in re.findall(r'https?://([^\s)<>]+)', markdown):
            links.setdefault(citation_key(host_path), set()).add(name)
            links.setdefault(image_key(host_path.split('#')[0]), set()).add(name)

    for provider, ident, title, url, image, stamp, kind, lat, lon, text in records(folder):
        x = z = how = place = ways = ''
        if lat and lon:
            x, z = round((float(lon) - 35.11) * 74800, 2), round((47.85 - float(lat)) * 111180, 2)
            how = 'object'
            ways = footprints(x, z)
        if provider == 'Vmylenko':
            key = re.search(r'/0_([a-f0-9]+)_', image)
            if key and key[1] in LANDMARKS:
                place = LANDMARKS[key[1]]
                x, z = places[place]
                how = 'caption_target'
        elif provider == 'ZaBor' and ident in ('31768', '43994'):
            post = urlsplit(url).fragment.removeprefix('p')
            photo = urlsplit(image).path.rsplit('/', 1)[-1]
            place = POST_TARGETS.get((ident, post, photo), '')
            if place:
                x, z = places[place]
                how = 'caption_target'
        elif provider == 'ZaBor' and ident == '58529':
            candidates = {
                'city-hall': r'(?:возле|у|в|под) мэри',
                'station': r'вокзал.{0,6}запорожье-1',
                'circus': r'(?:возле|напротив) цирка',
                'bulvar': r'бул\. шевченко',
                'dovzhenko': r'(?:кинотеатром им\.|возле) довженко',
                'festival': r'(?:(?:на|по|возле) фестивальной|на фестивальную|праздничная фестивальная)',
                'rainbow': r'на .?радуге\b|каскад .?радуг',
                'damba': r'под дамбой между улицами пушкина и гагарина',
                'plane': r'памя(?:ть|тник) летчикам на бул',
                'april': r'на (?:ул\. )?12 апреля',
            }
            hits = [name for name, pattern in candidates.items() if re.search(pattern, text, re.I)]
            if len(hits) == 1:
                place = hits[0]
                x, z = places[place]
                how = 'heading_candidate'
        method = 'image'
        hits = sorted(links.get(image_key(image.split('://', 1)[1]), ()))
        # A single photo feed post covers unrelated subjects. Require a
        # matching image or local heading there, not a blanket post match.
        if not hits and provider != 'Vmylenko' and not (provider == 'ZaBor' and ident == '58529'):
            method = 'citation'
            key = citation_key(url.split('://', 1)[1])
            hits = sorted(links.get(key, ()))
        if not hits:
            method = 'keyword'
            hits = [name for name, pattern in KEYWORDS.items() if name in docs and re.search(pattern, text, re.I)]
            if not hits:
                note = local_note(provider, ident, text)
                if note in docs:
                    hits = [note]
        if not hits and provider == 'ZaBor' and ident in TOPIC_NOTES:
            method, hits = 'topic', [TOPIC_NOTES[ident]]
        yield (provider, ident, title, url, image, stamp, kind, lat, lon,
               method if hits else '', ' '.join(hits), x, z, how, place, ways,
               ' '.join(text.split()) if provider == 'ZaBor' and ident == '58529' else '')


def build(folder):
    records = sorted(set(annotate(folder)))
    if not records:
        raise ValueError('No photo references found. Check the raw/ directory.')
    for name, rows in [('matched.csv', records),
                       ('matched-2015-2016.csv', [r for r in records if r[5].startswith(('2015-', '2016-'))])]:
        with (folder / name).open('w', newline='', encoding='utf-8') as out:
            writer = csv.writer(out)
            writer.writerow(COLUMNS)
            for row in rows:
                # Guard spreadsheet formulas in third-party titles and upload ages.
                writer.writerow(["'" + v if isinstance(v, str) and v.lstrip().startswith(('=', '+', '-', '@'))
                                 else v for v in row])
        print(name, len(rows), 'unique URLs', len({r[4] for r in rows}))
        for k in (0, 6, 9, 13):
            print(COLUMNS[k], dict(Counter(r[k] or 'unmatched' for r in rows)))
        print('footprint candidates', sum(bool(r[COLUMNS.index('building_ways')]) for r in rows))
    summarize(folder, records)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=external)
    build(parser.parse_args().folder)
