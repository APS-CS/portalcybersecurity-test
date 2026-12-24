/* =================================================================
   NIS2-GUIDEN — REGLER
   =================================================================
   Underlag till de tre frågorna på tjanster/nis2-cybersakerhetslagen.html.
   Guiden ger ingen bedömning av den enskilda verksamheten. Den svarar
   "sannolikt" eller att det inte går att avgöra, och verksamhetsutövaren
   bedömer själv. Undantaget är kommuner och regioner, som omfattas
   direkt av lagen (3 § 2 p.); där svarar guiden "Ni omfattas".
   Under rubriken visas en kort förklaring och, för svar som säger att
   verksamheten omfattas, en kort lista över vad det innebär.

   Sätt verifierad till false om reglerna ändras och inte har setts
   över på nytt. Guiden visar då en utkastrad.

   Formkrav. js/main.js visar guiden bara om allt här stämmer; annars
   visas ingen guide alls, hellre än en som svarar fel:
   - sektorer och storlek: icke-tomma listor utan luckor, varje post
     med id och etikett som text, sektorer med tillsyn som text eller null
   - utfall: icke-tom lista utan luckor, varje post med om (ett objekt)
     och status (text), och förklaring, förbehåll och vidare som text
     eller null, och punkter som en icke-tom lista med text utan luckor
     eller null. Ett förbehåll i en utfallspost ersätter det allmänna;
     det används där lagen säger att verksamheten omfattas.
   - förbehåll och vidare_text: text. vidare är id för det avsnitt på
     samma sida som länken vidare_text går till
   - punkter_text: text, om något utfall har punkter
   Ett dubbelt kommatecken i en lista ([a, , b]) räknas som en lucka.

   Källor:
   - Cybersäkerhetslag (2025:1506) 2 § 13, 3–9 §§; 3, 8, 9, 12 och
     14 §§ lästa 2026-12-02 i lagen.nu:s återgivning, inte i SFS
   - Cybersäkerhetsförordning (2025:1507) 7–9 §§
   - Kommissionens rekommendation 2003/361/EG, bilagan artikel 2 och 3
   - NIS 2-direktivet (2022/2555), bilaga I och II
   ================================================================= */
const NIS2_REGLER = {
  /* false sedan 2026-12-02: svaren för kommuner, regioner och statliga
     myndigheter är ändrade och inte avstämda mot SFS av innehavaren. */
  verifierad: false,
  lästes: "2026-12-02",

  /* Storlek enligt 2003/361/EG artikel 2. Lagen räknar bort artikel 3.4
     (offentlig kontroll). Medelstort: färre än 250 anställda och högst
     50 miljoner euro i omsättning eller högst 43 miljoner euro i
     balansomslutning. Litet: färre än 50 anställda och högst 10 miljoner
     euro i omsättning eller balansomslutning. Allt däröver är stort.
     Valen visar bara antal anställda, för att vara lätta att förstå
     (ägarens beslut 2026-12-05). Ett företag med få anställda men stor
     omsättning och balansomslutning kan därför välja en för liten storlek;
     förbehållet säger att svaret är en fingervisning. */
  storlek: [
    { id: "liten",     etikett: "Färre än 50 anställda" },
    { id: "medelstor", etikett: "50–249 anställda" },
    { id: "stor",      etikett: "250 anställda eller fler" }
  ],

  /* Sektorer enligt bilaga I (bilaga: 1) och II (bilaga: 2) till
     direktivet, med de svenska tilläggen kommuner och regioner (3 §)
     och enskilda utbildningsanordnare med examenstillstånd (4 §).
     Tillsyn enligt 7–9 §§ cybersäkerhetsförordningen. */
  sektorer: [
    { id: "energi",       etikett: "Energi",                                      bilaga: 1, tillsyn: "Statens energimyndighet" },
    { id: "transport",    etikett: "Transport",                                   bilaga: 1, tillsyn: "Transportstyrelsen" },
    { id: "bank",         etikett: "Bank och finansmarknad",                      bilaga: 1, tillsyn: "Finansinspektionen" },
    { id: "vard",         etikett: "Hälso- och sjukvård",                         bilaga: 1, tillsyn: "Inspektionen för vård och omsorg (vårdgivare) eller Läkemedelsverket (övriga)" },
    { id: "vatten",       etikett: "Dricksvatten och avloppsvatten",              bilaga: 1, tillsyn: "Livsmedelsverket" },
    { id: "digital",      etikett: "Digital infrastruktur och it-drift åt andra", bilaga: 1, tillsyn: "Post- och telestyrelsen" },
    { id: "offentlig",    etikett: "Offentlig förvaltning (statlig myndighet)",   bilaga: 1, tillsyn: "Länsstyrelserna (en av sex, beroende på region)" },
    { id: "kommun",       etikett: "Kommun eller region",                         bilaga: 1, tillsyn: "Länsstyrelsen i länet" },
    { id: "utbildning",   etikett: "Enskild utbildningsanordnare med examenstillstånd", bilaga: 1, tillsyn: "Länsstyrelserna (en av sex, beroende på region)" },
    { id: "rymd",         etikett: "Rymden",                                      bilaga: 1, tillsyn: "Post- och telestyrelsen" },
    { id: "post",         etikett: "Post- och budtjänster",                       bilaga: 2, tillsyn: "Post- och telestyrelsen" },
    { id: "avfall",       etikett: "Avfallshantering",                            bilaga: 2, tillsyn: "Länsstyrelserna (en av sex, beroende på region)" },
    { id: "kemi",         etikett: "Kemikalier",                                  bilaga: 2, tillsyn: "Länsstyrelserna (en av sex, beroende på region)" },
    { id: "livsmedel",    etikett: "Livsmedel",                                   bilaga: 2, tillsyn: "Livsmedelsverket" },
    { id: "tillverkning", etikett: "Tillverkning av fordon, maskiner, elektronik eller medicinteknik", bilaga: 2,
      tillsyn: "Läkemedelsverket (medicinteknik), Transportstyrelsen (fordon) eller länsstyrelsen (elektronik och maskiner)" },
    { id: "digitala",     etikett: "Digitala leverantörer",                       bilaga: 2, tillsyn: "Post- och telestyrelsen" },
    { id: "forskning",    etikett: "Forskning",                                   bilaga: 2, tillsyn: "Länsstyrelserna (en av sex, beroende på region)" },
    { id: "ingen",        etikett: "Ingen av dessa",                              bilaga: null, tillsyn: null },
    { id: "osaker",       etikett: "Vet inte",                                    bilaga: null, tillsyn: null }
  ],

  /* Utfall. Ordningen avgör: den första regel som stämmer gäller.
     koncern: "ja" betyder att företaget ingår i en koncern, och då
     räknas anknutna företag samman (2003/361/EG artikel 3).
     Kommuner och regioner omfattas oavsett storlek (3 § 2 p.); de är
     väsentliga om de är större än ett medelstort företag, annars viktiga
     (9 §). Statliga myndigheter omfattas bara om de fattar beslut om
     rörlighet över gränserna (3 §) eller pekas ut av regeringen (8 §),
     och flera är undantagna (12 och 14 §§); de som omfattas är
     väsentliga (9 §). Därför "Det beror på vilken myndighet ni är". */
  utfall: [
    { om: { sektor: "osaker" }, status: "Det går inte att avgöra med de här frågorna",
      förklaring: "Ta först reda på vilken sektor er verksamhet hör till." },
    { om: { sektor: "offentlig" }, status: "Det beror på vilken myndighet ni är",
      förklaring: "Lagen gäller myndigheter som fattar beslut om rörlighet över gränserna och de myndigheter som regeringen bestämmer. De som omfattas är väsentliga. Domstolar, myndigheter under riksdagen och brottsbekämpande myndigheter är undantagna." },
    { om: { sektor: "kommun", storlek: "stor" }, status: "Ni omfattas, som väsentlig verksamhetsutövare",
      förklaring: "Alla kommuner och regioner omfattas. Med minst 250 anställda är ni väsentliga.",
      punkter: ["skydda era it-system och er information", "anmäla allvarliga incidenter", "räkna med regelbundna kontroller"],
      förbehåll: "Det här är en fingervisning, inte ett besked. Vilka delar av verksamheten som omfattas behöver ni bedöma själva." },
    { om: { sektor: "kommun" }, status: "Ni omfattas, som viktig verksamhetsutövare",
      förklaring: "Alla kommuner och regioner omfattas. Med färre än 250 anställda är ni viktiga.",
      punkter: ["skydda era it-system och er information", "anmäla allvarliga incidenter", "räkna med kontroller främst när något har hänt"],
      förbehåll: "Det här är en fingervisning, inte ett besked. Vilka delar av verksamheten som omfattas behöver ni bedöma själva." },
    { om: { koncern: "ja", storlek: "liten" }, status: "Det går inte att avgöra med de här frågorna",
      förklaring: "I en koncern räknas bolagen samman, så verksamheten kan räknas som större än den är." },
    { om: { koncern: "osaker", storlek: "liten" }, status: "Det går inte att avgöra med de här frågorna",
      förklaring: "I en koncern räknas bolagen samman, så verksamheten kan räknas som större än den är." },
    { om: { sektor: "ingen" }, status: "Ni omfattas sannolikt inte av lagen", vidare: "krav-genom-avtal" },
    { om: { storlek: "liten" }, status: "Ni omfattas sannolikt inte av lagen", vidare: "krav-genom-avtal" },
    { om: { bilaga: 1, storlek: "stor" }, status: "Ni omfattas sannolikt, som väsentlig verksamhetsutövare",
      punkter: ["skydda era it-system och er information", "anmäla allvarliga incidenter", "räkna med regelbundna kontroller"] },
    { om: { bilaga: 1, storlek: "medelstor" }, status: "Ni omfattas sannolikt, som viktig verksamhetsutövare",
      punkter: ["skydda era it-system och er information", "anmäla allvarliga incidenter", "räkna med kontroller främst när något har hänt"] },
    { om: { bilaga: 2 }, status: "Ni omfattas sannolikt, som viktig verksamhetsutövare",
      punkter: ["skydda era it-system och er information", "anmäla allvarliga incidenter", "räkna med kontroller främst när något har hänt"] }
  ],

  /* Står under resultatet, utom där utfallet har ett eget förbehåll. */
  förbehåll: "Det här är en fingervisning, inte ett besked. Verksamhetsutövaren bedömer själv om lagen gäller. Vissa verksamheter omfattas oavsett storlek.",
  vidare_text: "Men era kunder kan ställa krav.",

  /* Står före listan i ett svar som har punkter. */
  punkter_text: "Det betyder att ni ska:"
};

/* Låst mot ändring. Texten och reglerna ska vara exakt de som står
   här, oavsett vad annan kod på sidan gör efteråt. */
(function frys(o) {
  Object.getOwnPropertyNames(o).forEach(function (k) {
    if (o[k] && typeof o[k] === 'object') { frys(o[k]); }
  });
  return Object.freeze(o);
})(NIS2_REGLER);
