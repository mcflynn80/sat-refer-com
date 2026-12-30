#!/usr/bin/env python3
"""Builds public/<slug>.html from src/articles/<slug>.html, plus sitemap.xml and the homepage article cards.
Header and footer are copied from public/index.html, so they are identical on every page.
Run: python3 tools/build.py   (then look at the pages, commit, push)"""
import re, json, html, pathlib
R=pathlib.Path(__file__).resolve().parent.parent; P=R/'public'
REF='https://starlink.com?referral=RC-586189-74623-26'; SITE='https://sat-refer.com'
home=(P/'index.html').read_text()
def grab(a,b): i=home.index(a); return home[i:home.index(b,i)+len(b)]
top=grab('<a class="skip"','</header>'); foot=grab('<footer>','</footer>')
icons=''.join(l+'\n' for l in home.splitlines() if re.match(r'<link rel="(icon|apple-touch-icon|preconnect|stylesheet)"',l))
ga=grab('<script async src="https://www.googletagmanager.com','</script>\n<script>'); ga=home[home.index(ga):home.index('</script>',home.index(ga)+len(ga))+9]
js=''.join(l+'\n' for l in home.splitlines() if l.startswith('<script src="/js/'))
CTA=f'''<section class="pull" aria-labelledby="pullh">
  <h2 id="pullh">Ordering Starlink? Use my link</h2>
  <p>I'm a Starlink customer on the Chesapeake Bay. Order through my link and Starlink pays each of us the same reward.</p>
  <a class="btn" href="{REF}" rel="sponsored" data-where="article">Open my referral link</a>
  <p class="fine">It won't show at checkout. It arrives as credit on a later bill. Finish your order in the same tab you open the link in.</p>
</section>'''
SRC='''<h2>Sources</h2>
<ul class="src">
  <li><a href="https://starlink.com/support/article/eee7e99e-a736-f16e-9506-c446dd70fb16" target="_blank" rel="noopener">Starlink help: Does Starlink have a Referral Program?</a></li>
  <li><a href="https://starlink.com/legal/documents/DOC-1882-84808-83?regionCode=US" target="_blank" rel="noopener">Starlink Referral Program Terms (US)</a></li>
  <li><a href="https://starlink.com/support/article/63280071-bee3-31b6-28ab-1588d7354bee" target="_blank" rel="noopener">Starlink help: how service credits are applied</a></li>
  <li><a href="https://starlink.com/support/article/dff12f66-96f6-d761-a94a-bbdcbc12caac" target="_blank" rel="noopener">Starlink help: how to see a promotion on your invoice</a></li>
</ul>'''
BILLING='''  <li><a href="https://starlink.com/support/article/d554aff7-db53-3bf0-0a15-cdfc8b9791db" target="_blank" rel="noopener">Starlink help: Billing - Credits</a></li>
</ul>'''  # added when an article's header has 'billing: yes'
def extra(m,src):  # optional header line 'sources: Title | url || Title | url' adds more source links
    if not m.get('sources'): return src
    li=''.join(f'  <li><a href="{u.strip()}" target="_blank" rel="noopener">{t.strip()}</a></li>\n' for t,u in (x.split(' | ') for x in m['sources'].split(' || ')))
    return src.replace('</ul>',li+'</ul>')
import datetime
def nice(d): x=datetime.date.fromisoformat(d); return f'{x:%B} {x.day}, {x.year}'
arts={}
for f in sorted((R/'src/articles').glob('*.html')):
    head,body=f.read_text().split('\n---\n',1)
    m=dict(l.split(': ',1) for l in head.strip().splitlines()); m['slug']=f.stem; m['body']=body; arts[f.stem]=m
e=html.escape
for m in arts.values():
    url=f"{SITE}/{m['slug']}"; body=m['body']
    fq=re.search(r'\[\[FAQ\]\]\n(.*?)\[\[/FAQ\]\]',body,re.S).group(1)
    qa=re.findall(r'^Q: (.+)\nA: (.+)$',fq,re.M); assert len(qa)==fq.count('Q: ')
    faq='<div class="faq">\n'+'\n'.join(f'  <details{" open" if i==0 else ""}><summary>{e(q,False)}</summary><p>{e(a,False)}</p></details>' for i,(q,a) in enumerate(qa))+'\n</div>'
    body=re.sub(r'\[\[FAQ\]\].*?\[\[/FAQ\]\]',lambda _:faq,body,flags=re.S).replace('[[CTA]]',CTA)
    rel=arts[m['related']]
    ld={"@context":"https://schema.org","@graph":[
      {"@type":"Article","@id":url+"#article","headline":m['h1'],"description":m['desc'],"url":url,"mainEntityOfPage":url,"image":SITE+"/img/og.jpg","datePublished":m['published'],"dateModified":m['modified'],"author":{"@id":SITE+"/#michael"},"publisher":{"@id":SITE+"/#michael"},"isPartOf":{"@id":SITE+"/#site"}},
      {"@type":"Person","@id":SITE+"/#michael","name":"Michael Flynn","url":SITE+"/","description":"Starlink Residential customer on the Chesapeake Bay in Maryland."},
      {"@type":"WebSite","@id":SITE+"/#site","url":SITE+"/","name":"sat-refer.com"},
      {"@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"Home","item":SITE+"/"},{"@type":"ListItem","position":2,"name":m['h1'],"item":url}]},
      {"@type":"FAQPage","mainEntity":[{"@type":"Question","name":q,"acceptedAnswer":{"@type":"Answer","text":a}} for q,a in qa]}]}
    page=f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(m['title'])}</title>
<meta name="description" content="{e(m['desc'])}">
<link rel="canonical" href="{url}">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<meta name="author" content="Michael Flynn">
<meta name="theme-color" content="#07090B">
<meta property="og:type" content="article">
<meta property="og:site_name" content="sat-refer.com">
<meta property="og:title" content="{e(m['h1'])}">
<meta property="og:description" content="{e(m['desc'])}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/img/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
{icons}{ga}
<script type="application/ld+json">
{json.dumps(ld,indent=1,ensure_ascii=False)}
</script>
</head>
<body>
{top}

<main id="main">
<article class="post">
<div class="wrap"><div class="col">
<nav class="crumb" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/#articles">Articles</a></nav>
<h1>{e(m['h1'],False)}</h1>
<p class="by">By Michael Flynn, a Starlink customer. Checked against Starlink's own pages on <time datetime="{m['modified']}">{nice(m['modified'])}</time>.</p>
{body.strip()}

{extra(m,SRC.replace('</ul>',BILLING) if m.get('billing') else SRC)}

<div class="more"><span class="by">Read next</span><br><a href="/{rel['slug']}">{e(rel['h1'],False)}</a></div>
</div></div>
</article>
</main>

{foot}

{js}</body>
</html>
'''
    (P/f"{m['slug']}.html").write_text(page)
order=sorted(arts.values(),key=lambda m:(m['published'],m['slug']),reverse=True)
cards='\n'.join(f'      <li><span class="when live">{nice(m["published"])}</span><h3><a href="/{m["slug"]}">{e(m["h1"],False)}</a></h3><p>{e(m["short"],False)}</p></li>' for m in order)
home=re.sub(r'(<!-- articles:start -->\n).*?(      <!-- articles:end -->)',lambda x:x.group(1)+cards+'\n'+x.group(2),home,flags=re.S)
(P/'index.html').write_text(home)
hm=re.search(r'"dateModified": "([\d-]+)"',home).group(1)
sm='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+f'  <url><loc>{SITE}/</loc><lastmod>{hm}</lastmod></url>\n'+''.join(f'  <url><loc>{SITE}/{m["slug"]}</loc><lastmod>{m["modified"]}</lastmod></url>\n' for m in order)+'</urlset>\n'
(P/'sitemap.xml').write_text(sm)
print('built',list(arts))
