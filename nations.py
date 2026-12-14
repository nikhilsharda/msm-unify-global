"""Builds nations/<slug>.html from the home page header and footer. Run after editing index.html.
Impact figures are left as "Being confirmed" until each nation's verified numbers are supplied."""
import re, os
here = os.path.dirname(os.path.abspath(__file__))
home = open(os.path.join(here, 'index.html')).read()
V = re.search(r'styles\.css\?v=(\d+)', home).group(1)

def rooted(chunk):
    chunk = chunk.replace('href="#top"', 'href="/"')
    chunk = chunk.replace('href="#', 'href="/#')
    return re.sub(r'src="(?!https?:|/)', 'src="/', chunk)

head_links = ''.join(re.findall(r'<link [^>]+>\n?', home)).replace('href="styles.css', 'href="/styles.css')
header = rooted(re.search(r'<header class="nav">.*?</header>', home, re.S).group(0))
header = re.sub(r'\s*<div class="progress".*?</div>', '', header, flags=re.S)
footer = rooted(re.search(r'<footer class="ft">.*?</footer>', home, re.S).group(0))

M = 'https://www.msmunify.com'
CONTACT = M + '/contact-us/'
# Countries and partner institutions as listed on msmunify.com (Countries and Universities menus, Dec 2026).
# Six country sites do not list institutions on the page, so those show the study link only.
# Fields: slug, name, name in a sentence, region, study site, institutions heading, institutions
NATIONS = [
    ('india', 'India', 'India', 'Asia Pacific', M + '/in', 'Institutions in India',
     ["Masters' Union", 'Taxila Business School', 'JEC Kukas', 'RIIM Pune', 'GD Goenka University']),
    ('australia', 'Australia', 'Australia', 'Asia Pacific', 'https://australia.msmunify.com/', 'Universities in Australia',
     ['Deakin University', 'Flinders University', 'Macquarie University', 'Swinburne University of Technology', 'Victoria University Sydney',
      'Australian Catholic University', 'James Cook University Brisbane', 'The University of Adelaide', 'Swinburne University Sydney']),
    ('new-zealand', 'New Zealand', 'New Zealand', 'Asia Pacific', 'https://new-zealand.msmunify.com/', 'Institutions in New Zealand',
     ['Lincoln University', 'Ara Institute of Canterbury', 'Cut Above Academy', 'University of Canterbury', 'Auckland Institute of Studies',
      'Future Skills Academy Limited', 'Crimson Global Academy', 'Elite School of Beauty and Spa', 'Le Cordon Bleu New Zealand', 'Victoria University of Wellington']),
    ('malaysia', 'Malaysia', 'Malaysia', 'Asia Pacific', 'https://malaysia.msmunify.com/', '', []),
    ('canada', 'Canada', 'Canada', 'The Americas', 'https://canada.msmunify.com/', 'Universities in Canada',
     ['Georgian College', 'Canadian College', 'Cape Breton University', 'Capilano University', 'Brock University',
      'Trinity Western University', 'Fairleigh Dickinson University', 'Acadia University', 'Alexander College', 'Eton College']),
    ('united-states', 'United States', 'the United States', 'The Americas', 'https://usa.msmunify.com/', 'Universities in the United States',
     ['Cleveland State University', 'Auburn University', 'Anderson University', 'Central Michigan University', 'Adelphi University',
      'Florida International University', 'American University', 'Bay Atlantic University', 'California Lutheran University', 'Concordia University Chicago']),
    ('united-kingdom', 'United Kingdom', 'the United Kingdom', 'Europe', 'https://uk.msmunify.com/', 'Universities in the United Kingdom',
     ['Coventry University', 'Swansea University', 'London Metropolitan University', 'Solent University', 'Abertay University',
      'University of the West of England', 'Kingston University', 'Birmingham City University', 'Leeds Beckett University']),
    ('ireland', 'Ireland', 'Ireland', 'Europe', 'https://ireland.msmunify.com/', 'Universities in Ireland',
     ['University of Limerick', 'CCT College Dublin', 'Holmes Institute Dublin', 'NCG Holding Ltd Dublin', 'Maynooth University',
      'TU Dublin, Aungier Street Campus', 'TU Dublin, Blanchardstown Campus', 'TU Dublin, Bolton Street Campus', 'TU Dublin, Grangegorman Campus', 'TU Dublin, Tallaght Campus']),
    ('germany', 'Germany', 'Germany', 'Europe', 'https://germany.msmunify.com/', 'Universities in Germany',
     ['EBS University', 'Berlin School of Business and Innovation', 'University of Europe for Applied Sciences', 'Munich Business School', 'GISMA Business School Berlin',
      'EU Business School Munich', 'New European College', 'FOM University', 'Lancaster University Leipzig', 'XU Exponential University']),
    ('france', 'France', 'France', 'Europe', 'https://france.msmunify.com/', 'Institutions in France',
     ['Cours Florent (GGEF)', 'LISAA School of Art & Design (GGEF)', 'IESA Arts & Culture (GGEF)', 'MBA ESG France (GGEF)', 'Paris School of Business (GGEF)',
      'Paris School of Technology & Business (GGEF)', 'Rennes School of Business', 'SKEMA Business School', 'EM Normandie', 'ICN Business School',
      'Audencia Business School', 'Inlingua La Rochelle']),
    ('italy', 'Italy', 'Italy', 'Europe', 'https://italy.msmunify.com/', '', []),
    ('spain', 'Spain', 'Spain', 'Europe', 'https://spain.msmunify.com/', '', []),
    ('switzerland', 'Switzerland', 'Switzerland', 'Europe', 'https://switzerland.msmunify.com/', '', []),
    ('malta', 'Malta', 'Malta', 'Europe', 'https://malta.msmunify.com/', '', []),
    ('uae', 'UAE', 'the UAE', 'Middle East and Africa', 'https://uae.msmunify.com/', '', []),
    ('africa', 'Africa', 'Africa', 'Middle East and Africa', None, '', []),
]
REGIONS = ['Asia Pacific', 'The Americas', 'Europe', 'Middle East and Africa']
ESC = lambda x: x.replace('&', '&amp;')
EXT = 'target="_blank" rel="noopener"'

FLAG = {'india': 'in', 'australia': 'au', 'new-zealand': 'nz', 'malaysia': 'my', 'canada': 'ca', 'united-states': 'us',
        'united-kingdom': 'gb', 'ireland': 'ie', 'germany': 'de', 'france': 'fr', 'italy': 'it', 'spain': 'es',
        'switzerland': 'ch', 'malta': 'mt', 'uae': 'ae'}

def flag(slug):
    """A flag for each country; Africa is a continent, so it gets a globe."""
    if slug in FLAG:
        return f'<span class="flag fi fi-{FLAG[slug]}" aria-hidden="true"></span>'
    return '<span class="flag globe" aria-hidden="true"><i class="ph-duotone ph-globe-hemisphere-east"></i></span>'

def menu():
    """The Nations mega menu: countries by region, and a panel of partner institutions for the one in focus."""
    cols = ''.join('<div><h3>%s</h3><ul>%s</ul></div>' % (r, ''.join(
        f'<li><a href="/nations/{n[0]}.html" data-nat="{n[0]}">{flag(n[0])}<span>{n[1]}</span></a></li>' for n in NATIONS if n[3] == r)) for r in REGIONS)
    panels = []
    for i, (slug, name, inline, region, study, head, unis) in enumerate(NATIONS):
        body = (f'<h4>{head}</h4><ul class="nat-unis">' + ''.join(f'<li>{ESC(u)}</li>' for u in unis) + '</ul>') if unis else \
               (f'<p class="nat-none">Explore programs and institutions in {inline} on our study site.</p>' if study else
                f'<p class="nat-none">What we are building in {inline} with students, channel partners, governments and institutions.</p>')
        links = f'<a class="nat-go" href="/nations/{slug}.html">Our work in {inline}</a>' + \
                (f'<a class="nat-ext" href="{study}" {EXT}>Study in {name}</a>' if study else '')
        panels.append(f'<div class="nat-panel" data-nat="{slug}"{"" if i == 0 else " hidden"}><b>{flag(slug)}{name}</b>{body}<div class="nat-links">{links}</div></div>')
    return ('<!--nations--><div class="mega-grid nat"><div class="mega-cols">' + cols + '</div><div class="nat-panels">'
            + ''.join(panels) + '</div></div><!--/nations-->')

def cohorts(name, study):
    return [
        ('students', 'Students', f'Students in {name}', 'A clear route from first question to enrollment, and on to work.',
         ['Find programs that fit goals and budget', 'Guidance from a person at each step', 'Skills that connect to jobs'],
         ('Explore study options', study or CONTACT), ['Students guided', 'Programs available', 'Students enrolled']),
        ('agents', 'Channel Partners', f'Channel Partners (Agents) in {name}', 'Local knowledge connected to global pathways, with clear standards.',
         ['Access to institutions and programs', 'Shared tools for applications and tracking', 'Training and governance standards'],
         ('See agent benefits', M + '/agent-benefits/'), ['Active channel partners', 'Counselors trained', 'Applications supported']),
        ('governments', 'Governments', f'Governments in {name}', 'Workforce programs designed around national priorities.',
         ['Skilling, upskilling and reskilling at scale', 'Stronger public institutions and training systems', 'Measurement of what changes for people'],
         ('Start a conversation', CONTACT), ['Programs under way', 'People reached', 'Public partners']),
        ('institutions', 'Institutions', f'Institutions in {name}', 'A delivery partner for reaching learners and running programs well.',
         ['Reach learners across borders, responsibly', 'Build and run programs together', 'AI-powered tools with your people in charge'],
         ('Become a partner', M + '/become-a-partner/'), ['Partner institutions', 'Joint programs', 'Learners recruited']),
    ]

def page(slug, name, inline, region, study, head, unis):
    secs, jumps = [], []
    for key, label, title, lead, points, (cta, url), metrics in cohorts(inline, study):
        jumps.append(f'<a href="#{key}">{label}</a>')
        rows = ''.join(f'<div><dt>{m}</dt><dd>Being confirmed</dd></div>' for m in metrics)
        secs.append(f'''<section class="n-sec" id="{key}">
  <div class="wrap n-grid">
    <div><h2>{title}</h2><p>{lead}</p><ul>{"".join(f"<li>{x}</li>" for x in points)}</ul><a class="btn" href="{url}" target="_blank" rel="noopener">{cta}</a></div>
    <div class="n-impact"><h3>Impact we are building</h3><dl>{rows}</dl></div>
  </div>
</section>''')
    others = ''.join(f'<a href="/nations/{n[0]}.html">{flag(n[0])}{n[1]}</a>' for n in NATIONS if n[0] != slug)
    if unis:
        jumps.append('<a href="#partners">Partner institutions</a>')
        lis = ''.join(f'<li>{ESC(u)}</li>' for u in unis)
        study_btn = f'<a class="btn ghost" href="{study}" {EXT}>Study in {name}</a>' if study else ''
        secs.append(f'''<section class="n-sec n-unis" id="partners">
  <div class="wrap">
    <h2>{head}</h2>
    <p>Some of the institutions students reach through MSM Unify in {inline}.</p>
    <ul class="n-uni-list">{lis}</ul>
    {study_btn}
  </div>
</section>''')
    elif study:
        jumps.append(f'<a href="{study}" {EXT}>Study in {name}</a>')
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>MSM Unify {name} | People progress. Nations prosper.</title>
<meta name="description" content="What MSM Unify is building in {inline} with students, channel partners, governments and institutions.">
<meta name="robots" content="noindex">
{head_links}</head>
<body>
<a class="skip" href="#main">Skip to content</a>
{header}
<main id="main">
<section class="n-hero">
  <div class="wrap">
    <h1>Building {inline} with education and workforce development.</h1>
    <p>What we are working to build in {inline}, with students, channel partners, governments and institutions.</p>
    <nav class="n-jump" aria-label="On this page">{"".join(jumps)}</nav>
  </div>
</section>
{"".join(secs)}
<div class="n-more"><div class="wrap"><h2>Other nations</h2><div class="n-jump">{others}</div></div></div>
</main>
{footer}
<script src="/nav.js?v={V}"></script>
</body>
</html>
'''

os.makedirs(os.path.join(here, 'nations'), exist_ok=True)
idx = os.path.join(here, 'index.html')
home = re.sub(r'<!--nations-->.*?<!--/nations-->', lambda m: menu(), open(idx).read(), flags=re.S)
open(idx, 'w').write(home)
header = re.sub(r'\s*<div class="progress".*?</div>', '', rooted(re.search(r'<header class="nav">.*?</header>', home, re.S).group(0)), flags=re.S)
for n in NATIONS:
    open(os.path.join(here, 'nations', n[0] + '.html'), 'w').write(page(*n))
print('built', len(NATIONS), 'nation pages')
