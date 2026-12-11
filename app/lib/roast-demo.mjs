// Demo mode for the opravd.ai loop: used when there is no API key and no `claude` CLI
// (or ROAST_RUNNER=demo). Procedural, not canned: it reads the founder's idea (segment, problem,
// price, status quo), detects the stage, and builds assumptions, questions, grading, the test and
// the evaluation from the knowledge base (app/lib/knowledge.mjs), so two ideas give two different
// roasts and every item carries the rule ids it rests on. Deterministic, so the UI demos offline.
import * as K from "./knowledge.mjs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const delay = () => sleep(500 + Math.floor(Math.random() * 400));
const isShowcase = (idea = "") => /^\s*doka[žz]i\b|doka[žz]i\s*:|opravd\.?ai|roast ?room/i.test(idea);
const en = (lang) => String(lang || "hr").toLowerCase() === "en";
const cut = (s, n) => { const t = String(s || "").replace(/\s+/g, " ").trim(); return t.length <= n ? t : t.slice(0, n - 1).replace(/\s+\S*$/, "") + "…"; };
const lc1 = (s) => (s ? s[0].toLowerCase() + s.slice(1) : s);
const titleOf = (s, fallback) => { const t = String(s || "").trim(); if (!t) return fallback; if (t.length <= 60) return t; const c = t.slice(0, 60); return c.slice(0, c.lastIndexOf(" ") > 30 ? c.lastIndexOf(" ") : 60).replace(/[,;:.!?]$/, "") + "…"; };

const DEFAULT_BOARD = ["bezos", "graham", "hormozi", "garyvee", "martell", "wickman", "buffett"];
const boardOf = (board) => (Array.isArray(board) && board.length ? board.map(String) : DEFAULT_BOARD);
const SEAT_BY_MODULE = { M1: "graham", M2: "bezos", M3: "graham", M4: "wickman", M5: "hormozi", M6: "blakely", M7: "blakely", M8: "garyvee", M9: "buffett", M10: "martell", M11: "bezos", M12: "graham" };
const seatFor = (module, seats, i) => (seats.includes(SEAT_BY_MODULE[module]) ? SEAT_BY_MODULE[module] : seats[i % seats.length] || null);

const withRisk = (list) => list
  .map((a) => ({ ...a, risk: a.impact * a.uncertainty }))
  .sort((x, y) => y.risk - x.risk)
  .map((a, i) => ({ ...a, id: `a${i + 1}` }));

// ------------------------------------------------------------------ reading the idea
const GROUP_HR = /\b(studenti(?:ce)?|studenata|učenici|srednjoškolci|brucoši|roditelji|mame|bake|turisti|poduzetnici|obrtnici|tvrtke|kafići|restorani|vlasnici [a-zčćšžđ]+|freelanceri|programeri|developeri|liječnici|pacijenti|sportaši|teretane|nastavnici|profesori|mladi|umirovljenici|stanari|podstanari|kuharice|kuhari|dostavljači|vozači|putnici|mali poduzetnici|startupi|agencije|frizeri|saloni|ordinacije|stomatolozi|veterinari|vlasnici pasa|vlasnici kućnih ljubimaca|biciklisti|planinari|glazbenici|fotografi|dizajneri|škole|vrtići|fakulteti|udruge|klubovi|trgovine|OPG-ovi|poljoprivrednici|ribari|iznajmljivači|hosteli|hoteli|knjižnice)\b/i;
const GROUP_EN = /\b(students|parents|owners|teams|freelancers|developers|doctors|patients|teachers|tenants|landlords|expats|travel+ers|runners|gym owners|cafes|restaurants|small businesses|smes|agencies|startups|founders|nurses|farmers|hosts|shops|retailers|clinics|schools|kids|families|commuters|cyclists|musicians|photographers|designers)\b/i;
const PAIN_HR = /\b(teško|ne mogu|nemaju|nema|muče se|gube|troše|jedu loše|plaćaju previše|ne nalaze|ne znaju|propuštaju|čekaju|zaboravljaju|trebaju|žele|traže|ne stižu|bore se|ne uspijevaju|rijetko|često|preskupo|sporo)\b/i;
const PAIN_EN = /\b(struggle|can't|cannot|don't|do not|have no|lack|waste|lose|pay too much|need|want|find it hard|rarely|often|overpay|wait)\b/i;
const SOLUTION = /napravio bih|napravila bih|napravili bismo|platform|aplikacij|alat|servis|uslug|rješenj|\bja bih\b|mi bismo|would build|an app|a platform|a service|a tool|we would|i would|marketplace|web alat|chatbot/i;

const REL = /\b(koji|koje|koja|koju|kojima|kojoj|who|that|which)\s*$/i;
/** The first pain verb that is not the verb of a relative clause ("studenti koji nemaju X-icu" keeps "nemaju" in the segment). */
function painOf(s) {
  for (const re of [PAIN_HR, PAIN_EN]) {
    const g = new RegExp(re.source, "gi");
    let m;
    while ((m = g.exec(s))) { if (!REL.test(s.slice(Math.max(0, m.index - 12), m.index))) return { 0: m[0], index: m.index }; }
  }
  return null;
}
export function extract(idea = "", lang = "hr") {
  const E = en(lang);
  const text = String(idea).replace(/\s+/g, " ").trim();
  const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  const first = sentences[0] || text;
  const g = first.match(E ? GROUP_EN : GROUP_HR) || text.match(E ? GROUP_EN : GROUP_HR) || first.match(E ? GROUP_HR : GROUP_EN);
  const src = g && first.includes(g[0]) ? first : (g ? sentences.find((s) => s.includes(g[0])) || first : first);
  const pain = painOf(src);
  let segment, problem;
  if (g) {
    const from = src.indexOf(g[0]);
    const to = pain && pain.index > from ? pain.index : -1;
    segment = (to > 0 ? src.slice(from, to) : src.slice(from)).replace(/[,.;:]+\s*$/, "").trim();
    if (segment.split(" ").length > 12) segment = segment.split(" ").slice(0, 12).join(" ");
    problem = to > 0 ? src.slice(to).replace(/[.!?]+$/, "").trim() : "";
  } else {
    const words = first.split(" ");
    const idx = pain ? first.slice(0, pain.index).split(" ").length - 1 : -1;
    segment = (idx > 0 ? words.slice(0, Math.min(idx, 8)) : words.slice(0, 6)).join(" ").replace(/[,.;:]+$/, "");
    problem = pain ? first.slice(pain.index).replace(/[.!?]+$/, "").trim() : "";
  }
  if (!problem) { const s2 = sentences.find((s) => painOf(s) && s !== src); if (s2) { const p2 = painOf(s2); problem = s2.slice(p2.index).replace(/[.!?]+$/, "").trim(); } }
  const solutionS = sentences.find((s) => SOLUTION.test(s)) || "";
  const price = (text.match(/(\d+(?:[.,]\d+)?)\s*(€|eur[ao]?|kn|\$|usd)(\s*(?:mjesečno|tjedno|godišnje|po [a-zčćšžđ]+|\/mj|per [a-z]+|a month|\/mo|a year))?/i) || text.match(/€\s*\d+(?:[.,]\d+)?/) || [""])[0].trim();
  const todayM = text.match(/\b(danas|trenutno|sada|sad|currently|today|right now)\b\s*([^.!?]{8,120})/i);
  const today = todayM ? todayM[2].replace(/^(ga|ih|to|je|se)\s+/, "").trim() : "";
  return { segment: lc1(cut(segment, 70)), problem: cut(problem, 90), solution: cut(solutionS, 110), price, today: cut(today, 90), stage: K.detectStage(text), payer: K.detectPayer(text) };
}

// ------------------------------------------------------------------ step 0: up to three questions before the panel
// Asks only about what the idea text does not say: who exactly, what they do today, who pays,
// and what the founder has already done. Options are built from the extracted segment.
const GENERIC_SEG = /^(ljudi|korisnici|svi|svatko|netko|people|users|everyone|anyone|an app|aplikacija|platforma|alat|servis|web|a platform|a tool|a service|app)\b/i;
const FOUNDER_DID = /(razgovarao|razgovarala|razgovarali|pitao|pitala|pitali|testirao|testirala|testirali|probali|napravio|napravila|napravili|prodao|prodala|prodali) (sam|smo)|talked to|spoke to|we tested|i tested|i built|we built|we sold|i sold|platili su nam|platio nam|paid us/i;
const up1 = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
export async function clarify({ idea, lang }) {
  await delay();
  const E = en(lang);
  const x = extract(idea, lang);
  const dk = E ? "I don't know yet" : "Ne znam još";
  const seg = x.segment && !GENERIC_SEG.test(x.segment) ? x.segment : "";
  const broad = seg && seg.split(" ").length <= 2;
  const qs = [];
  if (!seg) qs.push({
    field: "customer",
    q: E ? "Who exactly has this problem? Describe them by what they do, not who they are." : "Tko točno ima ovaj problem? Opiši ih po tome što rade, ne tko su.",
    why: E ? "The board reads a customer defined by behaviour, not a demographic." : "Panel čita kupca po ponašanju, ne po demografiji.",
    options: E ? ["Individuals, for themselves", "Small businesses or tradespeople", "Institutions: a faculty, a city, a school", dk] : ["Pojedinci, za sebe", "Male firme ili obrtnici", "Institucije: fakultet, grad, škola", dk],
  });
  else if (broad) qs.push({
    field: "customer",
    q: E ? `Which ${seg} exactly? Who feels it most?` : `Koji ${seg} točno? Tko to osjeti najjače?`,
    why: E ? "A narrow first customer makes the riskiest assumption testable." : "Uski prvi kupac čini najrizičniju pretpostavku provjerljivom.",
    options: E ? [`All ${seg}`, `${up1(seg)} in one city or one place`, `${up1(seg)} who already spend money or time on this`, dk] : [`Svi ${seg}`, `${up1(seg)} u jednom gradu ili na jednom mjestu`, `${up1(seg)} koji već danas troše novac ili vrijeme na ovo`, dk],
  });
  if (!x.today) qs.push({
    field: "today",
    q: E ? `What do ${cut(seg, 45) || "these people"} do about it today?` : `Što ${cut(seg, 45) || "ti ljudi"} danas rade kad se to dogodi?`,
    why: E ? "The status quo is the real competitor." : "Status quo je pravi konkurent.",
    options: E ? ["Nothing, they put up with it", "They improvise or do it by hand", "They pay someone or use another tool", dk] : ["Ništa, trpe to", "Improviziraju ili rade ručno", "Plaćaju nekome ili koriste drugi alat", dk],
  });
  if (!x.price && x.payer === "unknown") qs.push({
    field: "pay",
    q: E ? "Who pays? Not who uses it, who takes out the card." : "Tko plaća? Ne tko koristi, nego tko izvadi karticu.",
    why: E ? "Who pays decides the test and the channel." : "Tko plaća odlučuje test i kanal.",
    options: E ? ["The user, themselves", "A company or institution, for the user", "Someone else: an advertiser, a partner", dk] : ["Korisnik, sam", "Firma ili institucija umjesto korisnika", "Netko treći: oglašivač, partner", dk],
  });
  if (!FOUNDER_DID.test(idea)) qs.push({
    field: "done",
    q: E ? "What have you already done with this idea?" : "Što si s ovom idejom već napravio?",
    why: E ? "Tells the board which rung of the evidence ladder you stand on." : "Panelu kaže na kojoj si prečki ljestvice dokaza.",
    options: E ? ["Nothing beyond thinking about it", "Asked friends or family", "Talked to a few real potential customers", "Someone already paid or booked"] : ["Ništa osim razmišljanja", "Pitao prijatelje ili obitelj", "Razgovarao s nekoliko stvarnih potencijalnih kupaca", "Netko je već platio ili rezervirao"],
  });
  return { questions: qs.slice(0, 3).map((q, i) => ({ id: `c${i + 1}`, ...q })) };
}

// ------------------------------------------------------------------ step 1: assumptions from the M1.R1 categories
const UNC = { idea: [5, 4, 4, 4, 5, 3, 3], validating: [3, 3, 3, 4, 4, 3, 3], selling: [2, 2, 3, 3, 2, 3, 2] };

export async function assumptions({ idea, lang }) {
  await delay();
  if (isShowcase(idea)) return showcaseAssumptions();
  const E = en(lang);
  const x = extract(idea, lang);
  const u = UNC[x.stage] || UNC.idea;
  const seg = x.segment || (E ? "the people in the idea" : "ljudi iz ideje");
  const prob = x.problem || (E ? "have the problem the idea describes" : "imaju problem koji ideja opisuje");
  const payerLine = x.payer === "third_party";
  const list = E ? [
    { text: `"${seg}" ${prob} often enough, and at a cost in hours or euros, that they already try to solve it themselves.`, type: "problem", impact: 5, uncertainty: u[0], why: "Money follows pain. No frequency and no cost means no reason to pay (M0.2).", rules: ["M1.R5", "M0.2"] },
    { text: `The first customer is a narrow group inside "${seg}" that you can describe by what they did in the last 3 months, not by demographics.`, type: "customer", impact: 4, uncertainty: u[1], why: "\"For everyone\" means for no one. A vague customer makes every test vague (M2.R1).", rules: ["M2.R2", "M2.R1"] },
    { text: `${x.today ? `Today's way ("${x.today}")` : "Today's workaround (a spreadsheet, a WhatsApp group, asking someone, or doing nothing)"} is bad enough that switching is worth the effort.`, type: "other", impact: 4, uncertainty: u[2], why: "The biggest competitor is the status quo. Switching must be worth more than staying put (M0.3).", rules: ["M0.3", "M6.R6"] },
    { text: `A solved problem is worth measurably more to "${seg}" than ${x.price ? `the ${x.price} you plan to charge` : "whatever you would charge"}: time, money or risk they themselves admit to.`, type: "pay", impact: 4, uncertainty: u[3], why: "Value is in the eye of the buyer, not the founder (M9.R1).", rules: ["M9.R1", "M9.R4"] },
    { text: `${payerLine ? "Someone other than the user (a parent, an employer, an institution)" : `"${seg}"`} will pay ${x.price ? x.price : "with money, not with a compliment"}: a deposit, a pre-order or a first invoice, not just saying they would.`, type: "pay", impact: 5, uncertainty: u[4], why: "Compliments are free, commitment is evidence, payment is proof (M5.R1).", rules: payerLine ? ["M2.R5", "M5.R1", "M5.R4"] : ["M5.R1", "M5.R4", "M9.R5"] },
    { text: `You can reach the first 10 "${seg}" this month through a place where they already gather, without paid ads.`, type: "channel", impact: 4, uncertainty: u[5], why: "Access is the forgotten ICP filter (M2.R3). Borrow trust before you buy attention (M8.R4).", rules: ["M2.R3", "M8.R4"] },
    { text: `The smallest version ${x.solution ? `("${cut(x.solution, 60)}")` : "of the solution"} can be delivered by hand within a week, before anything is built.`, type: "feasibility", impact: 3, uncertainty: u[6], why: "Build mode feels like progress. Sell mode tells you if it is (M0.5).", rules: ["M0.5", "M4.R8"] },
  ] : [
    { text: `„${seg}” ${prob} dovoljno često i uz trošak u satima ili eurima da to već sami pokušavaju riješiti.`, type: "problem", impact: 5, uncertainty: u[0], why: "Novac prati bol. Bez učestalosti i troška nema razloga za plaćanje (M0.2).", rules: ["M1.R5", "M0.2"] },
    { text: `Prvi kupac je uska skupina unutar „${seg}” koju možeš opisati onim što su napravili u zadnja 3 mjeseca, a ne demografijom.`, type: "customer", impact: 4, uncertainty: u[1], why: "„Za sve” znači ni za koga. Nejasan kupac čini svaki test nejasnim (M2.R1).", rules: ["M2.R2", "M2.R1"] },
    { text: `${x.today ? `Današnji način („${x.today}”)` : "Današnja improvizacija (tablica, WhatsApp grupa, pitati poznanika ili ne raditi ništa)"} je dovoljno loš da se isplati prijeći na nešto novo.`, type: "other", impact: 4, uncertainty: u[2], why: "Najveći konkurent je status quo. Prelazak mora vrijediti više od ostanka (M0.3).", rules: ["M0.3", "M6.R6"] },
    { text: `Riješen problem vrijedi „${seg}” mjerljivo više od ${x.price ? `${x.price} koliko planiraš naplatiti` : "onoga što bi naplatio"}: ušteda vremena, novca ili rizika koju sami priznaju.`, type: "pay", impact: 4, uncertainty: u[3], why: "Vrijednost određuje kupac, ne osnivač (M9.R1).", rules: ["M9.R1", "M9.R4"] },
    { text: `${payerLine ? "Netko tko nije korisnik (roditelj, poslodavac, ustanova)" : `„${seg}”`} će platiti ${x.price ? x.price : "novcem, a ne pohvalom"}: polog, prednarudžbu ili prvi račun, a ne samo reći da bi.`, type: "pay", impact: 5, uncertainty: u[4], why: "Komplimenti su besplatni, obveza je dokaz, plaćanje je potvrda (M5.R1).", rules: payerLine ? ["M2.R5", "M5.R1", "M5.R4"] : ["M5.R1", "M5.R4", "M9.R5"] },
    { text: `Do prvih 10 „${seg}” možeš doći ovaj mjesec kroz mjesto gdje se već okupljaju, bez plaćenih oglasa.`, type: "channel", impact: 4, uncertainty: u[5], why: "Pristup je zaboravljeni filter ICP-a (M2.R3). Posudi povjerenje prije nego što kupuješ pažnju (M8.R4).", rules: ["M2.R3", "M8.R4"] },
    { text: `Najmanju verziju ${x.solution ? `(„${cut(x.solution, 60)}”)` : "rješenja"} možeš isporučiti ručno u tjedan dana, prije ikakve gradnje.`, type: "feasibility", impact: 3, uncertainty: u[6], why: "Gradnja se osjeća kao napredak. Prodaja pokazuje je li (M0.5).", rules: ["M0.5", "M4.R8"] },
  ];
  const picked = (payerLine ? list.filter((a) => !(a.type === "pay" && a.rules[0] === "M9.R1")) : list).map((a) => ({ ...a, module: K.moduleOf(a.rules[0]) }));
  return {
    title: titleOf(x.segment && x.problem ? `${x.segment[0].toUpperCase() + x.segment.slice(1)}: ${x.problem}` : idea, E ? "Your idea" : "Tvoja ideja"),
    oneLiner: E ? `Idea under test: ${cut(idea, 140)}` : `Ideja koju provjeravamo: ${cut(idea, 140)}`,
    customer: E ? `"${seg}", narrowed to those who ${prob} and did something about it in the last 3 months.` : `„${seg}”, suženo na one koji ${prob} i koji su u zadnja 3 mjeseca nešto poduzeli oko toga.`,
    stage: x.stage, payer: x.payer,
    assumptions: withRisk(picked),
  };
}

function showcaseAssumptions() {
  return {
    title: "opravd.ai: provjera ideje prije ulaganja",
    oneLiner: "AI rastavlja ideju na pretpostavke i ne pušta dalje dok student ne donese dokaze od stvarnih kupaca.",
    customer: "Studenti i mladi do 30 u Hrvatskoj s konkretnom idejom, koji još nisu uložili puno vremena ni novca.",
    stage: "idea", payer: "third_party",
    assumptions: withRisk([
      { text: "Studenti će stvarno izaći i napraviti test (npr. 5 razgovora) kad im alat to zada, umjesto da odustanu na zaključanom koraku.", type: "customer", impact: 5, uncertainty: 5, why: "Cijela petlja ovisi o tome da netko donese dokaz. Bez toga je opravd.ai još jedan chatbot.", rules: ["M3.R8", "M0.5"], module: "M3" },
      { text: "Netko će za ovo platiti: fakulteti ili studentski programi licencu, ili studenti pretplatu od oko 5 € mjesečno.", type: "pay", impact: 5, uncertainty: 4, why: "Ni jedan razgovor o plaćanju još nije obavljen.", rules: ["M5.R1", "M2.R5", "M9.R5"], module: "M5" },
      { text: "Studenti s idejom žele kritičku provjeru prije gradnje, a ne samo potvrdu da je ideja dobra.", type: "problem", impact: 5, uncertainty: 4, why: "Ako većina traži potvrdu, proizvod koji 'roasta' neće se koristiti.", rules: ["M1.R5", "M0.2"], module: "M1" },
      { text: "Studenti danas ideju provjeravaju uglavnom kod prijatelja i obitelji, a ne kod nepoznatih kupaca.", type: "customer", impact: 4, uncertainty: 3, why: "To je problem koji rješavamo. Imamo samo anegdote, ne podatke.", rules: ["M3.R2", "M0.3"], module: "M3" },
      { text: "Do studenata s idejom dolazimo kroz kolegije iz poduzetništva, studentske inkubatore i fakultetske Discord servere.", type: "channel", impact: 4, uncertainty: 3, why: "Kanal još nije testiran ni jednom objavom.", rules: ["M2.R3", "M8.R4"], module: "M2" },
      { text: "AI može pouzdano rastaviti ideju na pretpostavke i označiti dokaze (podatak, AI procjena, dokaz) bez izmišljanja tržišnih brojki.", type: "feasibility", impact: 4, uncertainty: 3, why: "Brief izazova to izričito traži. Treba provjeriti na stvarnim idejama.", rules: ["M12.R1", "M12.R3"], module: "M12" },
      { text: "Studenti žele raditi na hrvatskom i ne traže alat na engleskom.", type: "other", impact: 3, uncertainty: 2, why: "Jezik mijenja cijeli dizajn testa i skripte.", rules: ["M2.R2"], module: "M2" },
    ]),
  };
}

// ------------------------------------------------------------------ step 2: questions from the bank, personalised
// Croatian versions of the bank items the demo draws from (the joke keeps its meaning, §16.8).
const HR = {
  "Q-M1-01": { q: "Napiši JEDNU pretpostavku koja, ako je kriva, ubija tvoj startup. Koliko dokaza za nju imaš upravo sad?", roast: "Najrizičnija pretpostavka ti je „možemo li to napraviti”? Čestitam, riješio si jedino u što nitko nije sumnjao.", lesson: "Rangiraj pretpostavke po važnosti-ako-je-kriva × dokazima. Prvo testiraj važnu s malo dokaza." },
  "Q-M1-02": { q: "Dovrši rečenicu: „Naš kupac nam plaća jer mu pomažemo riješiti ___, što mu vrijedi otprilike ___ € ili ___ sati.”", roast: "„Štedi vrijeme.” I drijemanje štedi vrijeme. Koliko vremena, kome, koliko eura?", lesson: "Novac prati bol. Izmjeri bol prije nego što uopće razmišljaš o cijeni." },
  "Q-M2-01": { q: "Opiši prvog kupca kroz PONAŠANJE koje je napravio u zadnjih 3 do 6 mjeseci, a ne kroz dob, zanimanje ili „studenti”.", roast: "To je pola grada. Nisi odabrao kupca, opisao si popis stanovništva.", lesson: "Kriterije piši kao ponašanje: „napravio X u zadnja 3 mjeseca”. Uska prva skupina, pa širi." },
  "Q-M2-04": { q: "Možeš li ovaj mjesec doći do 10 ljudi iz te skupine? Kroz koga točno, imenom?", roast: "Savršen segment, nula pristupa. Kao da imaš idealan spoj odabran, a nemaš broj telefona.", lesson: "Pristup je zaboravljeni filter. Ako znaš troje ljudi u segmentu, kreni od njih.", eval: { good: ["imenovana zajednica, udruga ili osoba", "konkretan put do 10 ljudi ovaj mjesec"], bad: ["samo oglasi", "ne znam kako", "„društvene mreže” općenito"] } },
  "Q-M3-01": { q: "Koliko si ljudi iz te skupine (ne prijatelja, obitelji ni suosnivača) intervjuirao o problemu u zadnjih 60 dana? Broj.", roast: "Nula razgovora i gotov MVP. Hrabro: prvo sagradi odgovor, pa saznaj koje je bilo pitanje.", lesson: "Napravi 10 do 12 razgovora s ljudima koji su to radili u zadnjih 3 do 6 mjeseci.", eval: { good: ["konkretan broj", "nepoznati ljudi iz ciljane skupine"], bad: ["nula", "prijatelji i obitelj", "„pričao sam s puno ljudi”"] } },
  "Q-M3-03": { q: "Opiši zadnji razgovor s potencijalnim kupcem. Što je NAPRAVIO kad se problem zadnji put dogodio i koliko ga to košta?", roast: "Izašao si s komplimentom i bez ijedne činjenice. To nije bio intervju, to je bilo druženje s fanom.", lesson: "Iz svakog razgovora izađi znajući njihov današnji proces, njegov trošak i tko je vlasnik problema." },
  "Q-M4-03": { q: "Najveće što si dosad naučio, u obliku: „[Skupina] se muči s [problem] kad [situacija] jer [razlog]”, plus koliko ljudi to potvrđuje.", roast: "„Korisnici žele bolje iskustvo.” Revolucionarno. Zovite Nobelov odbor.", lesson: "Učenje je konkretno, sljedivo i bez tvog rješenja u sebi." },
  "Q-M4-04": { q: "Koji je tvoj sljedeći test, tko ga vodi, do kada, i koji bi rezultat promijenio tvoj plan?", roast: "Tvoj „sljedeći test” je lansiranje cijelog proizvoda. To nije test, to je bacanje novčića s tvojom ušteđevinom.", lesson: "Najmanji test koji smanjuje glavnu nesigurnost, plus vlasnik, datum i dokaz koji bi promijenio odluku." },
  "Q-M5-01": { q: "Koji je NAJJAČI dokaz potražnje koji danas imaš? Konkretno: tko, kad, i što je ta osoba dala (vrijeme, pristup, novac)?", roast: "Tvoj slajd o trakciji je screenshot ljudi koji pišu „super ideja 🔥”. Komplimenti ne plaćaju račune.", lesson: "Penji se ljestvama: kompliment → vrijeme → pristup → novac. Traži najmanju stvarnu obvezu.", eval: { good: ["imenovana osoba i datum", "dala je vrijeme, pristup ili novac"], bad: ["pohvale", "anketa", "„rekli su da bi”"] } },
  "Q-M5-04": { q: "Koju JEDNU obvezu ćeš tražiti u sljedećih 7 dana, od koga (ime) i što ta osoba time daje?", roast: "Tvoj veliki zahtjev je „feedback”. Dat će ti ga. Besplatno. Zauvijek.", lesson: "Traži najmanju smislenu obvezu: dovoljno veliku da nešto znači, dovoljno malu da kažu da." },
  "Q-M6-01": { q: "Tvoj startup u JEDNOJ rečenici, kako bi je rekao nepoznatoj osobi na autobusnoj stanici.", roast: "Nepoznata osoba je to čula i sad misli da prodaješ e-cigarete.", lesson: "Ako moraju razmišljati, izgubio si. Tko + jedan ishod, običnim riječima." },
  "Q-M6-02": { q: "Tko je tvoj najveći konkurent? Što tvoj kupac DANAS radi umjesto tebe: tablica, WhatsApp, netko iz obitelji, ništa?", roast: "„Nemamo konkurenciju” znači ili nema tržišta ili nema istraživanja. Odaberi što ćeš objasniti investitorima.", lesson: "Pravi konkurent je status quo. Promjena mora vrijediti više od ostanka.", eval: { good: ["imenovan status quo (tablica, WhatsApp, ništa)", "što kupac danas radi"], bad: ["nemamo konkurenciju", "samo veliki igrači"] } },
  "Q-M8-01": { q: "Kako jedan korisnik dovodi sljedećeg? Opiši petlju, korak po korak.", roast: "„Od usta do usta” nije petlja. To si ti koji se nadaš da će te netko spomenuti na roštilju.", lesson: "Petlje pobjeđuju lijevke. Ugradi sljedećeg korisnika u proizvod." },
  "Q-M8-03": { q: "Gdje se tvoj kupac već okuplja i tko već ima njegovu pažnju? Imena grupa, udruga, newslettera, ljudi.", roast: "„Društvene mreže” nisu mjesto. To su 4 milijarde ljudi koji te ignoriraju odjednom.", lesson: "Posudi povjerenje: zajednice, newsletteri, udruge, događaji i partneri pobjeđuju hladne oglase na početku." },
  "Q-M9-01": { q: "Tri broja po kupcu godišnje: (a) tvoj trošak posluživanja, (b) što danas plaća za alternativu, uključujući „ništa”, (c) koliko mu vrijedi riješen problem. Pa tvoja cijena.", roast: "Cijena ti je „što naplaćuje konkurencija minus 20 %”. To nije strategija, to je utrka prema dnu s prednošću.", lesson: "Pod = tvoj trošak, referenca = njihova alternativa, strop = njihova vrijednost. Prva cijena obično sjedi u tom procjepu." },
  "Q-M9-05": { q: "Izgovori cijenu u jednom dahu: „Pomažemo ___ riješiti ___. Naplaćujemo ___ po ___. Radi jer ___. Provjerit ćemo kroz ___.”", roast: "Tvoj cjenik treba ploču i odvjetnika. Ako ga ne možeš reći u jednoj rečenici, kupac neće reći da.", lesson: "Jednostavno. Provjeri pologom ili prednarudžbom, ne anketom „biste li platili”." },
  "Q-M9-06": { q: "Koliko kupaca koji plaćaju trebaš za 10.000 € mjesečno po svojoj cijeni, i može li tvoj kanal toliko dovesti?", roast: "„Treba nam samo 1 % tržišta.” Isto je trebalo i svakom startupu koji je umro 2019.", lesson: "10 € × 1.000 = 1.000 € × 10. Odaberi model koji tvoja prodaja stvarno može nositi." },
  "Q-M10-02": { q: "Napiši prvu poruku koju bi poslao konkretnoj osobi iz te skupine, najviše 4 retka.", roast: "„Mi smo inovativni AI startup koji revolucionira…” Obrisano. Nisu dočitali ni „revolucionira”.", lesson: "Kontekst, problem, relevantnost, zahtjev. Kreni od njihovog svijeta. Zabranjeno: AI, platforma, inovativno." },
  "Q-M10-03": { q: "Koliko IMENOVANIH ljudi (ime + tvrtka ili uloga) imaš na popisu meta upravo sad? Broj.", roast: "Tvoj popis meta je kategorija, ne popis. Wikipedija ima kategorije, prodaja ima imena.", lesson: "20 imenovanih meta. Zaokruži 5 najtoplijih uvoda.", eval: { good: ["konkretan broj", "imena i uloge"], bad: ["nula", "kategorija umjesto imena"] } },
  "Q-M10-06": { q: "Brojke ovog tjedna: mete, poslane poruke, održani razgovori, komercijalni testovi. Što je od toga aktivnost, a što napredak?", roast: "Poslao si 200 poruka i zoveš to trakcijom. To nije trakcija, to je KPI spam foldera.", lesson: "Prijavljuj napredak: provjereni problemi, obveze, plaćeni testovi. 20 → 10 → 5 → 1." },
};
const MODULES_BY_TYPE = { problem: ["M1", "M3", "M5", "M9"], customer: ["M2", "M3", "M5", "M1"], pay: ["M9", "M5", "M1", "M10"], channel: ["M8", "M2", "M10", "M5"], feasibility: ["M4", "M10", "M5", "M1"], other: ["M6", "M1", "M5", "M9"] };

function bankItem(id, lang) {
  const b = K.questionById(id);
  if (!b) return null;
  const h = HR[id] || {};
  const evalBlock = b.eval.good.length ? b.eval : (h.eval || { good: ["konkretan događaj, broj ili ime"], bad: ["mišljenje bez događaja"] });
  return en(lang)
    ? { id, module: b.module, rule: b.rule, type: b.type, stage: b.stage, q: b.question, roast: b.roast, lesson: b.lesson, eval: evalBlock }
    : { id, module: b.module, rule: b.rule, type: b.type, stage: b.stage, q: h.q || b.question, roast: h.roast || b.roast, lesson: h.lesson || b.lesson, eval: h.eval || evalBlock };
}

const OPTIONS = {
  hr: {
    M1: ["Nemam dokaza, imam uvjerenje", "Par razgovora, bez bilješki", "Bilješke s 3 ili više razgovora", "Netko je već platio ili se obvezao"],
    M2: ["Opisao bih ga dobi i zanimanjem", "Znam što radi, ne znam kad", "Napravio je to u zadnja 3 mjeseca, znam imena"],
    M3: ["Nula razgovora", "1 do 2, uglavnom poznanici", "3 do 5 nepoznatih ljudi", "Više od 5, s bilješkama"],
    M4: ["Još ništa konkretno", "Opće dojmove", "Obrazac potvrđen kod više ljudi, znam tko"],
    M5: ["Komplimente i lajkove", "Netko je dao vrijeme ili podatke", "Netko je dao polog ili platio"],
    M6: ["Nemamo konkurenciju", "Veliki igrači", "Tablica, WhatsApp ili ništa, znam točno"],
    M8: ["Još ne znam gdje su", "Društvene mreže, općenito", "Imenovane grupe, udruge, newsletteri"],
    M9: ["Nisam računao", "Imam cijenu, bez računice", "Imam trošak, alternativu i vrijednost"],
    M10: ["Nemam popis", "Imam kategorije, ne imena", "Imam 20 imena i 5 toplih uvoda"],
    default: ["Ne znam", "Imam dojam, ne podatak", "Imam konkretan slučaj", "Imam broj i ime"],
  },
  en: {
    M1: ["No evidence, a belief", "A few chats, no notes", "Notes from 3 or more conversations", "Someone already paid or committed"],
    M2: ["I'd describe them by age and job", "I know what they do, not when", "They did it in the last 3 months, I know names"],
    M3: ["Zero conversations", "1 to 2, mostly people I know", "3 to 5 strangers", "More than 5, with notes"],
    M4: ["Nothing concrete yet", "General impressions", "A pattern confirmed by several people, I know who"],
    M5: ["Compliments and likes", "Someone gave time or data", "Someone paid or left a deposit"],
    M6: ["We have no competition", "The big players", "A spreadsheet, WhatsApp or nothing, I know exactly"],
    M8: ["I don't know where they are yet", "Social media, in general", "Named groups, associations, newsletters"],
    M9: ["I haven't done the math", "I have a price, no math", "I have cost, alternative and value"],
    M10: ["No list", "Categories, not names", "20 names and 5 warm intros"],
    default: ["I don't know", "An impression, not data", "One concrete case", "A number and a name"],
  },
};
const optionsFor = (module, lang) => { const o = en(lang) ? OPTIONS.en : OPTIONS.hr; return (o[module] || o.default).slice(0, 4); };

export async function questions({ idea, assumption, lang, board }) {
  await delay();
  const seats = boardOf(board);
  const E = en(lang);
  if (isShowcase(idea) && assumption?.type === "customer" && /test|razgovor/i.test(assumption?.text || "")) return { questions: showcaseQuestions(seats).map((q) => ({ ...q, options: optionsFor(q.module, lang) })) };
  const x = extract(idea, lang);
  const seg = x.segment || (E ? "your customer" : "tvoj kupac");
  const order = [...new Set([...(MODULES_BY_TYPE[assumption?.type] || MODULES_BY_TYPE.other), "M1", "M5", "M9", x.stage === "idea" ? "M3" : "M10", "M2", "M6", "M8"])];
  const used = new Set(), out = [];
  for (const mod of order) {
    if (out.length >= 5) break;
    const item = Object.keys(HR).map((id) => bankItem(id, lang)).find((it) => it && it.module === mod && !used.has(it.id) && (!it.stage.length || it.stage.includes(x.stage)) && (it.type === "text" || it.type === "number" || HR[it.id]?.eval));
    if (!item) continue;
    used.add(item.id);
    out.push(item);
  }
  const intro = (mod) => {
    if (E) return ({ M1: `Assumption: ${cut(assumption?.text, 110)}`, M2: `You said your customer is "${seg}".`, M9: x.price ? `You mentioned ${x.price}.` : `About pricing for "${seg}":`, M5: `For "${seg}":`, M10: `For "${seg}":`, M3: `About "${seg}":`, M8: `About reaching "${seg}":` })[mod] || "";
    return ({ M1: `Pretpostavka: ${cut(assumption?.text, 110)}`, M2: `Rekao si da je kupac „${seg}”.`, M9: x.price ? `Spomenuo si ${x.price}.` : `O cijeni za „${seg}”:`, M5: `Za „${seg}”:`, M10: `Za „${seg}”:`, M3: `O „${seg}”:`, M8: `O dolasku do „${seg}”:` })[mod] || "";
  };
  const why = (mod) => (E
    ? ({ M1: "Shows whether the risk is named and how thin the evidence is.", M2: "A behaviour-based customer makes the test precise.", M3: "Past conversations are evidence; plans are not.", M4: "Reveals whether learning is traceable to people.", M5: "Commitment separates demand from politeness.", M6: "If a stranger can't repeat it, nobody can.", M8: "Access decides whether the test can even run.", M9: "A price without the three numbers is a guess.", M10: "Names and messages show whether selling has started." })[mod]
    : ({ M1: "Pokazuje je li rizik imenovan i koliko su dokazi tanki.", M2: "Kupac opisan ponašanjem čini test preciznim.", M3: "Prošli razgovori su dokaz, planovi nisu.", M4: "Otkriva je li učenje sljedivo do ljudi.", M5: "Obveza razdvaja potražnju od pristojnosti.", M6: "Ako nepoznata osoba ne može ponoviti, nitko ne može.", M8: "Pristup odlučuje može li se test uopće održati.", M9: "Cijena bez tri broja je nagađanje.", M10: "Imena i poruke pokazuju je li prodaja počela." })[mod]) || "";
  return { questions: out.map((it, i) => ({ id: `q${i + 1}`, q: `${intro(it.module)} ${it.q}`.trim(), why: why(it.module), module: it.module, rule: it.rule, options: optionsFor(it.module, lang), eval: it.eval, roast: it.roast, lesson: it.lesson, seat: seatFor(it.module, seats, i), bank: it.id })) };
}

function showcaseQuestions(seats) {
  const by = (k, i) => (seats.includes(k) ? k : seats[i % seats.length] || null);
  return [
    { id: "q1", q: "Kad si zadnji put dobio zadatak (kolegij, natječaj, mentor) da razgovaraš s nepoznatim potencijalnim kupcem? Jesi li to napravio i koliko razgovora si obavio?", why: "Prošlo ponašanje pokazuje hoće li zaključani korak biti prepreka ili poticaj.", module: "M3", rule: "M3.R8", eval: { good: ["konkretan zadatak i datum", "broj obavljenih razgovora", "nepoznati ljudi"], bad: ["nula razgovora", "razgovori s prijateljima", "„planiram”"] }, roast: "Zadatak si dobio, razgovor nisi obavio. Zaključani korak ti ne treba, već ga imaš u navikama.", lesson: "Napravi 10 do 12 razgovora s ljudima koji su to radili u zadnjih 3 do 6 mjeseci (M3.R8).", seat: by("graham", 0), bank: "Q-M3-01" },
    { id: "q2", q: "Koliko studenata s idejom poznaješ koji su ikad o toj ideji razgovarali s nekim koga ne poznaju? Imena, ne postotci.", why: "Ako je broj nula, test je za njih prvi put u životu, a ne rutina.", module: "M3", rule: "M3.R2", eval: { good: ["imena ili uloge", "konkretan broj"], bad: ["postoci bez imena", "„većina”", "nitko"] }, roast: "„Većina studenata” nije ime. Ako ne možeš imenovati jednog, pretpostavka visi u zraku.", lesson: "Intervjuiraj ciljanog sudionika, ne praktičnog: nepoznat, s nedavnim iskustvom (M3.R2).", seat: by("hormozi", 1), bank: "Q-M3-05" },
    { id: "q3", q: "Što se dogodilo zadnji put kad ti je netko rekao da ideja ne valja? Što si napravio sljedeći dan?", why: "Pokazuje što se događa nakon negativnog signala, a to je srž petlje.", module: "M4", rule: "M4.R5", eval: { good: ["konkretan događaj", "promjena ideje ili novi test"], bad: ["ignorirao sam", "nitko to nije rekao", "objasnio sam mu zašto griješi"] }, roast: "Nitko ti nikad nije rekao da ideja ne valja? Onda još nisi pitao nikoga tko ti ne želi dobro.", lesson: "Intervjui obično suze pretpostavku; traži kontradikcije i drži ih vidljivima (M4.R5).", seat: by("bezos", 2), bank: "Q-M4-02" },
    { id: "q4", q: "Koliko sati tjedno sad trošiš na ideju i na što točno: gradnja ili razgovori s ljudima?", why: "Trošak testa mjeri se u tim satima. Ako ih je nula, ni test se neće dogoditi.", module: "M10", rule: "M0.5", eval: { good: ["broj sati", "podjela gradnja/razgovori", "razgovori veći od nule"], bad: ["sve na gradnju", "ne znam"] }, roast: "40 sati na proizvod, 0 na kupce. Gradiš lijepu kuću bez adrese.", lesson: "Gradnja se osjeća kao napredak. Prodaja pokazuje je li (M0.5).", seat: by("martell", 3), bank: "Q-M10-01" },
  ];
}

// ------------------------------------------------------------------ step 3: grade the answers, design the test
const FLAG_RE = [
  ["RF-01", /svi (kažu|vole|su rekli)|super ideja|odlična ideja|svima se (sviđa|svidjela)|oduševljen|loved it|great idea|everyone (wants|loves)|awesome idea/i],
  ["RF-02", /\bbi (koristi|plati|kupi|proba)|rekli (su )?da bi|rekao (je )?da bi|would (use|pay|buy)|said they('d| would)/i],
  ["RF-05", /prijatelj|frend|obitelj|\bmama\b|\btata\b|\bbrat\b|sestra|suosniva|kolega iz tima|\bfriend|famil|\bmom\b|\bdad\b|co-?founder/i],
  ["RF-07", /nema(mo)? konkuren|no competitor/i],
  ["RF-12", /jednom će svi|s vremenom će svi|eventually everyone/i],
  ["RF-13", /chatgpt|\bclaude\b|ai (korisni|ispitani|sugovorni)|synthetic|simulirani korisni/i],
  ["RF-16", /samo gradim|cijel[io] (tjedan|dan) (kodir|gradi|programir)|only (building|coding)|all (my )?time (building|coding)/i],
  ["RF-18", /\bza sve\b|svi studenti|svima|everyone|all students|all smes|sve tvrtke/i],
  ["RF-19", /1 ?% tržišta|1% of the market|posto tržišta/i],
  ["RF-20", /monetiz|kasnije ćemo naplać|prvo besplatno|figure out (pricing|monetisation) later|free for now/i],
  ["RF-22", /od usta do usta|usmen(a|om) predaj|word of mouth/i],
];
const BUZZ = /\b(ai|platform[ae]?|inovativ\w*|revolucion\w*|ekosustav|ecosystem|all-in-one|innovative|revolutionary)\b/i;
const NUM = /\d/;
const NAME = /(?:^|[\s„"(])[A-ZČĆŠŽĐ][a-zčćšžđ]{2,}(?=[\s,.;:)”"]|$)|„[^”]{3,}”|"[^"]{3,}"/;
const PAST = /zadnj|prošl|jučer|lani|prije \d|prekjučer|u (siječnju|veljači|ožujku|travnju|svibnju|lipnju|srpnju|kolovozu|rujnu|listopadu|studenom|prosincu)|\b20\d\d\b|\d{1,2}\.\s?\d{1,2}\.|last (week|month|year|time)|yesterday|\bago\b|in (january|february|march|april|may|june|july|august|september|october|november|december)/i;
const ACTION = /razgovar|pita[ol]|plati[ol]|kupi[ol]|posla[ol]|nazva[ol]|dogovor|isproba|proba[ol]|napravi[ol]|prodal|uplati|talked|asked|paid|bought|sent|called|booked|tried|built|sold|signed/i;
const NOIDEA = /^(ne znam|nemam pojma|nisam sigur|ne\.?$|nema|još ne|idk|i don't know|no idea|not sure|nothing yet)/i;

export function gradeAnswer(answer, item = {}, lang = "hr") {
  const E = en(lang);
  const a = String(answer || "").trim();
  const flags = [];
  if (!a || NOIDEA.test(a)) return { score: 0, flags, read: E ? "No answer, or \"I don't know\". Honest, but not evidence yet." : "Nema odgovora ili „ne znam”. Iskreno, ali još nije dokaz.", roast: item.roast ? (E ? `Blank. ${item.roast}` : `Prazno. ${item.roast}`) : "", lesson: item.lesson || "" };
  for (const [id, re] of FLAG_RE) if (re.test(a)) flags.push(id);
  if (["M6", "M10"].includes(item.module) && BUZZ.test(a)) flags.push("RF-17");
  let score = (NUM.test(a) ? 1 : 0) + (NAME.test(a) ? 1 : 0) + (PAST.test(a) || ACTION.test(a) ? 1 : 0);
  if (score === 0 && a.length > 20) score = 1;
  if (flags.length) score = Math.min(score, 1);
  score = Math.min(3, score);
  const read = E
    ? [ "A red flag, no episode behind it.", "An opinion or a plan, no episode, number or name.", "A specific episode or a number. Decent.", "Episode, number and a name or date. That is evidence." ][score]
    : [ "Crvena zastavica, bez događaja iza nje.", "Mišljenje ili plan, bez događaja, broja ili imena.", "Konkretan događaj ili broj. Solidno.", "Događaj, broj i ime ili datum. To je dokaz." ][score];
  const snippet = cut(a, 70);
  const roast = score <= 1 ? `„${snippet}” ${item.roast || (E ? "Where is the last time this happened, with a number and a name?" : "Gdje je zadnji put da se to dogodilo, s brojem i imenom?")}` : "";
  return { score, flags: [...new Set(flags)], read, roast, lesson: score <= 1 ? (item.lesson || K.ruleText(item.rule) || "") : "" };
}

const WHERE_HR = (seg) => {
  const s = seg.toLowerCase();
  if (/student|brucoš|fakultet/.test(s)) return [
    { category: "Fakulteti i studentski domovi (prijedlog, provjeri)", examples: ["menza u podne", "hodnik ispred predavaonice", "studentski dom Cvjetno ili Sava"] },
    { category: "Studentske grupe i udruge (prijedlog, provjeri)", examples: ["Facebook grupa tvog fakulteta", "Discord server godine", "eSTUDENT, AIESEC, BEST"] },
  ];
  if (/roditelj|mam[ae]|učenik|djec/.test(s)) return [
    { category: "Škole i vrtići (prijedlog, provjeri)", examples: ["roditeljski sastanak", "čekanje ispred vrtića u 16 h", "WhatsApp grupa razreda"] },
    { category: "Grupe roditelja (prijedlog, provjeri)", examples: ["Facebook grupa Mame Zagreb", "forum.hr Roditeljstvo", "igraonice vikendom"] },
  ];
  if (/vlasni|kafić|restoran|obrt|tvrtk|salon|agencij/.test(s)) return [
    { category: "Uživo, na licu mjesta (prijedlog, provjeri)", examples: ["uđi u 10 lokala u jednoj ulici prije podneva", "tržnica, Obrtnička komora", "coworking prostori"] },
    { category: "Strukovne zajednice (prijedlog, provjeri)", examples: ["udruženje obrtnika", "Facebook grupa branše", "lokalni poduzetnički centar"] },
  ];
  return [
    { category: "Online zajednice (prijedlog, provjeri)", examples: ["Facebook grupe o temi", "Reddit r/croatia i tematski subrediti", "Discord ili Telegram grupe"] },
    { category: "Fizička mjesta gdje se okupljaju (prijedlog, provjeri)", examples: ["događaji i meetupovi o temi", "mjesta gdje problem nastaje", "udruge i klubovi"] },
  ];
};
const WHERE_EN = (seg) => [
  { category: "Online communities (suggestion, verify)", examples: [`subreddits where "${seg}" post`, "Facebook or Discord groups on the topic", "newsletters and forums"] },
  { category: "Physical places (suggestion, verify)", examples: ["events and meetups on the topic", "the place where the problem happens", "associations and clubs"] },
];
const ALT_HR = (kind) => [
  { kind: "interviews", strength: 4, why: "Pet razgovora o prošlom ponašanju daje najčvršći signal bez ijednog eura (M0.1, M3.R1)." },
  { kind: "preorder", strength: 3, why: "Polog ili prednarudžba je novac, a novac ne laže (M5.R4). Traži barem skicu ponude." },
  { kind: "landing", strength: 2, why: "Prijava e-mailom je slab oblik obveze, ali je ponašanje, ne mišljenje (M5.R10)." },
  { kind: "survey", strength: 1, why: "Anketa je najslabija: ljudi odgovaraju što misle da bi napravili, ne što rade (M5.R10). Koristi je zadnju." },
].filter((x) => x.kind !== kind);
const ALT_EN = (kind) => [
  { kind: "interviews", strength: 4, why: "Five conversations about past behaviour give the strongest signal for zero money (M0.1, M3.R1)." },
  { kind: "preorder", strength: 3, why: "A deposit or pre-order is money, and money does not flatter (M5.R4). Needs at least a sketched offer." },
  { kind: "landing", strength: 2, why: "An email signup is a weak commitment, but it is behaviour, not opinion (M5.R10)." },
  { kind: "survey", strength: 1, why: "A survey is the weakest: people report what they think they would do (M5.R10). Use it last." },
].filter((x) => x.kind !== kind);

export async function test({ idea, assumption, answers, lang, board }) {
  await delay();
  const E = en(lang);
  const seats = boardOf(board);
  const by = (k) => (seats.includes(k) ? k : seats[0] || null);
  const x = extract(idea, lang);
  const show = isShowcase(idea);
  const seg = show ? "studenti s idejom" : (x.segment || (E ? "your customer" : "tvoj kupac"));
  const prob = x.problem || (E ? "have the problem" : "imaju taj problem");

  // grading
  const graded = (answers || []).map((ans, i) => {
    const item = { module: ans.module || K.moduleOf(ans.rule) || "", rule: ans.rule || "", roast: ans.roast || "", lesson: ans.lesson || "" };
    const g = gradeAnswer(ans.a, item, lang);
    return { id: ans.id || `q${i + 1}`, q: ans.q, a: ans.a || "", ...g, rule: ans.rule || (assumption?.rules?.[0] || "M1.R2") };
  });
  const avg = graded.length ? Math.round((graded.reduce((n, g) => n + g.score, 0) / graded.length) * 10) / 10 : 0;
  const allFlags = [...new Set(graded.flatMap((g) => g.flags))];
  const strong = graded.filter((g) => g.score >= 2).length;
  const summary = E
    ? (strong ? `${strong} of ${graded.length} answers carry a real episode or number. Good. The gap: ${graded.find((g) => g.score <= 1)?.read?.toLowerCase() || "nothing major"}.` : `No answer has an episode, a number or a name yet. That is the gap: beliefs, not observations.`)
    : (strong ? `${strong} od ${graded.length} odgovora nosi stvaran događaj ili broj. Dobro. Rupa: ${graded.find((g) => g.score <= 1)?.read?.toLowerCase() || "ništa veliko"}` : `Nijedan odgovor još nema događaj, broj ili ime. To je rupa: uvjerenja, a ne opažanja.`);
  const known = graded.map((g) => ({ text: g.a ? (E ? `Founder reports: "${cut(g.a, 120)}"` : `Osnivač navodi: „${cut(g.a, 120)}”`) : g.q, tag: g.score >= 2 ? "podatak" : "pretpostavka" }));
  if (!known.length) known.push({ text: assumption?.text || "", tag: "pretpostavka" });

  // design
  const preorder = assumption?.type === "pay" && x.stage !== "idea" && Boolean(x.price);
  const kind = preorder ? "preorder" : "interviews";
  let t;
  if (show) t = showcaseTest(by);
  else if (preorder) t = E ? {
    kind, strength: 3, title: `10 pre-order asks at ${x.price}`,
    why: `The assumption is about paying. "Would you pay?" always gets a yes (M5.R4), so ask for a deposit or a pre-order at ${x.price} instead.`,
    steps: [`Write a one-page offer: problem in their words, what they get, ${x.price}, delivery date (M5.R7).`, `Pick 10 named people from "${seg}" who ${prob} (M10.R4).`, "Show the offer in person or on a call after a short problem review, never by cold email first (M5.R5).", "Ask for a deposit, a pre-order or a signed one-pager with a date.", "Log every answer: yes with money, yes without money, no, and the reason."],
    script: [`You told me ${prob}. Walk me through the last time.`, `Here is what I can do about it, for ${x.price}, by [date].`, "Which part of this would you actually use first?", "If this is worth it, can you reserve it today with a deposit?", "If not now, what would need to be true for you to pay?", "Who else should see this offer?"],
    who: `People from "${seg}" who ${prob} in the last 30 days. Not friends, family, the team or other founders.`,
    where: WHERE_EN(seg), sample: 10, deadlineDays: 7,
    criterion: `At least 2 of 10 pay a deposit or sign a pre-order at ${x.price} within 7 days.`,
    alternatives: ALT_EN(kind), proposedBy: by("hormozi"), boardNote: "Hormozi and Buffett want money on the table, Graham wants the story first. So a problem review, then the offer, then the deposit.",
    rules: ["M0.1", "M5.R1", "M5.R4", "M5.R7", "M9.R13"], evidenceRung: "commitment",
  } : {
    kind, strength: 3, title: `10 ponuda za prednarudžbu po ${x.price}`,
    why: `Pretpostavka je o plaćanju. „Biste li platili?” uvijek dobije da (M5.R4), pa umjesto toga traži polog ili prednarudžbu po ${x.price}.`,
    steps: [`Napiši ponudu na jednoj stranici: problem njihovim riječima, što dobivaju, ${x.price}, datum isporuke (M5.R7).`, `Odaberi 10 imenovanih ljudi iz „${seg}” koji ${prob} (M10.R4).`, "Pokaži ponudu uživo ili na pozivu nakon kratkog razgovora o problemu, nikad prvo hladnim mailom (M5.R5).", "Traži polog, prednarudžbu ili potpisanu jednu stranicu s datumom.", "Zapiši svaki odgovor: da s novcem, da bez novca, ne, i razlog."],
    script: [`Rekao si mi da ${prob}. Provedi me kroz zadnji put.`, `Evo što mogu napraviti oko toga, za ${x.price}, do [datum].`, "Koji dio ovoga bi stvarno prvi koristio?", "Ako ovo vrijedi, možeš li danas rezervirati pologom?", "Ako ne sad, što bi moralo biti istina da platiš?", "Tko bi još trebao vidjeti ovu ponudu?"],
    who: `Ljudi iz „${seg}” koji ${prob} u zadnjih 30 dana. Ne prijatelji, obitelj, tim ni drugi osnivači.`,
    where: WHERE_HR(seg), sample: 10, deadlineDays: 7,
    criterion: `Najmanje 2 od 10 uplate polog ili potpišu prednarudžbu po ${x.price} unutar 7 dana.`,
    alternatives: ALT_HR(kind), proposedBy: by("hormozi"), boardNote: "Hormozi i Buffett traže novac na stolu, Graham prvo priču. Zato razgovor o problemu, pa ponuda, pa polog.",
    rules: ["M0.1", "M5.R1", "M5.R4", "M5.R7", "M9.R13"], evidenceRung: "commitment",
  };
  else t = E ? {
    kind, strength: 4, title: `5 past-behaviour interviews with "${seg}"`,
    why: `The assumption is about what "${seg}" do. Past behaviour is the strongest evidence you can get for free in a week (M0.1, M3.R1). A survey would give polite yeses.`,
    steps: [`Find 5 people from "${seg}" who ${prob} in the last 3 to 6 months and barely know you (M3.R2).`, "15 to 30 minutes, in person or on a call. Context, recent experience, workflow, workarounds, cost. No product before the end (M3.R4).", "One note per person: SAID/DID separate from I THINK (M3.R10).", "End each conversation by asking for a concrete commitment: an intro, a second meeting, access or a deposit (M5.R5).", "Paste the notes here. The tool tags each conclusion as data, AI estimate or evidence against the criterion."],
    script: [`When did you last ${prob}? Walk me through it.`, "What did you do about it? What did it cost you in time or money?", "What have you already tried? Why did that fall short?", "Who else was involved or affected?", "How did you decide what to do? Who decided?", `If I found a way to help with that, who would I need to talk to, and could we meet again next week?`],
    who: `People from "${seg}" who ${prob} in the last 3 to 6 months. Not friends, family, the team or other founders (M3.R2).`,
    where: WHERE_EN(seg), sample: 5, deadlineDays: 7,
    criterion: `At least 3 of 5 ${prob} in the last 30 days, tried something on their own (say what) and agreed to a concrete next step (a meeting, a contact or a deposit).`,
    alternatives: ALT_EN(kind), proposedBy: by("graham"), boardNote: "Graham wants past behaviour, Hormozi and Buffett want a commitment at the end. So interviews first, with a booked next step as the criterion.",
    rules: ["M0.1", "M3.R1", "M3.R2", "M3.R4", "M5.R5"], evidenceRung: "workaround",
  } : {
    kind, strength: 4, title: `5 razgovora s „${seg}”`,
    why: `Pretpostavka je o tome što „${seg}” rade. Prošlo ponašanje je najjači dokaz koji možeš dobiti besplatno u tjedan dana (M0.1, M3.R1). Anketa bi dala uljudne odgovore.`,
    steps: [`Nađi 5 ljudi iz „${seg}” koji ${prob} u zadnjih 3 do 6 mjeseci i jedva te poznaju (M3.R2).`, "15 do 30 minuta, uživo ili na pozivu. Kontekst, nedavno iskustvo, današnji proces, improvizacije, trošak. Proizvod ne spominji do kraja (M3.R4).", "Jedna bilješka po osobi: REKAO/NAPRAVIO odvojeno od MISLIM (M3.R10).", "Svaki razgovor završi traženjem konkretne obveze: uvod, drugi sastanak, pristup ili polog (M5.R5).", "Zalijepi bilješke ovdje. Alat označava što je podatak, što AI procjena, a što dokaz prema kriteriju."],
    script: [`Kad ti se zadnji put dogodilo da ${prob}? Provedi me kroz to.`, "Što si napravio? Koliko te to koštalo vremena ili novca?", "Što si već probao? Zašto to nije bilo dovoljno?", "Tko je još bio uključen ili pogođen?", "Kako si odlučio što ćeš napraviti? Tko je odlučio?", "Ako nađem način da pomognem oko toga, s kim bih trebao razgovarati i možemo li se čuti idući tjedan?"],
    who: `Ljudi iz „${seg}” koji ${prob} u zadnjih 3 do 6 mjeseci. Ne prijatelji, obitelj, tim ni drugi osnivači (M3.R2).`,
    where: WHERE_HR(seg), sample: 5, deadlineDays: 7,
    criterion: `Najmanje 3 od 5 su u zadnjih 30 dana ${prob}, nešto sami pokušali (navedi što) i pristali na konkretan sljedeći korak (termin, kontakt ili polog).`,
    alternatives: ALT_HR(kind), proposedBy: by("graham"), boardNote: "Graham traži prošlo ponašanje, Hormozi i Buffett obvezu na kraju. Zato prvo razgovori, s dogovorenim sljedećim korakom kao kriterijem.",
    rules: ["M0.1", "M3.R1", "M3.R2", "M3.R4", "M5.R5"], evidenceRung: "workaround",
  };
  return { graded, overall: { score: avg, flags: allFlags, summary: cut(summary, 200) }, known, test: t };
}

function showcaseTest(by) {
  return {
    kind: "interviews", strength: 4,
    title: "5 razgovora sa studentima koji imaju ideju",
    why: "Pretpostavka je o ponašanju, pa je jedini dobar dokaz prošlo ponašanje (M0.1, M3.R1). Anketa bi dala uljudne odgovore.",
    steps: [
      "Nađi 5 studenata koji trenutno imaju ideju za posao (ne prijatelje iz tima) (M3.R2).",
      "Razgovor od 15 minuta, uživo ili na pozivu. Ne spominji opravd.ai dok ne završiš pitanja (M3.R4).",
      "Zapiši doslovne odgovore odmah nakon razgovora u bilješke, jedan dokument po osobi (M3.R10).",
      "Na kraju svakog razgovora zatraži konkretnu obvezu: termin razgovora s njihovim prvim nepoznatim kupcem u sljedećih 7 dana (M5.R5).",
      "Zalijepi bilješke ovdje. Alat označava što je podatak, što procjena, a što dokaz prema kriteriju.",
    ],
    script: [
      "Reci mi o svojoj ideji u dvije rečenice. Kome je namijenjena?",
      "Kad si zadnji put o ideji razgovarao s nekim koga ne poznaješ osobno? Kako je do toga došlo?",
      "Što ti je ta osoba rekla, njezinim riječima? Što si napravio nakon toga?",
      "Kad ti je zadnji put netko rekao da ideja ne valja? Što se dogodilo sljedeći dan?",
      "Koliko sati si prošli tjedan potrošio na ideju i na što točno?",
      "Ako bih ti sad dao zadatak da do petka razgovaraš s dvoje nepoznatih potencijalnih kupaca, kad bi to točno napravio? Možemo li dogovoriti da mi javiš u petak?",
    ],
    who: "Studenti (bilo koji fakultet) koji imaju konkretnu ideju i još nisu krenuli graditi. Ne članovi tima, ne bliski prijatelji (M3.R2).",
    where: [
      { category: "Kolegiji iz poduzetništva (prijedlog, provjeri)", examples: ["Algebra, kolegij Poduzetništvo", "EFZG, Poduzetništvo 1", "FER, Startup kolegij"] },
      { category: "Studentski inkubatori i udruge (prijedlog, provjeri)", examples: ["ZIP (Zagrebački inkubator poduzetništva)", "eSTUDENT", "SPOCK"] },
      { category: "Online grupe studenata (prijedlog, provjeri)", examples: ["Facebook grupe po fakultetu", "Discord serveri fakulteta", "r/croatia, r/CroIT"] },
    ],
    sample: 5, deadlineDays: 5,
    criterion: "Najmanje 3 od 5 studenata su u zadnjih 6 mjeseci već razgovarali s nepoznatim potencijalnim kupcem o svojoj ideji ILI na kraju razgovora dogovore konkretan termin takvog razgovora u sljedećih 7 dana.",
    alternatives: ALT_HR("interviews"), proposedBy: by("graham"),
    boardNote: "Graham i Martell traže prošlo ponašanje, Buffett obvezu na kraju razgovora. Zato razgovori, s dogovorenim terminom kao kriterijem.",
    rules: ["M0.1", "M3.R1", "M3.R2", "M3.R8", "M5.R5"], evidenceRung: "workaround",
  };
}

// ------------------------------------------------------------------ step 4: evaluate by the evidence ladder
const LADDER = [
  ["commitment", /dogovor(io|ila|en|ili)|termin|potpis|pristao|pristala|pristali|upozna[ot]|preporuči|javit će se|poslala? (mi )?kontakt|polog|uplati|prednaruč|pretplatio|pretplatila|second meeting|agreed|booked|signed|introduced|committed|deposit|pre-?order|subscribed/i],
  ["money_spent", /platio|platila|plaćaju|plaća\b|kupio|kupila|kupuju|troši|trošimo|potroši|\d+\s?(€|eur|kn)|€\s?\d+|paid|bought|spend|spent|costs? (me|them|us)/i],
  ["workaround", /excel|whatsapp|tablic|ručno|improviz|snalaz|koristi|koriste|notion|google (form|sheet|tabl)|papir|bilježnic|workaround|spreadsheet|manually|\buses?\b|\busing\b|rješava|rješavaju|zove|zovu|pita|pitaju/i],
  ["story", /zadnji put|prošl|jučer|prije \d|lani|dogodilo|u (siječnju|veljači|ožujku|travnju|svibnju|lipnju|srpnju|kolovozu|rujnu|listopadu|studenom|prosincu)|last (week|month|time)|yesterday|\bago\b|\b20\d\d\b|happened/i],
  ["compliment", /super|odlič|sviđa|svidjel|cool|great|love|zanimljiv|interesting|would use|bi koristi|bi plati|would pay|awesome/i],
];
const NEG = /\bne bi\b|nema problem|nije mi problem|nikad|nikada|ne treba|ne zanima|never|wouldn't|don't need|not interested|no problem with/i;
const RUNG_RANK = Object.fromEntries(K.RUNGS.map((r, i) => [r, i]));

export async function evaluate({ idea, assumption, test, evidence, lang }) {
  await delay();
  const E = en(lang);
  const files = Array.isArray(evidence?.files) ? evidence.files : [];
  const all = [String(evidence?.text || ""), ...files.map((f) => String(f?.text || ""))].join("\n");
  const lines = all.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const blocks = all.split(/\r?\n\s*\r?\n/).map((b) => b.trim()).filter((b) => b.length > 30);
  const csvRows = files.some((f) => /\.(csv|tsv)$/i.test(f?.name || "")) ? lines.filter((l) => /[,;\t]/.test(l)).length - 1 : 0;
  const n = Math.max(1, Math.min(50, blocks.length || csvRows || Math.round(lines.length / 6) || 1));
  const matchLine = (re) => lines.find((l) => re.test(l)) || "";
  const reached = LADDER.find(([, re]) => re.test(all));
  const rung = reached ? reached[0] : "compliment";
  const required = test?.evidenceRung && RUNG_RANK[test.evidenceRung] != null ? test.evidenceRung : "workaround";
  const negLines = lines.filter((l) => NEG.test(l)).length;
  const posLines = lines.filter((l) => LADDER.slice(0, 4).some(([, re]) => re.test(l))).length;
  const empty = lines.length === 0;
  const met = !empty && RUNG_RANK[rung] >= RUNG_RANK[required] && negLines < Math.max(1, posLines);
  const verdict = empty ? "nejasno" : met ? "potvrdjeno" : (negLines && negLines >= posLines) ? "opovrgnuto" : "nejasno";
  const strength = { commitment: 4, money_spent: 3, workaround: 3, story: 2, compliment: 1 }[rung] || 1;
  const flags = [];
  if (/prijatelj|frend|obitelj|\bmama\b|\btata\b|kolega iz tima|friend|famil|co-?founder/i.test(all)) flags.push("RF-05");
  if (rung === "compliment" && !empty) flags.push("RF-01");
  if (/\bbi (koristi|plati|kupi)|would (use|pay|buy)/i.test(all)) flags.push("RF-02");
  if (/chatgpt|\bclaude\b|synthetic|simulirani/i.test(all)) flags.push("RF-13");
  const q = (re) => cut(matchLine(re) || lines[0] || "", 120);
  const conclusions = [];
  const RUNG_HR = { commitment: "konkretnu obvezu (termin, kontakt, polog)", money_spent: "novac koji ljudi već troše na problem", workaround: "današnju improvizaciju", story: "konkretan prošli događaj", compliment: "pohvalu ili mišljenje" };
  const RUNG_EN = { commitment: "a concrete commitment (a meeting, a contact, a deposit)", money_spent: "money people already spend on the problem", workaround: "a current workaround", story: "a specific past episode", compliment: "praise or an opinion" };
  if (empty) conclusions.push({ text: E ? "No evidence text was provided." : "Nije priložen nikakav tekst dokaza.", tag: "podatak", source: E ? "(empty upload)" : "(prazan unos)" });
  else {
    conclusions.push({ text: E ? "The evidence contains first-hand statements from the field." : "Dokazi sadrže iskaze iz prve ruke s terena.", tag: "podatak", source: `„${cut(lines.find((l) => l.length > 12) || lines[0], 120)}”` });
    conclusions.push({ text: E ? `The evidence reaches the "${rung}" rung of the ladder: ${RUNG_EN[rung]}.` : `Dokazi dosežu stepenicu „${rung}” ljestava: ${RUNG_HR[rung]}.`, tag: RUNG_RANK[rung] >= RUNG_RANK[required] ? "dokaz" : "podatak", source: `„${q(reached ? reached[1] : /./)}”` });
  }
  if (reached && RUNG_RANK[rung] >= RUNG_RANK.money_spent) conclusions.push({ text: E ? "At least one person reports having paid, spent or committed, which counts toward the criterion (M5.R1)." : "Barem jedna osoba navodi da je platila, potrošila ili se obvezala, što se računa prema kriteriju (M5.R1).", tag: "dokaz", source: `„${q(LADDER[RUNG_RANK[rung] === 4 ? 0 : 1][1])}”` });
  if (negLines) conclusions.push({ text: E ? `${negLines} line(s) say the problem does not occur or they would not act on it.` : `${negLines} redak(a) kaže da se problem ne događa ili da ne bi ništa poduzeli.`, tag: "podatak", source: `„${q(NEG)}”` });
  conclusions.push({ text: E ? `This looks like about ${n} participant(s), counted by paragraphs or rows, not by claims (M4.R3). That is my inference, not your count.` : `Ovo izgleda kao otprilike ${n} sudionik(a), brojano po odlomcima ili recima, ne po tvrdnjama (M4.R3). To je moja procjena, ne tvoj broj.`, tag: "ai_procjena", source: E ? "inferred from the structure of the notes" : "procijenjeno iz strukture bilješki" });
  if (flags.includes("RF-05")) conclusions.push({ text: E ? "Some participants look like friends, family or team. They do not count toward the criterion (M3.R2, RF-05)." : "Neki sudionici izgledaju kao prijatelji, obitelj ili tim. Oni se ne računaju prema kriteriju (M3.R2, RF-05).", tag: "ai_procjena", source: `„${q(/prijatelj|frend|obitelj|friend|famil/i)}”` });
  else conclusions.push({ text: E ? "People from your own circle answer politely; the pattern here may be softer than the market (M3.R13)." : "Ljudi iz vlastitog kruga odgovaraju uljudno; obrazac ovdje može biti blaži nego na tržištu (M3.R13).", tag: "ai_procjena", source: E ? "general inference" : "opća procjena" });
  const summary = E
    ? ({ potvrdjeno: `The evidence reaches ${RUNG_EN[rung]} and meets the pre-registered criterion for this sample. That is real evidence, well done.`, opovrgnuto: "The evidence points the other way: the people you spoke to do not show the behaviour the assumption needs. That is a cheap lesson.", nejasno: `The evidence stops at ${RUNG_EN[rung]}. The criterion needs ${RUNG_EN[required]}. Treat the assumption as still open.` })[verdict]
    : ({ potvrdjeno: `Dokazi dosežu ${RUNG_HR[rung]} i zadovoljavaju unaprijed zadani kriterij za ovaj uzorak. To je stvaran dokaz, svaka čast.`, opovrgnuto: "Dokazi pokazuju suprotno: ljudi s kojima si razgovarao ne pokazuju ponašanje koje pretpostavka traži. To je jeftina lekcija.", nejasno: `Dokazi staju na razini: ${RUNG_HR[rung]}. Kriterij traži ${RUNG_HR[required]}. Pretpostavka ostaje otvorena.` })[verdict];
  const caveat = E
    ? `${n} participant(s) is not a market (M3.R8). This shows what these people did, not what everyone will do. Friends and family do not count toward the criterion.`
    : `${n} sudionik(a) nije tržište (M3.R8). Ovo pokazuje što su ti ljudi napravili, ne što će svi napraviti. Prijatelji i obitelj ne ulaze u kriterij.`;
  const nextStep = E
    ? (verdict === "potvrdjeno" ? "Continue: move to the next riskiest assumption and keep these notes in the evidence log (M4.R6)." : verdict === "opovrgnuto" ? "Change: rewrite the assumption with what you heard (narrower group, different situation) and roast it again. Do not build yet (M4.R5)." : `Investigate: collect ${RUNG_EN[required]} from the same kind of people: names, dates, amounts, next steps. Then re-submit (M4.R8).`)
    : (verdict === "potvrdjeno" ? "Nastavi: prijeđi na sljedeću najrizičniju pretpostavku, bilješke ostaju u dnevniku dokaza (M4.R6)." : verdict === "opovrgnuto" ? "Promijeni: prepiši pretpostavku prema onome što si čuo (uža skupina, druga situacija) i roastaj je ponovno. Još ne gradi (M4.R5)." : `Istraži: prikupi ${RUNG_HR[required]} od iste vrste ljudi: imena, datume, iznose, sljedeće korake. Zatim predaj ponovno (M4.R8).`);
  return { conclusions, verdict, criterionMet: verdict === "potvrdjeno", strength, summary, caveat, nextStep, rung, flags: [...new Set(flags)], rules: ["M0.1", "M4.R3", "M4.R5", "M5.R2", "M12.R3"] };
}
