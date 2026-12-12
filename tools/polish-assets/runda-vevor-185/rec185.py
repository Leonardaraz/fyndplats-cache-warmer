import json,re
kalla=json.load(open('recensioner-kalla.json'))
T={}
H1='handlar om köpet och inte om själva produkten'
T['8c9bb92c']={'oversatt':{
'gen-1a8nmww':'Jag var lite orolig när den kom eftersom kartongen var ganska liten och lätt. Men efter att jag tagit ut den ur vakuumförpackningen är den precis som jag väntade mig och mycket bekväm att sitta eller ligga på',
'gen-chpaw1':'Jag använde den i campingtältet för att sova bättre än på en luftmadrass och den är fenomenal',
'gen-161wddj':'Perfekt för vänner som kommer på besök och vill stanna över natten.'},
'dolj':{}}
T['8fd237d9']={'oversatt':{},'dolj':{}}
T['40799dc7']={'oversatt':{},'dolj':{}}
T['38513d46']={'oversatt':{
'gen-q4106e':'En fantastisk rumsavdelare av mycket bra kvalitet.'},
'dolj':{}}
T['eaa41b21']={'oversatt':{
'gen-1544c3d':'Stämmer med beställningen. Enda problemet var att jag glömde beställa krokarna samtidigt, och sedan gick det inte att få tag på dem separat. Mycket besvärligt.'},
'dolj':{'gen-5vxndm':H1}}
T['8a2b5c6a']={'oversatt':{},'dolj':{}}
json.dump(T,open('recensioner.json','w'),ensure_ascii=False,indent=1)
ai=re.compile(r'\b(sammantaget|sammanfattningsvis|helt och hållet|förhållandet mellan pris och kvalitet|kan varmt rekommenderas|ett riktigt blickfång)\b',re.I)
bad=re.compile('[–—"“”«»‹›…;]|\\.\\.\\.|\'')
for k,v in kalla.items():
    ab={r['id']:r for r in v['attBesluta']}
    ids=set(T[k]['oversatt'])|set(T[k]['dolj'])
    assert ids==set(ab),(k,ids^set(ab))
    for i,t in T[k]['oversatt'].items():
        o=ab[i]['text']; r=len(t)/len(o)
        flag=[]
        if not .4<=r<=2.5: flag.append('RATIO %.2f'%r)
        if bad.search(t): flag.append('TECKEN')
        if ai.search(t): flag.append('AI-FRAS')
        if o.rstrip()[-1].isalpha() and t[-1]=='.': flag.append('EJ PUNKT')
        if o.rstrip()[-1]=='.' and t[-1]!='.': flag.append('PUNKT?')
        if o.rstrip()[-1]=='!' and t[-1]!='!': flag.append('UTROP')
        print(k,i,'%.2f'%r,flag)
