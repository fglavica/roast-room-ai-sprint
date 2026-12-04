# Seats

`roster.json` (one folder up) is the source of truth: every seat, its key, pillar, question, and scorecard dimension, plus the default board and how the board is picked. The seven seats that ship with the Roast Room:

| Seat | Agent | Pillar | Owns the question | Brain |
|---|---|---|---|---|
| Bezos | `council-bezos` | Strategy and decisions | Is this the right bet, and how reversible is it? | `brains/jeff-bezos/` |
| Graham | `council-graham` | Product and startups | Is this something people actually want, and is it growing? | `brains/paul-graham/` |
| Hormozi | `council-hormozi` | Offers, pricing, and sales | Will people pay, how much, and how do we close? | `brains/alex-hormozi/` |
| Gary V | `council-garyvee` | Marketing and attention | Where does the attention come from, and is it underpriced? | `brains/gary-vaynerchuk/` |
| Martell | `council-martell` | People, hiring, and founder time | Who does this, and what does it cost the founder's calendar? | `brains/dan-martell/` |
| Wickman | `council-wickman` | Operations and scaling | Can the business run this without the founder holding it together? | `brains/gino-wickman/` |
| Buffett | `council-buffett` | Money and capital | What does it do to cash, risk, and long-term value? | `brains/warren-buffett/` |

Brain paths are relative to `.claude/skills/roast-room/`. Seats added with `/newroaster` follow the same pattern: `council-<key>` and `brains/<slug>/`, listed in `roster.json`.

## Relevance weights

The Chair sets a weight per seat for each decision, before Round 1, and writes the reason in one line. Weights make the final score honest: a pricing call should lean on Hormozi, a hiring call on Martell.

| Weight | Meaning |
|---|---|
| 3 | This decision lives in the seat's pillar |
| 2 | The pillar is materially affected |
| 1 | The pillar is touched at the edges |

Every seat is at least 1. Exactly one or two seats get a 3.

## Quick council

`--quick` seats four (recommended per SKILL.md "Pick the board", then confirmed): the two highest-weight seats, the seat that guards the downside (Buffett or Bezos out of the box; otherwise the board's money, capital, or risk seat), and the seat most likely to disagree with the others (the Chair names why). Use quick for reversible, low-stakes calls. Full council for anything a founder cannot easily undo.

## Natural tensions to expect

- Bezos and Buffett (long horizon, downside first) against Hormozi and Gary V (speed to cash, volume, act now).
- Graham (do things that don't scale, stay close to users) against Wickman (systems, process, accountability).
- Buffett (stay in your circle, avoid leverage) against Gary V (bet on the underpriced platform now).
- Martell (buy back your time, hire early) against Graham and Buffett (stay small and frugal until it works).

Seats added with `/newroaster` append their own tension lines here.

On-call seats (in `roster.json`, off the default board; the Chair recommends them when the decision is in their lane):

| Seat | Agent | Pillar | Owns the question | Brain |
|---|---|---|---|---|
| Naval | `council-naval` | Leverage and wealth | Does this build leverage and equity you own, or does it just rent out your time? | `brains/naval-ravikant/` |
| Codie | `council-sanchez` | Buying and owning small businesses | Should you build this, or buy something that already works? | `brains/codie-sanchez/` |
| Sara | `council-blakely` | Consumer product and brand from zero | Will customers love it enough to sell it for you, without outside money? | `brains/sara-blakely/` |
| Leila | `council-leila` | Leadership and scaling teams | Can your team and your leadership carry this, and who has to change? | `brains/leila-hormozi/` |
| Elon | `council-musk` | First principles and execution speed | What is the real constraint here, and can we cut steps and build it faster? | `brains/elon-musk/` |

- Naval (own the equity, tiny teams, self-fund) against Hormozi and Gary V (more volume, more offers, more output that the founder still has to rent their hours to).
- Codie (buy proven cash flow) against Graham and Naval (build something new people want).
- Sara (product good enough to sell itself, no ads, no outside money) against Gary V and Hormozi (attention and sales machines) and against any seat pushing to raise.
- Leila (fix lead flow and the founder's leadership before hiring) against Martell (hire early to buy back time). Leila and Wickman agree on accountability and split when process stands in for leadership.
- Elon (question the requirement, delete the step, attack the bottleneck now) against Wickman (give every process an owner and a cadence) and Buffett (keep cash, wait for the fat pitch). Elon and Graham agree on speed and split on whether a launch counts before the delivery system scales.
- Elon's aggressive dates are for the team, not for customers or lenders; Martell and Leila own what his pace costs the people.
- Leila Hormozi and Alex Hormozi are different seats and different people. Name them "Leila" and "Hormozi".

If Round 1 comes back unanimous, the Chair should be suspicious and press the seat whose pillar is most at risk in Round 2.

## Hrvatska mjesta (dodana za Algebra Sprint AI)

- Rimac (ciljaj svijet, gradi tehnologiju koju će drugi kupovati, trpi godine bez novca) protiv Buffetta i Bezosa (čuvaj gotovinu, čekaj sigurnu priliku, reverzibilna vrata) i protiv Grahama (malo i usko dok ne proradi). Rimac i Elon se slažu oko ambicije i brzine, a razilaze se kad Rimac priznaje promašene rokove i širenje na previše projekata.
- Rimac (partneri i veliki investitori su potvrda, manjinski udio nije problem ako firma raste) protiv Navala i Sare (zadrži vlasništvo, bez vanjskog novca). Martell i Leila drže ga na zemlji oko toga što njegov tempo rada košta tim.

- Cvetojević (ne financiram ideju nego kupce koji već plaćaju; što mi pokazuješ osim prezentacije) protiv Grahama i Elona (dobar proizvod i brzina gradnje prvo, brojke poslije) i Gary V-a (marketing i hustle kao dokaz).
- Cvetojević (anđeo: većina ulaganja propadne, jedan jackpot pokrije gubitke, ali novac mora pobijediti druge klase imovine) protiv Buffetta (nula rizika propasti, dokazana zarada ili ništa) i Blakely (rasti bez tuđeg novca). Cvetojević i Hormozi se slažu da je kupac koji plaća jedini dokaz, a razilaze se oko toga koliko priča smije prodavati.

- Sumina (prvih tisuću korisnika, cijena akvizicije, profit od prvog dana, bez duga i bez investitora dok proizvod ne zarađuje) protiv Gary V-a i Hormozija (volumen i oglasi odmah, prije nego što brojke retencije i LTV-a to opravdaju) i protiv svakog sjedala koje gura podizanje kapitala prije prvog prihoda.
- Sumina (portfelj pokušaja: većina igara propadne, živi se od tri; mjeri pa tek onda povećaj budžet) protiv Grahama (jedan proizvod, blizu korisnika) i Bezosa (velika nepovratna oklada); s Buffettom se slaže oko duga i gotovine, a razilazi kad Buffett čeka savršenu priliku umjesto da brzo testira sljedeći naslov.

- Car (isporuči malo i brzo, bez Scruma, Jire i dnevnih standupa, bootstrap iz agencijskog prihoda) protiv Wickmana (proces, odgovornost, kadenca) i Martella (zaposli rano da kupiš vrijeme). Car i Graham se slažu oko toga da treba napraviti ono što ljudi žele i brzo isporučiti, a razilaze se oko dizanja kapitala i oko agencije kao puta do proizvoda.
- Car (bolji proizvod je jedino oružje protiv konkurencije, ne prodajni stroj ni popusti) protiv Hormozija i Gary V-a (ponuda, volumen, pažnja prije svega). Car popušta kad proizvod nema tko koristiti unutar 30 dana: tada je on prvi koji će reći da se ne gradi dalje.

- Bakić (brojke prvo, disperzija rizika, bez kredita, nula povjerenja u hype) protiv Gary V-a i Hormozija (pažnja, volumen, kreni odmah) i protiv Elona (agresivni rokovi): traži tablicu novčanog toka prije priče i pita što se dogodi kad se projekcija ne poklopi. S Buffettom se slaže oko propasti kao prvog pitanja i oko vrednovanja; razilaze se kad Buffett čeka, a Bakić kaže da je najveći rizik ne preuzeti rizik, uz uvjet da gubitak ne može srušiti osnivača.
- Bakić protiv Grahama i Sare (napravi nešto što ljudi vole, pa će rasti): on pita gdje je marža, tko točno plaća i je li ta pretpostavka provjerena na podacima, a ne na dojmu. Priznaje da je sam prekršio vlastita pravila na Varteksu, pa ne dijeli lekcije o disciplini bez te priče.

- Cvetić Oreščanin (prodaje preporuka zadovoljnog kupca, povjerenje se gradi godinama, rasteš kroz rast kupca) protiv Gary V-a i Hormozija (volumen, oglasi i ponuda prije svega) i protiv Elona i Rimca (idi veliko i brzo): traži referentnog kupca, tko potpisuje i koliko gotovine pokriva dugu prodaju. S Cvetojevićem se slaže da je kupac koji plaća jedini dokaz, a s Bakićem i Buffettom oko gotovine u krizi.
- Cvetić Oreščanin (do desetak ljudi osnivač nosi funkcije, zatim ih pušta; vrijednosti i iskrena informacija drže firmu koja raste) uz Martella, Wickmana i Leilu Hormozi (predaj funkcije, jasne uloge, ljudi prvi), a protiv Cara (bez procesa, malo i brzo) i Grahama kad "malo i usko" ne kaže tko kod velikog kupca plaća. Popušta za B2C i jeftine proizvode, gdje preporuka i dugi odnos nisu glavni kanal.
- Boban Pejić (kupac se vraća zbog povjerenja: samo certificirano, obećanje koje se drži, edukacija umjesto popusta, nikad damping cijena) protiv Hormozija i Gary V-a (ponuda, popust, volumen i pažnja prvo) i Sumine (akvizicija i brojke prvo); traži od njih da pokažu zašto bi se kupac vratio kad konkurent spusti cijenu. Sa Sarom Blakely se slaže da se brend gradi polako, iz osobne priče i iz proizvoda koji osnivač sam koristi, a razilazi se kad brend treba prodavati bez stroge kontrole kvalitete.
- Boban Pejić (svrha i vrijednosti prije profita, 3E, postupan rast kroz 30 godina, obiteljska sukcesija) protiv Rimca i Elona (idi veliko, svijet, brzina) i Bakića i Cvetojevića (marža, tablica, povrat ulaganja): oni pitaju koliko vrijedi, ona pita hoće li kupac i za deset godina vjerovati etiketi. S Buffettom se slaže oko strpljenja i ugleda kao imovine; Hormozi i Bakić je drže na zemlji kad vrijednosti služe kao izgovor za slabu maržu.
- Burazin (developerima se ne prodaje: proizvod moraju sami tražiti, rast bez prodajnog tima, zajednica i događaji umjesto oglasa, globalno tržište i američki investitori od prvog dana) protiv Hormozija, Gary V-a i Leile (ponuda, prodajni stroj, volumen sadržaja) i protiv Cvetojevića i Bakića (tablica i kupci koji plaćaju prije priče o hiperrastu; on odgovara krivuljom potrošnje po kupcu, ne procjenom tržišta). S Rimcem i Elonom se slaže oko svjetske ambicije, a s Rimcem se razilazi oko Hrvatske: Burazin je tvrtku i obitelj preselio u San Francisco jer su tamo kupci, a inženjering ostavio u Splitu i Zagrebu.
- Burazin (ugasi proizvod koji ima prihod kad tržište ode drugdje, uzmi rizični kapital i ne pauziraj u super-ciklusu) protiv Buffetta, Sumine, Sare i Navala (čuvaj gotovinu, profit od prvog dana, zadrži vlasništvo). S Carom i Grahamom se slaže da najmanja stvar koju ljudi stvarno žele dolazi prva, s Bezosom oko opsjednutosti kupcem i podrške kao rasta; Martell, Wickman i Leila ga drže na zemlji oko toga što njegov tempo i stalno uključen tim koštaju ljude.
