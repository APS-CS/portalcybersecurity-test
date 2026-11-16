/* =================================================================
   NIS2-GUIDEN — REGLER
   =================================================================
   Underlag till de tre frågorna i panelen "Vi kan beröras av NIS2".
   Guiden ger aldrig ett besked. Den svarar bara "sannolikt" eller
   "behöver bedömas", och verksamhetsutövaren bedömer själv.

   verifierad: true — innehavaren bekräftade reglerna 2026-11-15, efter
   att en AI-assistent samma dag hade jämfört dem med källorna nedan.
   Källorna är inte kontrollerade av någon annan. Sätt flaggan till false
   om reglerna ändras och inte har setts över på nytt; guiden visar då
   en utkastrad.

   Källor:
   - Cybersäkerhetslag (2025:1506) 2 § 13, 3–9 §§ (lagen.nu)
   - Cybersäkerhetsförordning (2025:1507) 7–9 §§, tillsyn per sektor
     (lagen.nu, återgiven som sammanfattning, inte läst i originaltext)
   - Kommissionens rekommendation 2003/361/EG, bilagan artikel 2 och 3
     (EUR-Lex)
   - NIS 2-direktivet (2022/2555), bilaga I och II (EUR-Lex)

   Inte lästa: föreskrifter om ytterligare kriterier för när en
   verksamhet omfattas och är väsentlig (troligen MCFFS 2026:1), och
   uppdelningen mellan de sex länsstyrelserna.
   ================================================================= */
const NIS2_REGLER = {
  verifierad: true,
  lästes: "2026-11-15",

  /* Storlek enligt 2003/361/EG artikel 2. Lagen räknar bort artikel 3.4
     (offentlig kontroll). Medelstort: färre än 250 anställda och högst
     50 miljoner euro i omsättning eller högst 43 miljoner euro i
     balansomslutning. Litet: färre än 50 anställda och högst 10 miljoner
     euro i omsättning eller balansomslutning. Allt däröver är stort. */
  storlek: [
    { id: "liten",     etikett: "Färre än 50 anställda och högst 10 miljoner euro i omsättning eller balansomslutning" },
    { id: "medelstor", etikett: "Varken liten eller stor, till exempel 50–249 anställda" },
    { id: "stor",      etikett: "Minst 250 anställda, eller över 50 miljoner euro i omsättning och över 43 miljoner euro i balansomslutning" }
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
    { id: "tillverkning", etikett: "Tillverkning av vissa varor (maskiner, elektronik, fordon, medicintekniska produkter)", bilaga: 2,
      tillsyn: "Beror på varan: Läkemedelsverket (medicintekniska produkter), Transportstyrelsen (fordon och andra transportmedel) eller länsstyrelserna (elektronik, elapparatur, maskiner)" },
    { id: "digitala",     etikett: "Digitala leverantörer",                       bilaga: 2, tillsyn: "Post- och telestyrelsen" },
    { id: "forskning",    etikett: "Forskning",                                   bilaga: 2, tillsyn: "Länsstyrelserna (en av sex, beroende på region)" },
    { id: "ingen",        etikett: "Ingen av dessa",                              bilaga: null, tillsyn: null },
    { id: "osaker",       etikett: "Vet inte",                                    bilaga: null, tillsyn: null }
  ],

  /* Utfall. Ordningen avgör: den första regel som stämmer gäller.
     koncern: "ja" betyder att företaget ingår i en koncern, och då
     räknas anknutna företag samman (2003/361/EG artikel 3). Statliga
     myndigheter och kommuner omfattas oavsett storlek (3 §), men
     vilka som omfattas avgörs av lag och förordning, så de ger
     "Behöver bedömas". */
  utfall: [
    { om: { sektor: "osaker" },                                   status: "Behöver bedömas" },
    { om: { sektor: "offentlig" },                                status: "Behöver bedömas" },
    { om: { sektor: "kommun" },                                   status: "Behöver bedömas" },
    { om: { koncern: "ja", storlek: "liten" },                    status: "Behöver bedömas" },
    { om: { koncern: "osaker", storlek: "liten" },                status: "Behöver bedömas" },
    { om: { sektor: "ingen" },                                    status: "Sannolikt inte direkt omfattad", vidare: "val-2" },
    { om: { storlek: "liten" },                                   status: "Sannolikt inte direkt omfattad", vidare: "val-2" },
    { om: { bilaga: 1, storlek: "stor" },                         status: "Sannolikt väsentlig" },
    { om: { bilaga: 1, storlek: "medelstor" },                    status: "Sannolikt viktig" },
    { om: { bilaga: 2 },                                          status: "Sannolikt viktig" }
  ],

  /* Står alltid under resultatet. */
  förbehåll: "Det här är en fingervisning, inte ett besked. Verksamhetsutövaren bedömer själv om lagen gäller. Vissa verksamheter omfattas oavsett storlek.",
  vidare_text: "Men era kunder kan ställa krav."
};
