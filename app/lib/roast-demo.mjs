// Demo fixtures for the Roast Room loop. Used when there is no ANTHROPIC_API_KEY
// (or ROAST_RUNNER=demo). Deterministic, so the UI can be demoed offline.
// Two flavours: the showcase idea (Roast Room itself) and a generic template for any other idea.

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const delay = () => sleep(500 + Math.floor(Math.random() * 400));
const isShowcase = (idea = "") => /roast ?room/i.test(idea);
const en = (lang) => String(lang || "hr").toLowerCase() === "en";
const subject = (idea = "") => String(idea).replace(/\s+/g, " ").trim().slice(0, 80).replace(/[.,;:]+$/, "");

const withRisk = (list) => list
  .map((a, i) => ({ ...a, risk: a.impact * a.uncertainty }))
  .sort((x, y) => y.risk - x.risk)
  .map((a, i) => ({ ...a, id: `a${i + 1}` }));

// ------------------------------------------------------------------ step 1
export async function assumptions({ idea, lang }) {
  await delay();
  if (isShowcase(idea)) {
    return {
      title: "Roast Room: provjera ideje prije ulaganja",
      oneLiner: "AI rastavlja ideju na pretpostavke i ne pušta dalje dok student ne donese dokaze od stvarnih kupaca.",
      customer: "Studenti i mladi do 30 u Hrvatskoj s konkretnom idejom, koji još nisu uložili puno vremena ni novca.",
      assumptions: withRisk([
        { text: "Studenti će stvarno izaći i napraviti test (npr. 5 razgovora) kad im alat to zada, umjesto da odustanu na zaključanom koraku.", type: "customer", impact: 5, uncertainty: 5, why: "Cijela petlja ovisi o tome da netko donese dokaz. Bez toga je Roast Room još jedan chatbot." },
        { text: "Netko će za ovo platiti: fakulteti ili studentski programi licencu, ili studenti pretplatu od oko 5 € mjesečno.", type: "pay", impact: 5, uncertainty: 4, why: "Ni jedan razgovor o plaćanju još nije obavljen." },
        { text: "Studenti s idejom žele kritičku provjeru prije gradnje, a ne samo potvrdu da je ideja dobra.", type: "problem", impact: 5, uncertainty: 4, why: "Ako većina traži potvrdu, proizvod koji 'roasta' neće se koristiti." },
        { text: "Studenti danas ideju provjeravaju uglavnom kod prijatelja i obitelji, a ne kod nepoznatih kupaca.", type: "customer", impact: 4, uncertainty: 3, why: "To je problem koji rješavamo. Imamo samo anegdote, ne podatke." },
        { text: "Do studenata s idejom dolazimo kroz kolegije iz poduzetništva, studentske inkubatore i fakultetske Discord servere.", type: "channel", impact: 4, uncertainty: 3, why: "Kanal još nije testiran ni jednom objavom." },
        { text: "AI može pouzdano rastaviti ideju na pretpostavke i označiti dokaze (podatak, AI procjena, dokaz) bez izmišljanja tržišnih brojki.", type: "feasibility", impact: 4, uncertainty: 3, why: "Brief izazova to izričito traži. Treba provjeriti na stvarnim idejama." },
        { text: "Studenti žele raditi na hrvatskom i ne traže alat na engleskom.", type: "other", impact: 3, uncertainty: 2, why: "Jezik mijenja cijeli dizajn testa i skripte." },
      ]),
    };
  }
  const s = subject(idea);
  if (en(lang)) {
    return {
      title: s.slice(0, 60) || "Your idea",
      oneLiner: `Idea under test: ${s}.`,
      customer: "The people who have the problem most often, as described in the idea.",
      assumptions: withRisk([
        { text: "The target users have the problem you describe often enough, and painfully enough, that they already try to solve it themselves.", type: "problem", impact: 5, uncertainty: 5, why: "If nobody is working around the problem today, there is no pull." },
        { text: "They are willing to pay for a solution with money, not just with a compliment.", type: "pay", impact: 5, uncertainty: 4, why: "Nobody has been asked for money yet." },
        { text: "You know exactly who the first customer is: who has the problem most often and where to find them.", type: "customer", impact: 4, uncertainty: 4, why: "A vague customer makes every test vague." },
        { text: "You can reach the first 20 users without paid advertising.", type: "channel", impact: 4, uncertainty: 3, why: "A channel you have never posted in is a guess." },
        { text: "The simplest version can be delivered by hand within a week.", type: "feasibility", impact: 3, uncertainty: 3, why: "Manual delivery is the cheapest way to learn." },
        { text: "Users see today's workarounds as insufficient, not as good enough.", type: "other", impact: 4, uncertainty: 2, why: "Good enough beats better when switching costs effort." },
      ]),
    };
  }
  return {
    title: s.slice(0, 60) || "Tvoja ideja",
    oneLiner: `Ideja koju provjeravamo: ${s}.`,
    customer: "Ljudi koji opisani problem imaju najčešće, kako ga ideja opisuje.",
    assumptions: withRisk([
      { text: "Ciljani korisnici imaju problem koji opisuješ dovoljno često i dovoljno bolno da ga već sami pokušavaju riješiti.", type: "problem", impact: 5, uncertainty: 5, why: "Ako danas nitko ne improvizira rješenje, nema povlačenja s tržišta." },
      { text: "Spremni su za rješenje platiti novcem, a ne samo pohvalom.", type: "pay", impact: 5, uncertainty: 4, why: "Nitko još nije bio pitan za novac." },
      { text: "Točno znaš tko je prvi kupac: tko ima problem najčešće i gdje ga naći.", type: "customer", impact: 4, uncertainty: 4, why: "Nejasan kupac čini svaki test nejasnim." },
      { text: "Do prvih 20 korisnika možeš doći bez plaćenog oglašavanja.", type: "channel", impact: 4, uncertainty: 3, why: "Kanal u kojem nikad nisi objavio je nagađanje." },
      { text: "Najjednostavniju verziju možeš isporučiti ručno u tjedan dana.", type: "feasibility", impact: 3, uncertainty: 3, why: "Ručna isporuka je najjeftiniji način učenja." },
      { text: "Korisnici današnje improvizacije doživljavaju kao nedovoljne, a ne kao 'dovoljno dobre'.", type: "other", impact: 4, uncertainty: 2, why: "'Dovoljno dobro' pobjeđuje 'bolje' kad prelazak košta truda." },
    ]),
  };
}

// ------------------------------------------------------------------ step 2
export async function questions({ idea, assumption, lang }) {
  await delay();
  if (isShowcase(idea) && assumption?.type === "customer" && /test|razgovor/i.test(assumption?.text || "")) {
    return { questions: [
      { id: "q1", q: "Kad si zadnji put dobio zadatak (kolegij, natječaj, mentor) da razgovaraš s nepoznatim potencijalnim kupcem? Jesi li to napravio i koliko razgovora si obavio?", why: "Prošlo ponašanje pokazuje hoće li zaključani korak biti prepreka ili poticaj." },
      { id: "q2", q: "Koliko studenata s idejom poznaješ koji su ikad o toj ideji razgovarali s nekim koga ne poznaju? Imena, ne postotci.", why: "Ako je broj nula, test je za njih prvi put u životu, a ne rutina." },
      { id: "q3", q: "Što se dogodilo zadnji put kad ti je netko rekao da ideja ne valja? Što si napravio sljedeći dan?", why: "Pokazuje što se događa nakon negativnog signala, a to je srž petlje." },
      { id: "q4", q: "Koliko sati tjedno sad trošiš na ideju i na što točno?", why: "Trošak testa mjeri se u tim satima. Ako ih je nula, ni test se neće dogoditi." },
    ] };
  }
  const a = assumption?.text || "";
  if (en(lang)) {
    return { questions: [
      { id: "q1", q: `When did you last see this happen with a real person: "${a}"? Who was it and what exactly did they do?`, why: "A concrete episode beats a belief. If there is no episode, this is still a guess." },
      { id: "q2", q: "What do those people do about it today? Name the tool, workaround or person they use, and what it costs them in time or money.", why: "Today's workaround shows how much the problem is worth to them." },
      { id: "q3", q: "How many of them have you spoken to who are not friends or family? What did the last one say, in their words?", why: "Friends are polite. Strangers are data." },
      { id: "q4", q: "What have you already tried to check this, and what came back?", why: "Separates what you know from what you hope." },
    ] };
  }
  return { questions: [
    { id: "q1", q: `Kad si zadnji put vidio da se ovo dogodilo stvarnoj osobi: „${a}”? Tko je to bio i što je točno napravio?`, why: "Konkretan događaj vrijedi više od uvjerenja. Ako događaja nema, ovo je još uvijek nagađanje." },
    { id: "q2", q: "Što ti ljudi danas rade s tim problemom? Navedi alat, improvizaciju ili osobu kojoj se obraćaju i koliko ih to košta vremena ili novca.", why: "Današnja improvizacija pokazuje koliko im problem vrijedi." },
    { id: "q3", q: "S koliko si ih razgovarao, a da nisu prijatelji ni obitelj? Što je zadnji rekao, njegovim riječima?", why: "Prijatelji su pristojni. Nepoznati su podatak." },
    { id: "q4", q: "Što si već probao da ovo provjeriš i što je ispalo?", why: "Razdvaja ono što znaš od onoga čemu se nadaš." },
  ] };
}

// ------------------------------------------------------------------ step 3
const ALT_HR = (kind) => [
  { kind: "interviews", strength: 4, why: "Pet razgovora o prošlom ponašanju daje najčvršći signal bez ijednog eura." },
  { kind: "preorder", strength: 3, why: "Predbilježba ili polog je novac, a novac ne laže. Traži barem skicu ponude." },
  { kind: "landing", strength: 2, why: "Prijava e-mailom je slab oblik obveze, ali je ponašanje, ne mišljenje." },
  { kind: "survey", strength: 1, why: "Anketa je najslabija: ljudi odgovaraju što misle da bi napravili, ne što rade. Koristi je zadnju, i samo za opis uzorka." },
].filter((x) => x.kind !== kind);
const ALT_EN = (kind) => [
  { kind: "interviews", strength: 4, why: "Five conversations about past behaviour give the strongest signal for zero money." },
  { kind: "preorder", strength: 3, why: "A deposit or pre-order is money, and money does not flatter. Needs at least a sketched offer." },
  { kind: "landing", strength: 2, why: "An email signup is a weak commitment, but it is behaviour, not opinion." },
  { kind: "survey", strength: 1, why: "A survey is the weakest: people report what they think they would do, not what they do. Use it last, and only to describe the sample." },
].filter((x) => x.kind !== kind);

export async function test({ idea, assumption, answers, lang }) {
  await delay();
  const said = (answers || []).map((x) => String(x.a || "").trim()).filter(Boolean);
  const first = said[0] ? said[0].slice(0, 140) : "";
  if (isShowcase(idea)) {
    return {
      known: [
        ...(first ? [{ text: `Osnivač navodi: „${first}”`, tag: "podatak" }] : []),
        { text: "Studenti će odraditi test kad im ga alat zada.", tag: "pretpostavka" },
        { text: "Negativan signal vodi do prilagodbe ideje, a ne do odustajanja.", tag: "pretpostavka" },
      ],
      test: {
        kind: "interviews", strength: 4,
        title: "5 razgovora sa studentima koji imaju ideju",
        why: "Pretpostavka je o ponašanju, pa je jedini dobar dokaz prošlo ponašanje. Anketa bi dala uljudne odgovore.",
        steps: [
          "Nađi 5 studenata koji trenutno imaju ideju za posao (ne prijatelje iz tima).",
          "Razgovor od 15 minuta, uživo ili na pozivu. Ne spominji Roast Room dok ne završiš pitanja.",
          "Zapiši doslovne odgovore odmah nakon razgovora u bilješke (jedan dokument po osobi).",
          "Na kraju svakog razgovora zatraži konkretnu obvezu: termin razgovora s njihovim prvim nepoznatim kupcem u sljedećih 7 dana.",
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
        who: "Studenti (bilo koji fakultet) koji imaju konkretnu ideju i još nisu krenuli graditi. Ne članovi tima, ne bliski prijatelji.",
        where: [
          { category: "Kolegiji iz poduzetništva (prijedlog, provjeri)", examples: ["Algebra, kolegij Poduzetništvo", "EFZG, Poduzetništvo 1", "FER, Startup kolegij"] },
          { category: "Studentski inkubatori i udruge (prijedlog, provjeri)", examples: ["ZIP (Zagrebački inkubator poduzetništva)", "eSTUDENT", "SPOCK"] },
          { category: "Online grupe studenata (prijedlog, provjeri)", examples: ["Facebook grupe po fakultetu", "Discord serveri fakulteta", "r/croatia, r/CroIT"] },
        ],
        sample: 5,
        criterion: "Najmanje 3 od 5 studenata su u zadnjih 6 mjeseci već razgovarali s nepoznatim potencijalnim kupcem o svojoj ideji ILI na kraju razgovora dogovore konkretan termin takvog razgovora u sljedećih 7 dana.",
        deadlineDays: 5,
        alternatives: ALT_HR("interviews"),
      },
    };
  }
  const a = assumption?.text || "";
  if (en(lang)) {
    return {
      known: [
        ...(first ? [{ text: `Founder reports: "${first}"`, tag: "podatak" }] : []),
        { text: a, tag: "pretpostavka" },
      ],
      test: {
        kind: "interviews", strength: 4,
        title: "5 past-behaviour interviews with the target customer",
        why: "The assumption is about what people do and pay for. Past behaviour is the strongest evidence you can get for free in a week.",
        steps: [
          "Find 5 people who match the customer description and are not friends or family.",
          "15-minute conversation. Do not pitch. Ask only about the past.",
          "Write down verbatim answers right after each conversation, one note per person.",
          "End each conversation by asking for a concrete next step (an intro, their time, a deposit).",
          "Paste the notes here. The tool tags each conclusion as data, AI estimate or evidence against the criterion.",
        ],
        script: [
          "When did this problem last happen to you? Walk me through it.",
          "What did you do about it? What did it cost you in time or money?",
          "Have you ever paid for anything to solve it? What, and how much?",
          "Who else did you talk to about it?",
          "What would have to be true for you to try something new for this?",
        ],
        who: "People who hit the problem in the last 30 days, found outside your own circle.",
        where: [
          { category: "Online communities (suggestion, verify)", examples: ["Subreddits on the topic", "Facebook groups", "Discord servers"] },
          { category: "Physical places (suggestion, verify)", examples: ["Faculty hallways", "Co-working spaces", "Events on the topic"] },
        ],
        sample: 5,
        criterion: "At least 3 of 5 had the problem in the last 30 days, tried to solve it, and spent time or money on it (state how much).",
        deadlineDays: 7,
        alternatives: ALT_EN("interviews"),
      },
    };
  }
  return {
    known: [
      ...(first ? [{ text: `Osnivač navodi: „${first}”`, tag: "podatak" }] : []),
      { text: a, tag: "pretpostavka" },
    ],
    test: {
      kind: "interviews", strength: 4,
      title: "5 razgovora o prošlom ponašanju s ciljanim kupcem",
      why: "Pretpostavka je o tome što ljudi rade i za što plaćaju. Prošlo ponašanje je najjači dokaz koji možeš dobiti besplatno u tjedan dana.",
      steps: [
        "Nađi 5 ljudi koji odgovaraju opisu kupca i nisu prijatelji ni obitelj.",
        "Razgovor od 15 minuta. Ne pitchaj. Pitaj samo o prošlosti.",
        "Zapiši doslovne odgovore odmah nakon razgovora, jedna bilješka po osobi.",
        "Završi svaki razgovor traženjem konkretnog sljedećeg koraka (preporuka, termin, polog).",
        "Zalijepi bilješke ovdje. Alat označava što je podatak, što AI procjena, a što dokaz prema kriteriju.",
      ],
      script: [
        "Kad ti se ovaj problem zadnji put dogodio? Provedi me kroz to.",
        "Što si napravio? Koliko te to koštalo vremena ili novca?",
        "Jesi li ikad išta platio da to riješiš? Što i koliko?",
        "S kim si još o tome razgovarao?",
        "Što bi moralo biti istina da probaš nešto novo za to?",
      ],
      who: "Ljudi koji su problem imali u zadnjih 30 dana, pronađeni izvan tvog kruga.",
      where: [
        { category: "Online zajednice (prijedlog, provjeri)", examples: ["Subredditi o temi", "Facebook grupe", "Discord serveri"] },
        { category: "Fizička mjesta (prijedlog, provjeri)", examples: ["Hodnici fakulteta", "Coworking prostori", "Događaji o temi"] },
      ],
      sample: 5,
      criterion: "Najmanje 3 od 5 su u zadnjih 30 dana imali problem, pokušali ga riješiti i na to potrošili vrijeme ili novac (navedi koliko).",
      deadlineDays: 7,
      alternatives: ALT_HR("interviews"),
    },
  };
}

// ------------------------------------------------------------------ step 4
const STRENGTH = { interviews: 4, preorder: 3, landing: 2, survey: 1 };

export async function evaluate({ idea, assumption, test, evidence, lang }) {
  await delay();
  const files = Array.isArray(evidence?.files) ? evidence.files : [];
  const all = [String(evidence?.text || ""), ...files.map((f) => String(f?.text || ""))].join("\n");
  const lines = all.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const quote = (lines.find((l) => l.length > 12) || lines[0] || "").slice(0, 120);
  const neg = /\bne bi\b|nema problem|nikad|never|wouldn't|nije mi problem/i.test(all);
  const pay = /platio|platila|plaća|kupio|kupila|pretplat|polog|paid|bought|subscrib|deposit/i.test(all);
  const empty = lines.length === 0;
  const verdict = empty ? "nejasno" : pay ? "potvrdjeno" : neg ? "opovrgnuto" : "nejasno";
  const strength = STRENGTH[test?.kind] || 2;
  // one paragraph per conversation is the convention the UI asks for; fall back to line count
  const blocks = all.split(/\r?\n\s*\r?\n/).map((b) => b.trim()).filter((b) => b.length > 30).length;
  const n = Math.max(1, Math.min(10, blocks || files.length || Math.round(lines.length / 6) || 1));
  const E = en(lang);
  const conclusions = [];
  if (!empty) conclusions.push({ text: E ? "Evidence contains a first-hand statement." : "Dokazi sadrže iskaz iz prve ruke.", tag: "podatak", source: `„${quote}”` });
  else conclusions.push({ text: E ? "No evidence text was provided." : "Nije priložen nikakav tekst dokaza.", tag: "podatak", source: E ? "(empty upload)" : "(prazan unos)" });
  if (pay) conclusions.push({ text: E ? "At least one person reports having paid or committed money, which counts toward the criterion." : "Barem jedna osoba navodi da je platila ili obvezala novac, što se računa prema kriteriju.", tag: "dokaz", source: `„${quote}”` });
  if (neg && !pay) conclusions.push({ text: E ? "At least one person states the problem does not occur or they would not act on it." : "Barem jedna osoba navodi da se problem ne događa ili da ne bi ništa poduzela.", tag: "podatak", source: `„${quote}”` });
  conclusions.push({ text: E ? `Based on the volume of notes, this looks like about ${n} conversation(s). That is my inference, not a count you gave.` : `Po količini bilješki ovo izgleda kao otprilike ${n} razgovor(a). To je moja procjena, ne tvoj broj.`, tag: "ai_procjena", source: E ? "inferred from the evidence length" : "procijenjeno iz duljine dokaza" });
  conclusions.push({ text: E ? "People from your own circle tend to answer politely; the pattern here may be softer than the market." : "Ljudi iz vlastitog kruga odgovaraju uljudno; obrazac ovdje može biti blaži nego na tržištu.", tag: "ai_procjena", source: E ? "general inference" : "opća procjena" });
  const summary = E
    ? ({ potvrdjeno: "The evidence includes paid or committed behaviour and meets the pre-registered criterion for this sample.", opovrgnuto: "The evidence points the other way: the people you spoke to do not show the behaviour the assumption needs.", nejasno: "The evidence is too thin or too mixed to decide. Treat the assumption as still untested." })[verdict]
    : ({ potvrdjeno: "Dokazi uključuju plaćeno ili obvezano ponašanje i zadovoljavaju unaprijed zadani kriterij za ovaj uzorak.", opovrgnuto: "Dokazi pokazuju suprotno: ljudi s kojima si razgovarao ne pokazuju ponašanje koje pretpostavka traži.", nejasno: "Dokazi su pretanki ili premiješani za odluku. Pretpostavka ostaje neprovjerena." })[verdict];
  const caveat = E
    ? `${n} conversation(s) is not a market. This shows what these people did, not what everyone will do. Friends and family do not count toward the criterion.`
    : `${n} razgovor(a) nije tržište. Ovo pokazuje što su ti ljudi napravili, ne što će svi napraviti. Prijatelji i obitelj ne ulaze u kriterij.`;
  const nextStep = E
    ? (verdict === "potvrdjeno" ? "Move to the next riskiest assumption. Keep these notes in the evidence log." : verdict === "opovrgnuto" ? "Reframe the assumption with what you heard and roast it again. Do not build yet." : "Collect the missing pieces: names, dates, amounts. Then re-submit.")
    : (verdict === "potvrdjeno" ? "Prijeđi na sljedeću najrizičniju pretpostavku. Bilješke ostaju u dnevniku dokaza." : verdict === "opovrgnuto" ? "Preformuliraj pretpostavku prema onome što si čuo i roastaj je ponovno. Još ne gradi." : "Prikupi što nedostaje: imena, datume, iznose. Zatim predaj ponovno.");
  return { conclusions, verdict, criterionMet: verdict === "potvrdjeno", strength, summary, caveat, nextStep };
}
