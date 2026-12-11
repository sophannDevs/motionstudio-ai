# Structural checker for the .dc.html artboards. Run: python tools/verify/check.py (from the package root or anywhere).
import os as _os; _os.chdir(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)),'..','..','prototype','project'))
import re,os,glob,json,sys
files=sorted(glob.glob('*.dc.html'))
canvas=json.load(open('canvas.json',encoding='utf-8'))
print('boards in canvas not on disk:',[b for b in canvas['boards'] if not os.path.exists(b)])
print('files not in canvas:',[f for f in files if f not in canvas['boards']])
for f in files:
    s=open(f,encoding='utf-8').read()
    probs=[]
    if '<script src="./support.js"></script>' not in s: probs.append('support.js missing')
    for h in set(re.findall(r'href="([A-Za-z]+\.dc\.html)"',s)):
        if not os.path.exists(h): probs.append('bad link '+h)
    for h in set(re.findall(r"href:'([A-Za-z]+\.dc\.html)'",s))|set(re.findall(r"'([A-Z][A-Za-z]+\.dc\.html)'",s)):
        if not os.path.exists(h): probs.append('bad js link '+h)
    m=re.search(r'<x-dc>(.*)</x-dc>',s,re.S); tpl=m.group(1) if m else ''
    # sc inside svg/select/table
    for tag in ['svg','select','table','tbody','thead','tr']:
        for blk in re.findall(r'<%s\b[^>]*>(.*?)</%s>'%(tag,tag),tpl,re.S):
            if '<sc-' in blk: probs.append('sc-* inside <%s>'%tag)
    for t in ['sc-for','sc-if']:
        o=len(re.findall('<%s\\b'%t,tpl)); c=len(re.findall('</%s>'%t,tpl))
        if o!=c: probs.append('%s open %d close %d'%(t,o,c))
    for t in ['div','span','button','section','label','a','aside','nav','main','header','article','p','ul','li','pre','h1','h2','h3','b']:
        o=len(re.findall(r'<%s[\s>]'%t,tpl)); c=len(re.findall('</%s>'%t,tpl))
        if o!=c: probs.append('<%s> open %d close %d'%(t,o,c))
    holes=re.findall(r'\{\{([^}]*)\}\}',tpl)
    bad=[h for h in holes if not re.fullmatch(r'\s*[A-Za-z_$][\w$]*(\.[\w$]+)*\s*',h) and h.strip()!='true']
    if bad: probs.append('expr holes: '+str(set(bad)))
    # top-level names vs script
    aliases=set(re.findall(r'<sc-for[^>]*\bas="(\w+)"',tpl))
    script=s[s.find('data-dc-script'):]
    tops=set(h.strip().split('.')[0] for h in holes if h.strip()!='true')-aliases
    missing=[n for n in tops if not re.search(r'[\{,\s]%s\s*[:,}]'%re.escape(n),script)]
    if missing: probs.append('names maybe not returned: '+str(sorted(missing)))
    print(f, len(s), 'OK' if not probs else probs)
