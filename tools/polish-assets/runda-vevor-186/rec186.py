import json,re
kalla=json.load(open('recensioner-kalla.json'))
T={}
H1='handlar om köpet och inte om själva produkten'
T['3cfa9366']={'oversatt':{},'dolj':{}}
T['50dd9d95']={'oversatt':{},'dolj':{}}
T['eb7ff3e7']={'oversatt':{
'gen-1ss1ceh':'Fungerar bra. Håller fyra gånger fyra. Se till att de är i våg när de slås ner eftersom de går ganska djupt och inte är lätta att flytta efteråt',
'gen-1043p2r':'De fungerar riktigt bra. Stålet har gjorts tunnare och de är inte lika kraftiga som de gamla, men de fungerar fortfarande'},
'dolj':{}}
T['9d68faff']={'oversatt':{
'gen-6coc29':'Köpte dem för att hantera köer vid en utomhusattraktion som hålls varje vecka. Fungerar perfekt. De tål väder och vind så de kan lämnas på plats.',
'gen-f74gyt':'Perfekt för våra ändamål! Avspärrning av gångbanan vid lastning av fordonet.',
'gen-ujoen7':'Använde dem på parkeringen utanför min butik. De gula och svarta färgerna syns tydligt. De håller folk borta från avspärrade områden.',
'gen-whtdq9':'Jag älskar att jag kan ändra höjden genom att lägga till eller ta bort segmenten. Plasten känns tålig och bleknar inte i solen.',
'gen-14sharq':'Inga verktyg behövdes. Stolparna klickar bara fast i basen. Kedjan är tillräckligt lång för att täcka ett bra avstånd.',
'gen-e06miq':'Fyllde baserna med sand och de rör sig inte ur fläcken. Utmärkt för att spärra av min uppfart under fester.',
'gen-1cibxva':'Jag använde delarna från de sex för att göra fyra högre stolpar. Perfekt för att öva parallellparkering.',
'gen-8tq3w4':'Lätta när de är tomma, så de är enkla att slänga in i lastbilen. När de är fyllda med vatten står de stadigt även i en lätt bris.'},
'dolj':{'gen-9e78tr':H1,'gen-56zlix':H1}}
T['3ec0bd79']={'oversatt':{
'gen-130am3d':'Perfekt. Stabila. Prydligt förpackade',
'gen-1o7qpt2':'Konsolerna är mycket stabila, jag rekommenderar dem.',
'gen-1dzy9zp':'Den verkliga överraskningen fanns i lådan: förutom konsolerna medföljde skruvar, pluggar och ett praktiskt litet vattenpass. Allt var komplett, så jag kunde sätta igång direkt. Det gör mig riktigt glad.',
'gen-1yxs8m9':'Stabila och välfinishade konsoler, men de medföljande pluggarna passar inte till de medföljande skruvarna. Jag borrade efter pluggarnas diameter men skruvarna fastnade inte tillräckligt hårt. Jag fick sätta in mindre pluggar i de medföljande för att skruvarna skulle sitta fast ordentligt i konsolerna'},
'dolj':{}}
T['7f559e54']={'oversatt':{
'gen-vvgspb':'Storleken är perfekt, de är tillräckligt tjocka för att tåla mycket slitage',
'gen-1riwodn':'Utmärkt kvalitet'},
'dolj':{}}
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
