#!/usr/bin/env python3
"""Delad ordlista och hjälpare för poleringens filgrindar.

☠️ VARFÖR DEN FINNS. Grindarna kopierades in i varje rundas katalog, och
kopiorna drev isär. Uppmätt 2026-09-06: **19 kopior av fyra grindar i tre
olika versioner**, och det som skilde var inte strukturen utan ORDLISTAN:

    runda A/F1   …|Kinder|Sofa|Jahre|Maße|robust|niedlich|gemütlich|…
    runda F2     …|Kratzbaum|Katzen|Plüsch|…
    runda G1/G2  …|Stuhl|Bezug|Kufen|Polsterung|Schaukel|kuschelig|flauschig|…

Varje runda ersatte föregående rundas tyska ord med sina egna. UNIONEN har
alltså aldrig körts. Runda H1 (kattlådor) gatades med gungstolarnas vokabulär
— `Katzen`, `Deckel`, `Schaufel` och `Edelstahl` kontrollerades aldrig.

Samma klass som SHIP_AXIS_RE och EU_TULL_CODES: en tvilling glider isär, och
den som glider tystast är den som ser ut att fungera. Grindarna bor därför
HÄR, en gång, och rundorna anropar dem — precis som livegrind.py redan gör.

☠️ ORDEN FÅR BARA LÄGGAS TILL, ALDRIG BYTAS UT. Att ta bort ett ord för att
"det gäller inte den här rundan" är exakt hur listorna drev isär.
"""
import os, re

MARKEN = r"HOMCOM|Outsunny|PawHut|Aiyaplay|Aosom|SportNow|Vinsetto|Kleankin|Zonekiz|Durhand"
# ☠️ ARTIKELNUMRETS FORM ÄR MÄTT, INTE GISSAD (2026-09-13). Ett svep över
# julgransfamiljens 25 utkast räknade FORMEN på varje bindestreckad kod —
# tecken för tecken mappade till D/L, så inget värde passerade chatten:
#
#     DDL-DDDLDDLL   7 st   artikelnummer
#     DDD-DDDLDDLL   1 st   artikelnummer
#     DDD-DDDL       6 st   ☠️ `220-240V` — SPÄNNINGSINTERVALL, inte artikelnummer
#
# Den gamla raden `\b\d{3}-\d{3}[A-Z0-9]*\b` fällde alla sex spänningarna.
# Det hade inte bitit ännu, och bara av ren typografisk tur: rundorna råkar
# skriva "220–240 V" med TANKSTRECK. Första texten med vanligt bindestreck
# hade gett ett falsklarm som ser ut som en läcka av leverantörens
# artikelnummer — den dyraste sortens falsklarm, för den lär mottagaren att
# ignorera just den grinden. Samma argument som #250.
#
# Skillnaden är mätbar och entydig: ett äkta artikelnummer bär MINST TVÅ
# alfanumeriska tecken efter den andra siffergruppen (`V00BG`, `CG`, `LG`),
# spänningen bär exakt ETT (`V`). Kravet gäller BARA den helt numeriska
# formen — två äkta artikelnummer i formen `DDL-DDD` saknar svans, och
# formen DDL-DDD har ingen legitim annan betydelse.
#
# ⚠️ OCH DEN GAMLA RADEN MISSADE EN HEL FORM: `LDD-DDDLDDLL` (#230) börjar
# med en BOKSTAV och matchade varken alternativ. Den har ett eget uttryck nu.
#
# ☠️ OCH ETT FALSKLARM TILL, uppmätt 2026-09-16 på runda N6:s köksset: en
# EFFEKTANGIVELSE med fyrsiffrigt slut, `850-1000W`. Kravet på två
# alfanumeriska tecken efter andra gruppen räddar inte där — `\d{3}-\d{3}`
# matchar mitt inne i det fyrsiffriga talet (`850-100`) och svansen blir
# `0W`. Spärren är `(?!\d)`: ett äkta artikelnummer har EXAKT tre siffror i
# andra gruppen, en effekt- eller spänningsangivelse kan ha fler.
#
# Det är samma klass som spänningsfallet ovan och lika dyr: ett falsklarm som
# ser ut som en läcka av leverantörens artikelnummer lär mottagaren att sluta
# läsa just den grinden. Mätt åt båda hållen — sex kända artikelnummer fångas
# fortfarande, sju icke-nummer avvisas.
#
# ☠️ VEVOR:S ARTIKELNUMMER (2026-10-30). Poleringen av VEVOR-utkast börjar,
# och deras nummer har en annan form: 19 eller 22 tecken, versaler och siffror
# i ett (CLAUDE.md, VEVOR steg 2; samma form som loggspärren i workflowerna).
# Bara de två längderna och bara versaler och siffror: mätt över alla filer i
# tools/polish-assets gav 17–24 tecken sex träffar (längd 17 och 20, i kortens
# HTML), 19 och 22 gav noll. Numren med bindestreck eller punkt (2,1 %)
# fångas inte här.
ARTNR = (r"\b\d{2}[A-Z]-\d{3}(?!\d)[A-Z0-9]*\b"      # DDL-DDDLDDLL, DDL-DDD
         r"|\b[A-Z]\d{2}-\d{3}(?!\d)[A-Z0-9]*\b"     # LDD-DDDLDDLL
         r"|\b\d{3}-\d{3}(?!\d)[A-Z0-9]{2,}\b"       # DDD-DDDLDDLL, INTE 220-240V eller 850-1000W
         r"|\b(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])(?:[A-Z0-9]{22}|[A-Z0-9]{19})\b")  # VEVOR
LAND = (r"\b(Tyskland|Deutschland|tysk[at]?|Spanien|spansk|Polen|polsk|Kina|kines"
        r"|EU-lager|skickas fr[åa]n|lagerland)\b")
# ☠️ AKTÖRS- OCH GARDERINGSORDEN ÄR FLER ÄN "LEVERANTÖREN" (2026-09-27).
# Leonards regel är att VI är leverantören mot kunden. Mönstret fångade bara
# `leverantör*` och två fraser, och tre publicerade texter gick förbi det:
# "Tillverkaren rekommenderar 12–36 månader" (två leksaker) och "ungefär 60
# minuter enligt tillverkaren". Tillägget är mätt över rundornas 1 352
# kundfiler: tre träffar, alla tre äkta, noll falsklarm.
#
# ⚠️ Ordet "tillverkaren" ENSAMT är inte med, med flit: fyra kontorsstolar
# säger "ett fast nackstöd sitter där tillverkaren gissat" om fasta stöd i
# allmänhet, vilket inte lägger vårt påstående på någon annan. Verbet är det
# som gör en uppgift till någon annans.
# ☠️ OCH GARDERINGEN HAR FLER FORMER ÄN "anges inte" (städrundan 2026-09-27).
# Äldre publicerade sidor skriver "anges ingen maxvikt", "vi gissar inte fram
# en", "vi skriver hellre inget mått än ett vi inte kan stå för" och
# "underlaget för just den här kulören anger två olika höjdspann" — samma sak
# som runbooken förbjuder, alltså att visa kunden att vi inte vet. Mätt över
# rundornas 1 021 kundfiler utanför städrundan: noll träffar, alltså inget
# falsklarm. "med flit" står INTE här: tolv legitima träffar ("kort med flit").
# ⚠️ "underlaget" bara i källbetydelsen ("i underlaget för den här modellen",
# "Underlaget för just den här kulören"). Ensamt "i underlaget" gav falsklarm
# i städrundans våg 2: "ojämnheter i underlaget", "förankra i underlaget" —
# marken, inte källan.
LEV = (r"\b([Ll]everant[öo]r\w*|[Tt]illverkaren anger|vi vet inte|enligt uppgift"
       r"|[Tt]illverkaren (?:uppger|rekommenderar|skriver|lovar|garanterar|påstår|säger)"
       r"|[Ee]nligt (?:uppgift|tillverkaren|fabrikanten)"
       r"|framgår inte|anges inte|uppges inte|specificeras inte|kan inte garantera|[Mm]ät själv"
       r"|gissa[rs]? (?:inte )?fram|[Vv]i gissar|an(?:ges|ger) ingen|[Ii]ngen angiven|[Ii]nga angivna"
       r"|[Vv]i skriver (?:hellre|inget)|så vi skriver|inte kan stå för"
       r"|i underlaget för|[Uu]nderlaget för (?:just )?(?:den|det) här"
       r"|[Mm]askinsatt\w*)\b")
HOMO = r"[Ѐ-ӿͰ-Ͽ]"
# ☠️ INGA NEGATIVA MENINGAR OM VAD SIDAN SAKNAR (Leonard 2026-12-13: "du skriver inte det
# finns ingen uppgift om", "vi skriver inte negativa saker"). Serveringsbrickans flik
# Produktsäkerhet sa att källan saknade intyg och att sidan inte bekräftade något, och
# samma slags meningar låg på drygt 1 300 sidor (VEVOR-rundorna 199 och framåt och de
# äldre Aosom-sidorna). De städades 2026-12-13 (tools/seo-negativt/negativt.js).
# LEV ovan tog "framgår inte", "anges inte" och "kan inte garantera", men inte
# "Det finns ingen uppgift om", "Källan innehåller ingen" eller "Sidan lovar ingen".
#
# ⚠️ MÖNSTRET ÄR MEDVETET SNÄVT. Det fäller bara meningar om LUCKOR I UPPGIFTERNA. En
# egenskap hos varan är ingen lucka och får stå: "Det finns ingen motor att ladda",
# "Materialet innehåller inga ftalater", "Paketet innehåller inte batterier", "Stolen
# saknar armstöd", "Ingen montering krävs", "högra sidan har inga hyllplan". Den första
# versionen av rensaren (inte grinden) tog just de meningarna bort på ca hundra sidor
# innan det upptäcktes. Testet i lib/polish/gatelib.test.ts kräver båda hållen.
# "Uppgifterna skiljer sig åt" är en annan fråga (motstridiga källor) och står INTE här.
_NEG = r"(?:inte|ingen|inget|inga|ej)"
_SUBJ = (r"(?:källan|specifikationen|beskrivningen|beskrivningarna|punkterna|punktlistan|namnet|titeln"
         r"|säljbilden|säljbilderna|måttbilden|produktdata|produktdatan|bilderna|bilden|fotona|fotot|underlaget)")
_VERB = (r"(?:innehåller|anger|nämner|saknar|har|säger|listar|skriver|lovar|bekräftar|återger|garanterar"
         r"|ger|visar|specificerar|beskriver|redovisar|förklarar)")
NEGATIV = (r"(?i)(?<!\w)(?:"
           r"det (?:finns|fanns) (?:ingen|inga|inget) (?:\w+ )?(?:uppgift\w*|information\w*|angiv\w+|intyg\w*"
           r"|dokumentation\w*|belägg|provning\w*|källa|källor|data)"
           r"|" + _SUBJ + r" " + _VERB + r" (?:därför |dessutom |heller )?" + _NEG +
           r"|" + _SUBJ + r" " + _NEG + r" " + _VERB +
           r"|sidan (?:lovar|bekräftar|återger|anger|nämner|garanterar|specificerar|redovisar|förklarar)"
           r" (?:därför |dessutom |heller )?" + _NEG +
           r"|sidan " + _NEG + r" (?:lovar|bekräftar|återger|anger|nämner|garanterar|specificerar|redovisar|förklarar)"
           r"|vi (?:anger|skriver|nämner|lovar|bekräftar) (?:därför |dessutom |heller )?(?:inte|ingen|inget|inga)"
           r"|(?:nämner|redovisar|specificerar|förklarar|listar) (?:ingen|inga|inget|inte)"
           r"|(?:bekräftar|lovar|garanterar) (?:därför |dessutom )?(?:inte|ingen|inget|inga|varken)"
           r"|kan inte garanteras|garanteras inte|anges (?:inte|ingen|inga|inget)"
           r"|(?:ingen|inga) (?:uppgift|uppgifter|information) (?:om|finns|är|på)"
           r"|uppgift(?:en|er|erna)? (?:om [^.]{0,60} )?saknas|informationen saknas"
           r"|saknas (?:uppgift|uppgifter|information)"
           r"|(?:är|var) (?:inte|ej) (?:angiv\w+|specificerad\w*|uppgiv\w+)"
           r"|återges inte|återger inte)(?!\w)")

# ☠️ INGET KÄLLPRAT (Leonard 2026-12-23: "Fixa alla dom där texterna som inte var bra").
# 1 760 publicerade sidor jämförde våra underlag med varandra i stället för att berätta om
# varan: "Specifikationen anger 88 cm, medan en punkt säger 90", "Bilderna visar …", "Hjulen
# anges vara tysta". De skrevs om för hand. Regeln hade stått i runbooken sedan 2026-12-13 men
# ingen grind fällde formerna, så varje ny runda kunde göra om felet.
#
# Säger underlagen olika väljs talet som skyddar kunden (det större för yttermått, det mindre för
# innermått och last), och valet nämns inte. Se docs/polish/runbook/05-skriv-texten.md.
#
# ⚠️ Mätt mot sidorna själva 2026-12-24: minst 99 av 100 gamla texter fälls och ingen av de nya
# (kallprat-grind.test.ts bygger om dem och räknar). Orden med två betydelser fälls bara som
# avsändare: "Specifikationen anger" men inte "Tekniska specifikationer", "sidan anger" men inte
# "på sidan av" eller "märkningen på sidan anger", "punkterna säger" men inte "smörj punkterna". "Källan" och "måttbilden" står
# inte ensamma i mönstret: avfallskärlen sorterar "direkt vid källan", och en paviljong får
# hänvisa till måttbilden i galleriet.
# livegrind.py kör den inte på hela sidan: kundernas recensioner säger "precis som beskrivningen".
_AVS = (r"(?:källan|källorna|specifikation(?:en|stabellen)|produktspecifikationen|(?:produkt)?beskrivning(?:en|arna)"
        r"|punkterna|(?:en|ena|andra|första|sista) punkt(?:en)?|punkten|rubriken|(?:produkt)?namnet|titeln"
        r"|(?:produkt)?texten|texterna|tabellen|måttraden|faktarutan|databladet"
        r"|(?:tillbehörs|innehålls|pack|leverans)listan|utkastet|(?<!på )sidan"
        r"|(?:mått|produkt|pack|innehålls|tillbehörs|monterings)?bild(?:en|erna)|måttritning(?:en|arna)|foto(?:t|na))")
_SAGER = r"(?:anger|angav|uppger|nämner|noterar|säger|skriver|kallar|listar|räknar upp|redovisar|återger)"
KALLPRAT = (r"(?i)(?<!\w)(?:"
            # Ord som bara kan betyda vårt underlag.
            r"källtext\w*|punktlist(?:a|an|or|orna)|säljbild\w*|säljtext\w*|produktnamnet|specifikationens"
            # Avsändaren: "enligt punkterna", "specifikationen anger", "punkterna och beskrivningen nämner".
            r"|enligt (?:\w+ )?" + _AVS +
            r"|" + _AVS + r" (?:och (?:\w+ )?" + _AVS + r" )?(?:också |även |däremot |själv )?" + _SAGER +
            r"|(?:i|på) (?:specifikationen|beskrivningen|titeln|rubriken|tabellen|måttraden) (?:står|anges|nämns)"
            # Bilden som avsändare. En sida som visar bilderna behöver inte berätta vad som syns på dem.
            r"|(?:bild(?:en|erna)|foto(?:t|na)) visar"
            r"|(?:en|ett|två|tre|fyra|flera|andra|första|den|det|varje) (?:bild(?:en|er)?|foto(?:t|n)?) visar"
            r"|vad (?:visas på|visar) bilderna"
            r"|på (?:\w+ av )?(?:bild(?:en|erna)|foto(?:t|na)|en bild|ett foto) (?:syns|sitter|står|ligger|hänger)"
            # Tvivlet: varan har en egenskap, den "anges" inte ha den.
            r"|anges (?:vara|som|till|ha|olika|också|även|passa|klara|tåla|bära|rymma|hålla|ge|kunna|ta|fungera|räcka"
            r"|skydda|minska|dämpa|motstå|motverka|förhindra|förlänga|expandera)|uppges|beskrivs som|normer anges"
            r"|nämns (?:i|på|bland|bara|inte|också)|tillverkarens (?:tabell|uppgift\w*|siffr\w+)"
            # Två uppgifter ställda mot varandra.
            r"|står olika|(?:uppgifterna|värdena|siffrorna) (?:skiljer sig|går isär)|motsäger"
            r"|uppgifterna (?:[^.<]{0,40} )?stämmer inte|stämmer inte (?:helt |exakt )?överens"
            r")(?!\w)")

# ☠️ RUNDANS EGNA ORD NÅR KUNDEN (2026-09-27). "Det här är rundans enda
# gungstol utan trä", "rundans minsta tomte", "den djupaste bakåtlutningen i
# rundan": tretton publicerade texter i fyra rundor (G1, G2, M2, M3). Ordet
# är vår arbetsenhet och säger kunden ingenting — och påståendet blir falskt så
# fort en annan runda publicerar något större.
#
# ⚠️ Bara de böjda formerna. "runda" är ett vanligt ADJEKTIV ("runda hörn",
# "det runda bordet": 105 träffar i samma filer) och "omgång" står i legitim
# svenska ("klipp i två omgångar").
INTERNT = r"\b([Rr]undans?|den här omgången|i omgången|[Bb]atch\w*)\b"
# Runbookens och råimportens tecken hör inte hemma i kundtext. Noll träffar i
# rundornas kundfiler, så mönstret kostar inget falsklarm.
SYMBOL = r"[☠⚠✅✔✓❌⛔]|\b(?:TODO|FIXME)\b"
# Osynliga tecken bryter sökningen på sidan och ordet i Googles index utan att
# synas. Mjukt bindestreck låg i tre publicerade texter (D2, D3).
OSYNLIG = "[­​‌‍⁠﻿]"

# ☠️ EN-NORMEN LIGGER INTE I `GRINDAR`, och det är hela poängen med namnet.
# Mönstret fångar varje `EN 1270`, `EN 71` och `EN 12520` i texten — men om
# det är ett FEL avgörs av något mönstret inte kan se: står normen i
# produktens egen källtext?
#
# Fram till 2026-09-17 satt den i `GRINDAR` och fyrade alltså på VARJE
# normangivelse, även en som källan certifierar ordagrant. Uppmätt på runda
# N9:s basketställ, vars källa säger `Zertifizierung: EN 1270`: fyra fynd på
# en korrekt, sourcad uppgift.
#
# Det är samma falsklarmsklass som `gate-axel.py` hade (#250) och som husets
# regel namnger två gånger: ett falsklarm som alltid fyrar lär mottagaren att
# sluta läsa, och då är även det äkta larmet borta. Kontrollen bor därför i
# `gate.py`, där produktens källtext finns.
#
# ⚠️ Och den är FAIL-CLOSED: saknas källtexten (rundan har bara den härledda
# `kallor-tal.json`) fyrar den som förr. Att tiga när man inte kan veta vore
# att göra grinden till en vana.
#
# ☠️ SIFFERSPANNET BÖRJAR PÅ TVÅ, och det var en blind fläck. `\d{3,5}` kan
# inte se **EN 71** — leksakssäkerhetsstandarden, alltså exakt den norm som
# ligger närmast till hands att hitta på i en runda med barnprodukter. Fyra av
# runda N9:s nio är leksaker.
#
# Breddningen är mätt gratis: över 413 publicerade rundtexter ger `\d{2,5}`
# NOLL nya träffar. Den kostar alltså inget falsklarm och stänger ett hål som
# annars bara hade märkts den dag någon skrev "EN 71" utan täckning.
NORM = r"\bEN\s?\d{2,5}\b"

# UNIONEN av alla rundors tyska ord, plus de som källtexterna faktiskt bär.
# ⚠️ Ord som ÄR svenska med versal i meningsstart är medvetet uteslutna:
# Metall, Filter, Boden och Hund ger falsklarm på korrekt svenska.
TYSKA_ORD = [
    # bindeord och verb — funnits i alla versioner
    "und", "mit", "für", "der", "die", "das", "ist", "sind",
    # runda A/F1
    # ☠️ "robust" är BORTTAGET 2026-09-27, av samma skäl som `storlek` och
    # `gult` i STAV_ORD nedan: ordet stavas likadant på svenska och kan aldrig
    # avslöja tyska. Mätt: 0 träffar i rundornas 1 352 kundfiler (grinden hade
    # lärt skribenterna att undvika ett korrekt svenskt ord) och 22 på
    # publicerade sidor, alla korrekt svenska, bland dem en kundrecension som
    # fällde B4:s livekontroll.
    "Kinder", "Sessel", "Sofa", "Jahre", "Maße", "Farbe", "Gewicht",
    "Lieferumfang", "Montage", "Rückenlehne", "weich", "niedlich",
    "gemütlich",
    # runda F2
    "Kratzbaum", "Katzen", "Plüsch",
    # runda G1/G2
    "Stuhl", "Bezug", "Kufen", "Polsterung", "Schaukel", "kuschelig", "flauschig",
    # runda H1 — ord kattlådornas källtexter faktiskt bär
    "Katzenklo", "Katzentoilette", "Katzenhaus", "Streu", "Streuschaufel",
    "Schaufel", "Deckel", "Klappdeckel", "Wanne", "Schrank", "Trennwand",
    "Regal", "Pfosten", "Griff", "Tür", "Kunststoff", "Edelstahl", "Spanplatte",
    "Holz", "Stahl", "Innenraum", "Abmessungen", "Gesamtmaße", "Belastung",
    "Bedienungsanleitung", "Handbuch", "Anleitung", "Höhe", "Breite", "Tiefe",
    "Grau", "Weiß", "Schwarz", "Braun", "Grün", "Hellgrau", "Dunkelgrau",
    # Fordon (rundorna H2–H3). Ord som stavas LIKA på svenska är medvetet
    # utelämnade — "Musik", "Material", "Metall", "Motor" kan inte skilja
    # språken åt och hade fällt varje polerad sida i katalogen.
    "Rutschauto", "Rutscher", "Rutschfahrzeug", "Schiebestange", "Hupe",
    "Verdeck", "Sonnendach", "Sicherheitsumrandung", "Sicherheitszaun",
    "Lenker", "Lenkerhöhe", "Lenkrad", "Belastbarkeit", "Stauraum",
    "Räder", "Reifen", "Bremse", "Sitzfläche", "Kinderauto", "Elektroauto",
    "Motorrad", "Fernbedienung", "Akku", "Ladegerät", "Geschwindigkeit",
    "Federung", "Sicherheitsgurt", "Scheinwerfer", "Spielzeug",
    "Kleinkinder", "Monate", "Batterien", "Pedale", "Pedalen",
    # runda N77 — sparkcykel, satsbord, sidobord, spegel, självrengörande
    # kattlåda, fågellekplats och foderautomat. "Roller" och "Tablett" är
    # medvetet utelämnade: "roller" och "tablett" är också svenska ord.
    "Kinderroller", "Tretroller", "Cityroller", "Trittbrett", "Satztische",
    "Beistelltisch", "Wohnzimmertisch", "Couchtisch", "Standspiegel",
    "Ganzkörperspiegel", "Ankleidespiegel", "Spiegel", "Futterautomat",
    "Futterspender", "Vogelständer", "Vogelspielplatz", "Vogelbaum",
    "Stofftasche", "Auffangbehälter", "Kotbeutel",
    # runda N78 — agilityset, katthjul, hundgrind, självrengörande kattlåda
    # och kattlådemöbel. "Tunnel" och "Slalom" stavas likadant på svenska och
    # är medvetet utelämnade.
    "Katzenlaufrad", "Katzenrad", "Laufrad", "Kratzmatte", "Kratzmatten",
    "Kratzbrett", "Wellpapier", "Haustiertor", "Hundegitter", "Absperrgitter",
    "Hundeabsperrgitter", "Stützfüße", "Durchgangstür", "Hürde", "Hürden",
    "Sprungreifen", "Sprungring", "Slalomstangen", "Pausenbox", "Trillerpfeife",
    "Tragetasche", "Heringe", "Erdspieß", "Bodenspieß", "Sandsack", "Sandsäcke",
    "Katzenschrank", "Fernsehständer",
    # runda N85 (motionscyklar och hantlar); "Hantel" och "Ergometer" är också svenska och står inte här
    "Heimtrainer", "Hometrainer", "Fahrradtrainer", "Radtrainer", "Kurzhantel",
    "Kurzhanteln", "Hantelständer", "Spannseil", "Spannseile", "Schwungrad", "Widerstand",
    "Liegerad", "Sattel",
    # runda N86 (vibrationsplatta, stepper, köksskåp, satsbord, sänggavel, nattduksbord, fågelställ)
    "Vibrationsplatte", "Rüttelplatte", "Küchenschrank", "Buffetschrank", "Küchenbuffet",
    "Satztisch", "Kopfteil", "Bettkopfteil", "Nachttisch", "Nachtschrank", "Nachtkommode",
    "Anflugstange", "Freisitz", "Vogeltisch", "Sitzstange", "Schublade", "Schubladen",
    "Widerstandsbänder", "Liegestützgriffe", "Trittmaschine", "Einlegeböden",
    # runda N87 (vedställ, elkamin, paraplyställ, öppen garderob och hallmöbler)
    "Kaminholzständer", "Brennholzständer", "Kaminbesteck", "Schürhaken", "Elektrokamin",
    "Kaminofen", "Flammeneffekt", "Schirmständer", "Regenschirmständer", "Tropfschale",
    "Garderobenständer", "Flurgarderobe", "Garderobenschrank", "Kleiderstange", "Kleiderständer",
    "Mantelständer", "Kleiderhaken", "Doppelhaken", "Schuhbank", "Schuhregal", "Schuhfach",
    "Schuhfächer", "Sitzbank", "Stoffschublade", "Stoffschubladen", "Kippschutz",
    # runda N88 (badrumsskåp, tvättställsskåp, högskåp med tvättkorg och spegelskåp)
    "Badezimmerschrank", "Badschrank", "Hochschrank", "Unterschrank", "Waschbeckenunterschrank",
    "Spiegelschrank", "Badezimmerspiegelschrank", "Wäschekorb", "Kippfach", "Einlegeboden",
    "Regalboden", "Lamellenoptik", "Entnebelung", "Säulenfuß", "Waschbecken", "Badkommode",
    "Stoffeinsatz", "Hochglanz", "Kippschutzset", "Doppeltüren", "Einzeltür", "Scharniere",
    "Montageanleitung", "Naturholz", "Silber", "Griffe",
    # runda N89 (sideboards, köksskänkar och nattduksbord med laddstation)
    "Ladestation", "Aufbewahrungsschrank", "Anrichte", "Kommode", "Glastüren", "Türablagen",
    "Türregal", "Kabelmanagement", "Wasserwellen", "Oberplatte", "Tischplatte", "Steckdosen",
    "Eiche", "Legierung", "Beine", "Bräter", "Kochgeschirr", "Besteck", "Servietten",
    "Küchenkommode", "Geschirrschrank", "Wohnzimmerschrank", "Flurkommode", "Esszimmerschrank",
    "Kaffeebar", "Ablagefach", "Fußpads", "Melaminoberfläche",
    # runda N90 (matbord, matgrupper för två och soffbord med förvaring)
    "Esstisch", "Küchentisch", "Essgruppe", "Kaffeetisch", "Sofatisch", "Glasplatte", "Stühle",
    "Hartglas", "Kiefernholz", "Kunstleder", "Gaslift", "Staufach", "Hebemechanismus",
    "Filzgleiter", "Schubladenstopper", "Eichenoptik", "Landhausstil", "Zweisitzer",
    "Sitzgruppe", "Esszimmerstühle", "Esszimmer", "Tischbeine", "Fußpolster", "Klappmaß",
    "Ausziehfunktion",
    # runda N91 (skrivbord med hyllor och lådor, fällbart datorbord och bokhyllor)
    "Schreibtisch", "Computertisch", "Bürotisch", "Gamingtisch", "Regalböden", "Bücherregal",
    "Bücherschrank", "Büroregal", "Kippsicherung", "Eckregal", "Standregal", "Rückenschutz",
    "Rückwände", "Arbeitsfläche", "Arbeitsplatz", "Holzoptik", "Holzmaserung", "Trapezbasis",
    "Beinfreiheit", "Oberschränke", "Schranktür", "Lenkrollen", "Bremsen", "Laptoptisch",
    "Stehpult", "Kniebereich", "Sammlerstücke", "Holzschreibtisch", "Kinderschreibtisch",
    "Tragfähigkeit",
    # runda N92 (skoskåp med klaffar, dörrar och sidoskåp)
    "Schuhschrank", "Schuhschranks", "Schuhkipper", "Schuhkippers", "Klappfächer", "Klappfach",
    "Klappschublade", "Klappschubladen", "Klappschubkasten", "Schuhaufbewahrung",
    "Schuhkommode", "Schuhständer", "Eingangsbereich", "Eingangsbereiche", "Flur", "Flure",
    "Lamellentür", "Aussparungsgriff", "Griffmulden", "Fußleiste", "Walnussdekor",
    "Roboterreiniger", "Lederoptik", "Drehschrank", "Klapptüren", "Klappschrank",
    "Seitenschrank", "Schuhsammlung", "Hochglanzweiß", "Stiefel", "Turnschuhe", "Schuhgröße",
    "Oberfläche", "Holzakzenten", "Kippschutzbeschläge", "Schutzpads", "Ablage", "Türpaneel",
    # runda N93 (köksskåp, skafferiskåp och en skänk)
    "Vorratsschrank", "Mikrowellenschrank", "Acryltüren", "Türregale", "Kabeldurchführung",
    "Arbeitsplatte", "Scheunenstil", "Perlenbrett", "Wäscheschrank", "Kleiderschrank",
    "Mehrzweckschrank", "Deckplatte", "Vitrinenschrank", "Küchenutensilien", "Gewürze",
    "Schrankfach", "Oberschrank",
    # runda N94 (köksskåp, mikrovågsugnsskåp på hjul och en skänk)
    "Weinregal", "Weinregals", "Weinregalgröße", "Weinbar", "Schwenkrädern", "Schwenkräder",
    "Doppeltürschrank", "Doppeltürschränke", "Unterschranks", "Türablage", "Türablagenmaße",
    "Tischplattenstärke", "Bodenhöhe", "Hochschranks", "Küchenbuffets", "Bauernhaus",
    "Kippschutzriemen", "Kabellochgröße", "Unterflurauszug", "Schwarzoptik", "Metallgriffen",
    "Flurschrank", "Glastürdesign", "Stromkabel", "Küchenschranks", "Küchenvorratsschrank",
    "Knöpfe", "Arbeitsplatten", "Mikrowellenschranks", "Kippsicherungen", "Gehärtetes",
    "Cremeweiß", "Beinhöhe", "Ausziehbare", "Oberflächenabmessungen", "Innenmaße",
    "Schrankinnenmaße",
    # runda N95 (sideboard i högglans, satsbord och soffbord)
    "Walnuss", "Kautschukbaumholz", "Gummibaumholz", "Mehrschichtplatte", "Schichtpressholz",
    "Spanplatten", "Glastischplatte", "Tischplattenelement", "Hebefunktion", "Fußstützen",
    "Couchtische", "Couchtisches", "Satztisches", "Sofatischs", "Wohnzimmertisches",
    "Wohnzimmerschranks", "Metallbeine", "Metallbeinen", "Metallrahmen", "Stahlbeine",
    "Schrankboden", "Schrankraum", "Regalhöhe", "Regalabmessungen", "Gesamtabmessungen",
    "Gewichtskapazität", "Gebrauchsanleitung", "Kuscheldecken", "Fernbedienungen",
    "Gamecontrollern", "Ablagefächer", "Kleiderstapel", "Türenschlagen", "Kleidungsstücke",
    "Aufbewahrung", "Einrichtung", "Wohnaccessoires", "Wohnbereich", "Wohnzimmer",
    "Schlafzimmer", "Zuhause", "Zusammenkünfte", "Geselligkeit", "Langlebigkeit",
    "Haltbarkeit", "Funktionalität", "Unterseite", "unebenem", "abgeschrägten",
    "melaminbeschichtete", "wasserabweisendem", "ineinandergreifende", "griffloses",
    "kratzfest", "ausfahrbare", "verstecktes", "Versteckter", "geräumige", "Schwarzes",
    "weißes", "Industriestil", "Industriedesign",
    # runda N96 (barbord med pallar och barstolar)
    "Barhocker", "Bartheke", "Bartisch", "Hocker", "Hockern", "Hochtisch", "Tresenhöhe",
    "Tresentisch", "Fußstütze", "Fußstützenhöhe", "Hockerabmessungen", "Tischabmessungen",
    "Holzlehne", "Holzoptikplatten", "Holzwerkstoff", "Knopfheftung", "Kunstledersitze",
    "Leinenoptik", "Mindestfläche", "Regalgröße", "Rückengröße", "Rückenlehnen", "Sitzgröße",
    "Sitzgelegenheiten", "Sitzerlebnis", "Stahlrahmen", "Stauraumnutzung", "Frühstücksecken",
    "Morgenkaffee", "Spieleabende", "Arbeitsstunden", "Mahlzeiten", "Essbereich", "Stühlen",
    "Schaumstoff", "Robustheit", "Rutschfeste", "Kratzern", "Einrichtungsstile",
    "pulverbeschichtetem", "platzsparend", "dreiteilige", "gepolsterten", "Geschwungene",
    "Eingebaute", "zwanglose",
    # runda N97 (barstolar)
    "Barhockern", "Barhockers", "Barstuhls", "Barstühle", "Barstühlen", "Bartischhöhe",
    "Beindruck", "Bequemlichkeit", "Bewegungsfreiheit", "Buchenholz", "Drehfunktion",
    "Drehrollen", "Farbmix", "Fußpolstern", "Hausbar", "Hausbars", "Herzstück",
    "Holzmaserungsstil", "Höhenverstellbar", "Kissenstärke", "Kneipen", "Kunstlederbezug",
    "Kunststoffpolstern", "Küchenhocker", "Kücheninsel", "Kücheninseln", "Küchentresen",
    "Massivholz", "Metallgestell", "Mittelhohe", "Nieten", "Pappelholz", "Partykeller",
    "Polypropylen", "Rückenschmerzen", "Schaumstoffkissen", "Sitzabmessungen", "Sitzform",
    "Sitzhöhe", "Sitzkomfort", "Sitzmaße", "Sitzmöbeln", "Sitzposition", "Skandinavisches",
    "Stahlfuß", "Stahlgestell", "Standfußes", "Stehtischen", "Tischhöhen", "Umkippen",
    "Untergestell", "Verstellbereich", "bebilderten", "goldfarbene", "hochdichtem",
    "hochdichten", "luxuriösem", "pflegeleicht", "rustikalen", "rutschfestem", "rutschfesten",
    "rutschfester", "seitlichem", "stilsicheren", "verchromtem", "verchromtes", "Theke",
    "Theken", "Tresen", "Gestell", "Rücken", "Böden",
    # runda N98 (matstolar)
    "Akzentstühle", "Armlehnen", "Armlehnenhöhe", "Armloses", "Beschichtung", "Beschädigung",
    "Drehbasis", "Essecke", "Esserlebnis", "Essstuhls", "Essstühle", "Esszimmerstuhl",
    "Familienessen", "Fußkappen", "Füllung", "Holzstuhls", "Körperkurve", "Küchenstuhl",
    "Küchenstuhls", "Küchenstühle", "Mehrschichtenplatte", "Polsterstuhls", "Raumdekoration",
    "Rautensteppung", "Salonstühlen", "Samtartiger", "Samtgefühl", "Samtoptik",
    "Schalenrücken", "Schminkstühle", "Selbstmontage", "Sitzdicke", "Sitzmöglichkeiten",
    "Weichheit", "Wohnzimmerstühle", "Zusammensein", "Zuverlässigkeit", "atmungsaktivem",
    "atmungsaktiven", "behaglichem", "isolierenden", "müheloses", "platzsparenden",
    "stützender", "synthetischer", "umhüllende", "wasserabweisend", "lackierte",
    # runda N99 (kontorsstolar)
    "Arbeitsmüdigkeit", "Arbeitstag", "Armlehne", "Atmungsaktivität", "Bürosessel",
    "Bürostuhl", "Bürostuhls", "Computerstuhls", "Drehkreuz", "Drehsessels", "Drehstuhl",
    "Drehstuhls", "Eleganz", "Entspannung", "Ergonomische", "Fußstützenkissens",
    "Gemütlichkeit", "Kanalheftung", "Kanalsteppung", "Kippfunktion", "Leinenimitat",
    "Leinenstoff", "Lendenstütze", "Liegeabmessungen", "Mittelrückenlehne", "Rückendicke",
    "Rückenkissen", "Rückenlehnengröße", "Rückenspannungen", "Schminkstuhl",
    "Schminktischstuhl", "Schneeflanelloptik", "Schneeflanellstoff", "Schreibtischsessels",
    "Schreibtischstuhl", "Sitzgefühl", "Sperrholz", "Stehstuhl", "Stoffbezug",
    "Unterstützung", "Verspannungen", "Netzstoff", "bodenschonende", "geräuschlose",
    "hochklappbare", "hochklappbaren", "leichtgängigen", "leinenartigem", "samtweichem",
    "verschleißfester", "getuftetes", "gepolsterter", "unübertroffenen", "kuscheliges",
    # runda B58 (julgranar, elkamin, elementskydd, soffa)
    "Weihnachtsbaum", "Weihnachtsbaums", "Christbaum", "Christbaums", "Tannenbaum",
    "Kunsttannenbaum", "Edeltanne", "Glasfaser", "Faseroptik", "Zweigspitzen", "Lichtmodi",
    "Lichtfunktionen", "Beleuchtung", "Heizkörperverkleidung", "Heizungsabdeckung",
    "Überhitzungsschutz", "Taschenfedern", "Kissengröße",
    # runda B59 (elbil, konsolbord, kista, rullvagn, barstolar, kontorsstol, gamingstol)
    "Elektroautos", "Suchscheinwerfer", "Konsolentisch", "Flurtisch", "Flurtisches",
    "Marmoroptik", "Aufbewahrungstruhe", "Truhe", "Holztruhe", "Küchenwagen",
    "Servierwagen", "Bastelwagen", "Aufbewahrungswagen", "Schubladen", "Rustikales",
    "Barstuhl", "Barstühlen", "Tresenstuhl", "Cordstoff", "Samtbezug", "Rückenheizung",
    "Gamerstuhl", "Hasenohren",
    # runda B60 (paraplyställ, pedalhinkar, sittbänk, rutschkana, hundgrind, ritstol, kontorsstol)
    "Tropfwasserschale", "Auffangschale", "Mülleimer", "Küchenmülleimer", "Treteimer",
    "Abfalleimer", "Tretmülleimer", "Inneneimer", "Holzbank", "Rutsche", "Kinderrutsche",
    "Haustiergitter", "Schutztür", "Zeichenstuhl", "Arbeitsstuhl",
    # runda B61 (hundvagnar, joggingvagn, hundvippa, pedalhink)
    "Hundewagen", "Hundebuggy", "Hundetrolley", "Haustierbuggy", "Haustierwagen",
    "Katzenbuggy", "Katzenwagen", "Hundewippe", "Pedaleimer", "Tragtasche",
    "Regenschutz", "Netzfenster", "Liegematte", "Ablagekorb",
    # runda B62 (hopphinder, agilitybågar, A-hinder, kattlådor)
    "Streufangmatte", "Schmutzfangmatte", "Streufach", "Siebvorlage", "Hürdenstangen",
    "Bodenstangen", "Rohrklemmen", "Hundesport", "Filterbeutel", "Klapptür", "Schornstein",
    # runda B91 (gåbil, gungstol)
    "Schiebstange", "Schutzbügel", "Schaukelstuhl", "Schaukelsessel",
    # runda N110 (smal förvaringsvagn)
    "Beistellwagen", "Nischenwagen", "Küchenwagen", "Servierwagen", "Nischenregal",
    "Einlegeböden", "Multifunktionsregal", "Feststellfunktion", "Küchenkühlschränke",
    # runda N111 (sjungande jultomtar)
    "Weihnachtsmann", "Weihnachtsfigur", "Weihnachtsdeko", "Weihnachtskranz",
    "Geschenkesack", "Geschenksack", "Geschenkbox", "Handglocke", "Glöckchen", "Nikolaus",
    "Musikfigur", "Stützbeine", "Berührungssensoren", "Geräuschsensor", "Weihnachtslieder",
    "Weihnachtsmusik", "Goldbestickter", "Samthaptik",
    # runda N339 (gungdjur, fyrhjuling, LED-speglar, gamingbord, rosenträd, trädgårdsskåp)
    "Schaukeltier", "Schaukelpferd", "Pinguin", "Kinderquad", "Badspiegel", "Kunstbaum",
    "Kunstpflanze", "Zementtopf", "Gartenschrank", "Pflanztisch", "Geräteschuppen",
    "Edelstahlplatte", "Antibeschlag", "Stoffschubladen", "Monitorständer", "Lichtstreifen",
    "Rückenhaken", "Zuggriff", "Schaukelstopper",
]
# ☠️ GRÄNSKLASSEN MÅSTE TÄCKA VERSALER OCKSÅ. Fram till 2026-09-07 stod här
# `(?<![a-zåäöéü])`, alltså bara gemener — och då fyrar varje SVENSKT ord med
# versal som råkar bära ett tyskt bindeord inuti sig: "Rund bädd" träffade
# `und`, för R:et blockerade inte. Felet fanns sedan runda A och överlevde
# hela konsolideringen, eftersom det ser ut som en gräns.
GRANS = r"A-Za-zÅÄÖÉÜåäöéü"
TYSKA = r"(?<![" + GRANS + r"])(" + "|".join(TYSKA_ORD) + r")(?![" + GRANS + r"])"

# UNIONEN av stavfel och danska/norska former. `gungstol(?=en\b)(?!)` från
# runda G är BORTTAGET: `(?!)` misslyckas alltid, så mönstret var dött.
# ☠️ TVÅ MÖNSTER ÄR BORTTAGNA 2026-09-07, OCH BORTTAGNINGEN ÄR INTE SAMMA SAK
# SOM DEN ORDLISTEDRIFT SOM DOKUMENTERAS OVAN. Regeln "orden får bara läggas
# till" finns för att hindra att någon stryker ett ord med motiveringen "det
# gäller inte den här rundan". De här två ströks för att de MÄTT ALDRIG KAN
# TRÄFFA NÅGOT ÄKTA — de fyrar bara på korrekt svenska.
#
# Uppmätt över samtliga 112 källfiler i 16 rundor: åtta träffar totalt, noll
# äkta.
#
#   storlek(?!en|ar)   4 träffar, alla på "hålor i olika storlek" — obestämd
#                      singular, som är korrekt svenska. Mönstret kom från
#                      runda A och satt i en grupp som annars ENBART är
#                      svenska ord utan diakriter (fatolj, hojd, langd,
#                      sakerhet). "storlek" har inga diakriter att tappa och
#                      hörde aldrig hemma där. Ingen stavning kan göra
#                      mönstret sant — det är en grammatikbedömning.
#   gul[vt]            3 träffar, alla på "i grönt och gult". Danska `gulv`
#                      (golv) är den äkta falska vännen och står kvar; `gult`
#                      betyder gul i BÅDA språken och kan aldrig avslöja
#                      något. Kom från runda G:s danska/norska lista.
#
# Ett falsklarm som alltid fyrar är lika illa som ett fel ingen ser — huset
# har skrivit ned det om token-förnyelsen, om synk-jobbet och om `regelGäller`.
# Lägg inte tillbaka dem. Lägg gärna till nya ord.
STAV_ORD = [
    "dögnsvarv", "engangsjobb", "ihopsattningen", "for hard", "hallbar",
    "fatolj", "hojd", "langd", "sakerhet",
    "rundt", "hvid", "sort", "gulv", "blød", "hjørne", "stof", "læder",
    # ☠️ Måste KONSUMERA hela ordet — STAV lindas i \b(...)\b, så ett
    # lookahead ger ingen ordgräns efter sig och mönstret kan aldrig träffa.
    # Samma klass som runda G:s döda `gungstol(?=en\b)(?!)`.
    "[Kk]ippskydd", "[Kk]ippsäker", "[Kk]ippsäkert",
    "siddehøjde", "ryglæn", r"fod(?=en\b)",
    # "ektopp" är inget svenskt ord: det står för en topp i ekoptik och gick
    # igenom tre rundor (N110, N329) utan att någon grind såg det, eftersom
    # det ser ut som en sammansättning. Skriv "topp i ekoptik" eller "ekfärgad topp".
    "ektopp",
]
STAV = r"\b(" + "|".join(STAV_ORD) + r")\b"

# ☠️ SUPERLATIV OM VÅRT EGET SORTIMENT — grinden som saknades till 2026-09-08.
# Runda K11 skrev "ställs mellan 45 och 53 cm — lägst i vårt massagesortiment"
# om f809b33e. Det var FALSKT: b78d4cc6 i samma runda går ner till 44 cm.
#
# ⚠️ Ingen befintlig grind kunde se det, och det är hela poängen. Talen stod i
# källan (siffergrinden ren), svenskan var korrekt (mönstergrindarna rena), och
# påståendet handlade om ANDRA produkter — alltså om data som inte finns i den
# här filen. Det hittades bara för att siffergrinden råkat fälla tre påhittade
# jämförelsetal och jag därför sökte superlativen i ALLA åtta filerna.
#
# Grinden fäller BARA när ett superlativ står i samma mening som ett omfång som
# syftar på vårt eget sortiment. "Konstläder är den klädsel som kräver minst av
# dig" är ett påstående om materialet och rörs inte; "lägst i vårt sortiment"
# och "den enda i serien" är rankningar av katalogen och måste kvitteras.
#
# ☠️ Kvitteringen är en FIL, inte en vana: `superlativ.txt` i rundans katalog,
# en rad per godkänt påstående som "<kort> <valfri anteckning>". Samma form som
# `rad-tal.txt`. Utan raden faller grinden. Att bara varna hade gjort den till
# en påminnelse, och huset har redan skrivit ned att en checklista som bara
# hjälper den som kommer ihåg punkten inte är en spärr.
SUPERLATIV_ORD = [
    "lägst", "högst", "störst", "minst", "bredast", "smalast", "djupast",
    "grundast", "tyngst", "lättast", "billigast", "dyrast", "kraftigast",
    "tystast", "snabbast", "enda", "ende", "enastående", "oöverträffad",
    # Tillagda i K13 — ORD FÅR BARA LÄGGAS TILL, aldrig bytas ut (#154).
    "brantast", "brantaste", "mjukast", "hårdast", "varmast", "kallast",
    "starkast", "svagast", "längst", "kortast", "tjockast", "tunnast",
    "rymligast", "stabilast", "främst", "bäst", "sämst",
    # ☠️ BESTÄMD FORM, tillagd 2026-09-27. Grinden såg bara "lättast", inte
    # "den lättaste fåtöljen i sortimentet". Mätt över alla rundors texter:
    # 19 nya träffar, 17 äkta rankningar av katalogen och 2 som kvitteras.
    "lägsta", "högsta", "största", "minsta", "bredaste", "smalaste", "djupaste",
    "grundaste", "tyngsta", "lättaste", "billigaste", "dyraste", "kraftigaste",
    "tystaste", "snabbaste", "mjukaste", "hårdaste", "varmaste", "kallaste",
    "starkaste", "svagaste", "längsta", "kortaste", "tjockaste", "tunnaste",
    "rymligaste", "stabilaste", "främsta", "bästa", "sämsta", "plattaste",
]
OMFANG_ORD = [
    "vårt sortiment", "vår katalog", "vårt utbud", "i serien", "i den här serien",
    "av våra", "bland våra", "hos oss", "vi säljer", "vi har", "vårt massagesortiment",
    "i vårt", "i vår", "på sidan", "andra stolarna", "övriga stolarna",
    # Tillagda 2026-09-27: sex publicerade texter skrev "i sortimentet".
    "i sortimentet", "i butiken",
    # Tillagda 2026-09-27 i städrundan: "familjens minsta", "det enda i
    # familjen" är samma rankning av våra varor som "rundans bredaste", och
    # grinden såg dem inte. Mätt över rundornas kundfiler: 13 meningar, alla
    # äkta rankningar. "i gruppen" står INTE här: en av tre träffar var tre
    # snögubbar i en och samma produkt ("den minsta sitter främst i gruppen").
    "i familjen", "familjens",
]
SUPERLATIV = r"(?<![A-Za-zÅÄÖÉÜåäöéü])(" + "|".join(SUPERLATIV_ORD) + r")(?![A-Za-zÅÄÖÉÜåäöéü])"
OMFANG = r"(" + "|".join(OMFANG_ORD) + r")"


def meningar(text):
    """Grov meningsdelning. Punkt/utrops/frågetecken följt av blanksteg och
    versal, plus radbrytning — nog för att avgöra om två träffar står i SAMMA
    påstående. Ett tankstreck delar INTE: "45 cm — lägst i vårt sortiment" är
    en mening, och det var precis den formen felet hade."""
    return [m for m in re.split(r"(?<=[.!?])\s+(?=[A-ZÅÄÖ])|\n", text) if m.strip()]


# ☠️ HUSMÄRKET GRINDAS UTAN HÄNSYN TILL VERSALER i rundans filer (2026-09-27).
# Aosom skriver själv `AIYAPLAY`, `SPORTNOW` och `kleankin`, och `MARKEN`
# såg bara den form som står i listan. Mätt över rundornas 1 352 kundfiler:
# noll träffar i båda formerna, alltså inget falsklarm. livegrind behåller
# `MARKEN` som den är: produktsidans säkerhetsflik ska visa märket.
MARKEN_I = "(?i:" + MARKEN + ")"

# ☠️ VEVOR:S MODELLNUMMER (Leonard 2026-10-31: "ta bort det från oss så man inte
# kan söka upp"). VEVOR:s specifikation bär raden "Artikelmodellnummer" (12 539 av
# 15 297 avläsningar), "Modell" (1 147) och "Artikelnummer" (605), och en sökning på
# numret leder till VEVOR:s egen sida med deras pris. Numren har ingen gemensam form
# (fem tecken, eller fjorton med bindestreck), så grinden fäller ETIKETTEN. Importen
# tar bort raderna sedan samma dag (lib/vevor/to-product.ts, arIdentifierarRad), och
# sedan 2026-11-01 varje rad som den här regeln fäller (radHarModellnummer).
# Två undantag: vårt eget artikelnummer (FP-…) får stå efter "Artikelnummer", och
# "Modell:" fälls bara när värdet är en kod med en siffra ("Modell: Premium" står).
# Inget snedstreck i uttrycket: lib/polish/modellnummer.ts bär det tecken för tecken,
# och importen, specifikationsverktyget och skrivplanen läser det därifrån.
# Mätt över tools/polish-assets samma dag: noll träffar.
MODELLNR = (r"\b(?:[Aa]rtikelmodell(?:nummer)?|[Mm]odellnummer|[Mm]odellnr|[Pp]roduktmodell"
            r"|[Aa]rtikelnr|[Il]tem modellnummer)\b"
            r"|\bArtikelnummer\b(?!(?:[\s:]|<[^>]*>)*FP-)"
            r"|\bModell\s*:(?:\s|<[^>]*>)*(?=[A-Z0-9.-]*\d)[A-Z0-9][A-Z0-9.-]{2,}\b")

GRINDAR = [("HUSMÄRKE", MARKEN_I), ("ARTIKELNUMMER", ARTNR), ("MODELLNUMMER", MODELLNR), ("FRAKTLAND", LAND),
           ("LEVERANTÖR", LEV), ("NEGATIV", NEGATIV), ("KÄLLPRAT", KALLPRAT), ("TYSK REST", TYSKA), ("STAVNING", STAV),
           ("HOMOGLYF", HOMO), ("INTERNT ORD", INTERNT), ("SYMBOL", SYMBOL),
           ("OSYNLIGT TECKEN", OSYNLIG)]

FLIKAR = ("Tekniska specifikationer", "Användning och skötsel", "Vanliga frågor")

# ☠️ EN LISTA, INTE TVÅ. Teckenlistan fanns i BÅDE gate-seo.py och
# livegrind.py och hade redan glidit isär: livegrind bar "§", gate-seo inte,
# och ingen av dem bar "²" — som varenda brödtext i huset använder om ytor.
# Följden var att en helt korrekt SEO-rad med "24 m²" fälldes medan samma
# sträng i brödtexten passerade. Samma klass som SHIP_AXIS_RE och
# EU_TULL_CODES: en tvilling glider isär, och den som glider tystast är den
# som ser ut att fungera.
#
# Syftet är att fånga HOMOGLYFER (kyrilliskt/grekiskt) — inte att förbjuda
# typografi vi själva skriver. Lägg bara till tecken som faktiskt används.
# ☠️ Ø ÄR MEDVETET BARA VERSAL. Diametertecknet i "Ø41 cm" är U+00D8, alltid
# versalt — medan danskans egna ord bär det GEMENA ø ("hjørne", "blød"), som
# står i DANSKA nedan. Att släppa in båda hade tagit bort den enda mekaniska
# skillnaden mellan ett mått och en dansk stavning, och det var just en dansk
# stavning ("rundt bord") som en gång tog sig hela vägen till Wix.
#
# Tecknet lades till 2026-09-07 för att grindarna var OENSE om det: gate.py
# släppte igenom "Ø46 cm" i brödtexten (livegrind rapporterar bara kyrilliskt
# och grekiskt), medan gate-seo.py fällde exakt samma sträng i seo.tsv. Ett
# tecken vi redan publicerar på flera sidor ska stå i listan — inte strykas ur
# texten för att en av två grindar inte kände igen det.
# ☠️ ³ SAKNADES FAST HUSET REDAN PUBLICERAT DET (runda N31, 2026-09-19).
# Samma hål som ² hade: listan fick ² när någon skrev om en YTA, och ingen
# tänkte på VOLYMER. Uppmätt över alla rundors källfiler när N31 skulle skriva
# "densitet 24 kg/m³": tecknet ligger ute på minst två publicerade sidor sedan
# tidigare — K13:s a3a8d261 ("25 kg/m³") och N26:s a23ea344 ("15,2 m³ per
# minut"), båda bekräftade i rundornas live/-hämtningar.
#
# Det är alltså exakt fallet raden om Ø beskriver: ett tecken vi redan
# publicerar ska stå i listan, inte strykas ur texten för att en grind inte
# känner igen det. Skillnaden mot Ø är att ³ aldrig FÄLLDE något — gate-seo
# läser bara seo.tsv, och densiteten står i brödtexten. Hålet var därför tyst,
# och syntes först när N31 svepte hela rundans kundvända filer mot listan i
# stället för bara SEO-raden. Svep brett; en grind som bara läser en fil mäter
# bara den filen.
TILLATNA_TECKEN = "ÅÄÖåäöÉéÜü×—–…°§²³Ø"


# ☠️ TUSENTALSAVSKILJAREN ÄR EN FORMATERING, INTE ETT NYTT TAL. Källan skriver
# tyskt "30.000 Stunden" och den svenska texten skriver "30 000 timmar" — samma
# uppgift, men den naiva extraktionen gav {"30,000"} mot {"30", "000"} och fällde
# en KORREKT text. Samma fälla på "1 100 lm" mot källans "1100 lm". Grinden ska
# fånga påhittade tal, inte svensk sifferformatering.
#
# ⚠️ Sammanslagningen är SNÄV med flit: bara ett mellanslag (eller hårt
# mellanslag, eller punkt) följt av EXAKT tre siffror som inte fortsätter i en
# fjärde. "126 × 53" rörs inte (× emellan), "2 kg och 170 cm" rörs inte (170 är
# tre siffror men föregås av ett ord). Ett för brett mönster hade slagit ihop två
# oberoende mått till ett tal som inte finns i någon källa — och då fäller
# grinden på fel ställe i stället för att inte fälla alls.
_TUSENTAL = re.compile(r"(?<=\d)[ \u00a0.](\d{3})(?!\d)")


# ☠️ ETT TAL SOM BÖRJAR PÅ NOLL OCH PUNKT ÄR EN DECIMAL, ALDRIG ETT TUSENTAL.
# `_TUSENTAL` slog ihop "0.038" till "0038" och "0.047 in" till "0047", så
# källans decimal med punkt och exakt tre decimaler fälldes mot sidans
# "0,038" och "0,047" som [SIFFRA UTAN KÄLLA] fast talet stod ordagrant i
# `matt`. Uppmätt i runda 591 (0,038 procent) och 592 (0,047 tum): samma fälla
# två rundor i rad, och regeln "skriv decimaler med komma i matt" hjälpte inte
# eftersom den var lätt att glömma. En tusentalsgrupp kan aldrig föregås av en
# ensam nolla, så "0.xxx" skyddas innan sammanslagningen. "10.038" och "30.000"
# rörs inte: de föregås av en siffra, och där är en punkt ett tusental.
_NOLLDECIMAL = re.compile(r"(?<![\d.,])0\.(\d{3})(?!\d)")


def tal(text):
    """Alla tal, normaliserade så 44,5 och 44.5 — och 30 000 och 30.000 — jämförs lika."""
    text = _NOLLDECIMAL.sub(r"0,\1", text)
    text = _TUSENTAL.sub(r"\1", text)
    return {t.replace(".", ",").rstrip(",") for t in re.findall(r"\d+(?:[.,]\d+)?", text)}


# ☠️ KÄLLAN SKRIVER IBLAND TALET MED BOKSTÄVER. Uppmätt i runda K14 på
# 5531de28: tyskan säger "Enthält zwei Zierkissen" och specen ger
# "Zierkissengröße: 38L x 32B x 15T cm" — antalet finns alltså i källan, men
# som ORD. Den svenska specraden "Prydnadskuddar: 2 st" fälldes därför som
# [SIFFRA UTAN KÄLLA] trots att påståendet är ordagrant belagt.
#
# Utvidgningen gäller BARA facit-sidan, aldrig textsidan. Räknades ett svenskt
# "två" i brödtexten som siffran 2 skulle grinden i stället KRÄVA täckning för
# varje utskrivet räkneord i prosan — alltså bli strängare på fel ställe och
# fyra på varje "två av sittdynorna". Riktningen spelar roll: här är talet
# bevisligen leverantörens eget.
#
# `ein`/`eine`/`eins` är MED FLIT utelämnade: de är obestämda artiklar och
# står i nästan varje tysk mening. Att låta dem bidra med "1" hade gjort
# siffran 1 fri över hela katalogen.
ORDTAL_DE = {
    "zwei": "2", "drei": "3", "vier": "4", "fünf": "5", "sechs": "6",
    "sieben": "7", "acht": "8", "neun": "9", "zehn": "10", "elf": "11",
    "zwölf": "12",
}


# ☠️ OCH TEXTSIDAN SKRIVER OCKSÅ IBLAND TALET MED BOKSTÄVER (#241).
# `tal()` matchar `\d+`, så varje påstående skrivet ut i ord passerar
# siffergrinden utan att jämföras med källan. Uppmätt i runda K14: 166fdb52
# säger "delad i TVÅ dynor" sju gånger i löptexten och fälldes först när samma
# uppgift också stod som siffra i spec-tabellen. Hade skribenten utelämnat
# specraden vore hela påståendet ogrindat. d2f7876e:s "FEM lösa kuddar"
# kontrollerades aldrig alls.
#
# ⚠️ DEN HÄR LISTAN FÅR INTE ANVÄNDAS SOM EN HÅRD GRIND — falsklarmsfrekvensen
# är mätt. Över K14:s sju produkter ger ett naivt "utskrivet räkneord vars
# siffra saknas i källan" elva träffar, varav två äkta fotohärledda påståenden,
# en legitim härledning ("två hårdheter" = källans 35D och 30D), två ren prosa
# ("åtta ben i stället för FYRA eller SEX") och sex upprepningar. ~40 % falskt
# på distinkta instanser. Huset har skrivit ned tre gånger att ett falsklarm
# som alltid fyrar är lika illa som ett fel ingen ser. Den används därför till
# en VARNING i gate.py, aldrig till ett fynd.
#
# `en`/`ett` är uteslutna av samma skäl som tyskans `ein`: de är obestämda
# artiklar och står i nästan varje mening.
ORDTAL_SV = {
    "två": "2", "tre": "3", "fyra": "4", "fem": "5", "sex": "6",
    "sju": "7", "åtta": "8", "nio": "9", "tio": "10", "elva": "11",
    "tolv": "12",
}


def ordtal_i_text(text):
    """[(ord, siffra, position)] för varje utskrivet svenskt räkneord i texten.

    Returnerar ALLA förekomster, inte en mängd — anroparen vill kunna visa var
    i texten påståendet står.
    """
    ut = []
    for ord_, siffra in ORDTAL_SV.items():
        for m in re.finditer(r"\b" + ord_ + r"\b", text, re.IGNORECASE):
            ut.append((m.group(0), siffra, m.start()))
    return sorted(ut, key=lambda x: x[2])


def tal_ur_kalla(text):

    """Talen i en KÄLLTEXT — siffror plus tyska räkneord skrivna med bokstäver.

    Används bara av `las_facit`. Textsidan använder `tal()` oförändrad.
    """
    ut = tal(text)
    for ord_, siffra in ORDTAL_DE.items():
        if re.search(r"\b" + ord_ + r"\b", text, re.IGNORECASE):
            ut.add(siffra)
    return ut



# ☠️ DEN HÄR BREDDNINGEN FÅR ALDRIG MATA SIFFERGRINDEN (#241).
# `tal_ur_kalla` avgör vad som är ett FYND. Varje tal den lägger till gör den
# HÅRDA grinden mer tillåtande, alltså är dess konservatism poängen: den
# matchar bara fristående räkneord (`\bdrei\b`).
#
# Men källan skriver också talet som FÖRLED i en sammansättning, och då står
# uppgiften där utan att bryggan ser den. Uppmätt 2026-09-12 över alla rundors
# källtexter — de enda två formerna som finns är korrekta:
#
#     Dreistufiges Dimmen (10 %, 50 %, 100 %)   → 79411b09 "dimmas i tre steg"
#     Dreistufige Regale                        → d2dfd1fa "tre hyllplan"
#     Fünfstöckig                               → (ingen text byggd på den än)
#
# Båda påståendena är alltså ORDAGRANNA översättningar av källan, och varningen
# flaggade dem ändå. Det är precis det falsklarm huset har skrivit ned tre
# gånger att man inte får ha.
#
# ⚠️ SKÄLET TILL ATT DEN LIGGER SEPARAT, och inte som en breddning av
# `tal_ur_kalla`: tyskan har ord som BÖRJAR på ett räkneord utan att betyda
# det — `Achtung`, `achten` (8), `Zweig` (2), `Elfenbein` (11), `Viertel` (4),
# `dreißig` (3 → men betyder 30). Ingen av dem finns i dagens källor, men en
# korpusmätning mäter dagens korpus. Låg breddningen i `tal_ur_kalla` skulle
# ett framtida "Achten Sie darauf" lägga en 8 i facit och släppa igenom ett
# OSOURCAT 8 genom den hårda grinden — tyst. Här kan den bara TYSTA en
# varning, och en varning för lite är ofarlig.
def tal_ur_kalla_brett(text):
    """Tal källan nämner, ÄVEN inne i sammansättningar. BARA för varningen."""
    ut = tal_ur_kalla(text)
    for ord_, siffra in ORDTAL_DE.items():
        if re.search(r"\b" + ord_ + r"\w", text, re.IGNORECASE):
            ut.add(siffra)
    return ut


def las_kalltext(katalog="."):
    """Rundans RÅA källtexter {kort: text} — bara när facit är hela källtexten.

    `las_facit` returnerar en sifferlista, och den räcker för siffergrinden.
    Ordtalsvarningen behöver TEXTEN: den ska kunna fråga om källan nämner talet
    med bokstäver. Returnerar None när rundan bara har `kallor-tal.json`, som är
    härledd och därför inte kan svara på den frågan.
    """
    import json as _json
    if os.path.exists(os.path.join(katalog, "kallor-tal.json")):
        return None
    sokvag = os.path.join(katalog, "kallor.json")
    if not os.path.exists(sokvag):
        return None
    ra = _json.load(open(sokvag, encoding="utf-8"))
    return {k: (v if isinstance(v, str) else _json.dumps(v, ensure_ascii=False))
            for k, v in ra.items()}

def las_facit(katalog="."):
    """Rundans facit som {kort: [tal]}, oavsett vilket av de två formaten som finns.

    ☠️ DEN BOR HÄR FÖR ATT GRINDARNA VAR OENSE. gate.py läste båda formaten;
    gate-alt.py läste bara `kallor-tal.json` och KRASCHADE på en runda med
    `kallor.json` — alltså föll alt-grinden bort helt på just de rundor där
    facit är hela källtexten. En grind som kraschar är en grind man kör förbi.

    Returnerar (facit, filnamn) eller (None, None) när ingetdera finns; det är
    anroparens sak att avgöra om det ska fälla eller bara hoppa över
    siffergrinden.
    """
    import json as _json
    for namn in ("kallor-tal.json", "kallor.json"):
        sokvag = os.path.join(katalog, namn)
        if os.path.exists(sokvag):
            ra = _json.load(open(sokvag, encoding="utf-8"))
            return {k: (v if isinstance(v, list) else sorted(tal_ur_kalla(kropp(v))))
                    for k, v in ra.items()}, namn
    return None, None


def kropp(html):
    """Brödtext utan taggar. ☠️ href MÅSTE bort före siffergrinden — en slug
    bär produktens mått ("baddfatolj-190-cm"), och de siffrorna är en ADRESS,
    inte ett påstående om varan."""
    html = re.sub(r'href="[^"]*"', 'href=""', html)
    return re.sub(r"<[^>]+>", " ", html)


# ☠️ `normalisera` BODDE HÄR och kände bara två av Wix fem åtgärder. Den hade
# en enda användare — `hasha.py` — och gjorde varje rundas `vantat-hash.tsv`
# 7 tecken för kort per `<li>`. Den enda sanningen om Wix normalisering bor i
# `wixnorm.py`, som är uppmätt mot skarpa V3. Lägg inte tillbaka en kopia här.


def fnv(s):
    """FNV-1a 64-bitars. Samma funktion går att skriva i sandlådans JS utan
    require/crypto, så hashen kan räknas på BÅDA sidor och jämföras."""
    h = 0xcbf29ce484222325
    for c in s.encode("utf-8"):
        h ^= c
        h = (h * 0x100000001b3) & 0xFFFFFFFFFFFFFFFF
    return f"{h:016x}"


def las_kvittenser(katalog="."):
    """Rundans kvitterade tal: `rad-tal.txt` (råd-tal) och `foto-tal.txt` (fotoräknade).

    ☠️ LÅG SOM EN TVILLING I gate.py. Logiken bodde bara där, alltså grindade
    `gate-alt.py` samma rundas tal HÅRDARE än brödtextgrinden gjorde: ett tal
    som var kvitterat i `foto-tal.txt` passerade i `<p>` men fälldes i `alt=""`.
    Uppmätt i runda N8 på a389ddaa — måttritningen trycker `31 cm` mellan
    hyllplanen, brödtexten fick säga det och alt-texten inte.

    Riktningen är det som gör det dyrt: en grind som lyser rött på en KORREKT
    rad lär mottagaren att sluta läsa, och då är även det äkta larmet borta.
    Samma argument som mot att varna vid 48 h på token-förnyelsen.

    Formerna är oförändrade och fortsatt smala med flit:
      rad-tal.txt   ett tal per rad — VÅRA placeringsanvisningar, inte mått
      foto-tal.txt  "<kort> <tal> <vad som räknades>" — skälet är obligatoriskt,
                    så filen blir ett protokoll och inte en generell ventil
    """
    rad_tal, foto_tal = set(), {}
    sokvag = os.path.join(katalog, "rad-tal.txt")
    if os.path.exists(sokvag):
        # ⚠️ KOMMENTARER STRIPPAS, precis som i foto-tal.txt nedan. Fram till
        # 2026-09-17 gjorde de inte det HÄR, och asymmetrin var tyst åt fel
        # håll: en `#`-rad blev ett "kvitterat tal" i mängden i stället för
        # att avvisas. Ofarligt i sig, men det gjorde filen odokumenterbar —
        # och ett råd-tal utan nedskrivet skäl är precis det som listan finns
        # för att göra granskningsbart.
        rad_tal = {r.strip() for r in open(sokvag, encoding="utf-8")
                   if r.strip() and not r.lstrip().startswith("#")}
    sokvag = os.path.join(katalog, "foto-tal.txt")
    if os.path.exists(sokvag):
        for rad in open(sokvag, encoding="utf-8"):
            rad = rad.strip()
            if not rad or rad.startswith("#"):
                continue
            delar = rad.split(None, 2)
            if len(delar) < 3:
                raise SystemExit(
                    f"  [AVBRYT] foto-tal.txt: raden {rad!r} saknar skäl.\n"
                    "  Formen är '<kort> <tal> <vad som räknades på bilden>'. Ett tal\n"
                    "  utan skäl är en ventil, inte ett protokoll."
                )
            foto_tal.setdefault(delar[0], set()).add(delar[1])
    return rad_tal, foto_tal


# ☠️ IMPORTENS "VIKT" ÄR FRAKTVIKTEN (2026-09-27). Spec-blocket som importen
# skriver sätter `Vikt` ur feedkolumnen `Weight (incl. Package) in kg`, alltså
# vikten MED förpackning. Rundorna skrev av raden som varans vikt: 142 av 147
# sidor i B1–B19 och 616 texter i 69 andra rundor, och i 131 av dem stod det
# dessutom i löptexten att varan väger så mycket. Regeln fanns i runbooken och
# följdes ändå inte; den blir en grind här. Samma logik som seo-text-repairs
# sax (lib/seo/fraktvikt.ts), som lagar det som redan är publicerat.
#
# Grinden fäller bara när talet är EXAKT importens och den tyska texten inte
# anger samma tal som produktens vikt (`Gewicht`, `Nettogewicht` …). Ett annat
# tal kan vara varans verkliga vikt, och en mening om paketet är sann.
_TAL = r"(\d+(?:[.,]\d+)?)"
_IMPORTVIKT = re.compile(r"Vikt\s*:?\s*(?:</[^>]+>\s*)*" + _TAL + r"\s*kg")
_PRODUKTVIKT = re.compile(r"\b(?:Netto|Produkt|Eigen|Artikel)?[Gg]ewicht\b"
                          r"(?:<[^>]+>|[^0-9<]){0,40}" + _TAL + r"\s*kg")
_VIKTRAD = re.compile(r"^(?:[✔•·]\s*)?Vikt\s*:\s*" + _TAL + r"\s*kg\.?$")
_VAGER = re.compile(r"\bväger\s+(?:bara\s+|endast\s+|cirka\s+|ca\.?\s+|ungefär\s+|omkring\s+"
                    r"|runt\s+|drygt\s+)?" + _TAL + r"\s*kg")
_PAKET = re.compile(r"paket|förpackning|kartong|fraktvikt", re.I)


def _kg(s):
    return float(s.replace(",", "."))


def fraktvikt_fel(html, kalltext):
    """Rader och meningar i `html` som kallar fraktvikten för varans vikt.

    Returnerar en lista med beskrivningar; tom lista när allt stämmer, när
    källan saknar importens viktrad eller när den tyska texten anger samma
    tal som produktens egen vikt.

    ☠️ En VEVOR-källa (raden `=== vevor-källa`, som `tools/polish-kedja/vevor_kalla.py`
    lägger i kallor.json) är undantagen: där är `Vikt` i specifikationen varans egen
    vikt, och importen lägger ingen fraktvikt bredvid. Utan undantaget fällde grinden
    varje VEVOR-sida (runda-vevor-1), eftersom den tog specifikationens `Vikt` för
    Aosoms viktrad med förpackning och inte hittade någon tysk `Gewicht`."""
    if "=== vevor-källa" in (kalltext or ""):
        return []
    m = _IMPORTVIKT.search(kalltext or "")
    if not m:
        return []
    frakt = _kg(m.group(1))
    lika = lambda x: abs(_kg(x) - frakt) < 0.005
    if any(lika(x) for x in _PRODUKTVIKT.findall(kalltext)):
        return []
    fel = []
    for rad in re.findall(r"<li\b[^>]*>.*?</li>", html, re.S):
        t = " ".join(re.sub(r"<[^>]+>", " ", rad).split())
        r = _VIKTRAD.match(t)
        if r and lika(r.group(1)):
            fel.append(f"spec-raden '{t}' är fraktvikten — skriv 'Fraktvikt:'")
    for rad in re.findall(r"<tr\b[^>]*>.*?</tr>", html, re.S):
        celler = [" ".join(re.sub(r"<[^>]+>", " ", c).split())
                  for c in re.findall(r"<td\b[^>]*>(.*?)</td>", rad, re.S)]
        if len(celler) == 2 and re.fullmatch(r"Vikt\s*:?", celler[0]):
            r = re.fullmatch(_TAL + r"\s*kg\.?", celler[1])
            if r and lika(r.group(1)):
                fel.append(f"tabellraden 'Vikt | {celler[1]}' är fraktvikten — skriv 'Fraktvikt'")
    lop = re.sub(r"<li\b[^>]*>.*?</li>|<tr\b[^>]*>.*?</tr>", " ", html, flags=re.S)
    lop = " ".join(re.sub(r"<[^>]+>", " ", lop).split())
    for v in _VAGER.finditer(lop):
        fore = lop[max(0, v.start() - 40):v.start()]
        if lika(v.group(1)) and not _PAKET.search(fore):
            fel.append(f"'…{lop[max(0, v.start() - 30):v.end()]}' — {v.group(1)} kg är fraktvikten")
    return fel
