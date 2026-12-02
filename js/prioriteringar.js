/* =================================================================
   PRIORITERINGAR — DATA till "Det viktigaste först"
   =================================================================
   Fem exempel med fem åtgärder vardera. Effekt och kostnad (1–5) är
   illustrativa bedömningar, inte mätvärden, och står så i bildtexten.
   Åtgärderna står i ordning efter effekt, störst först. Vid lika
   effekt står den billigaste först.

   Det första exemplet ("grund") står också i index.html, så att
   skissen går att läsa utan skript. Ändras det här ska index.html
   följa med; kontrollera_publicering.py --lokalt jämför dem.

   Varje åtgärd har fält för källa och verifierad. verifierad: false
   betyder att uppgiften inte är bekräftad av innehavaren. Det gäller
   särskilt raderna som återger krav i lag eller föreskrift.

   Formkrav. js/main.js använder exemplen bara om allt här stämmer;
   annars står det fasta exemplet i index.html kvar och listan
   "Exempel för" visas inte:
   - exempel: icke-tom lista utan luckor; varje exempel har id och
     etikett som text, id förekommer en gång, not och alternativ är
     text eller null
   - åtgärder: exakt fem utan luckor, namn som text, effekt och
     kostnad heltal 1–5
   - standard, varje värde i från_val och varje alternativ pekar på
     ett exempel som finns
   Ett dubbelt kommatecken i en lista räknas som en lucka.

   Lästa i originaltext 2026-11-16:
   - Cybersäkerhetslag (2025:1506) 2 kap. 2 och 4–6 §§
   - MCFFS 2026:11, 3 kap. 5 § och 4 kap. 1 §
   - NCSC, Cybersäkerhet i Sverige 2022 – Rekommenderade
     säkerhetsåtgärder, åtgärd 1, 2, 5, 10 och 11
   - NCSC (Storbritannien), Cyber Essentials Supply Chain Playbook,
     steg 1–7
   Sedda bara i sökresultat och utdrag, inte lästa i sin helhet:
   - NCSC (Storbritannien), Exercise in a Box
   Inte lästa i original vid ändringen 2026-12-02:
   - CIS Controls v8, implementeringsgrupp 1, kontroll 14
     (säkerhetsmedvetenhet och utbildning)
   - Dataskyddsförordningen art. 33 (anmälan av personuppgiftsincident)
   Siffran från SSF och Demoskop (december 2025) står också i
   js/situationer.js och är bekräftad av innehavaren.
   ================================================================= */
const PRIORITERINGAR = {
  standard: "grund",

  /* Panelerna och ärendena på sidan pekar på var sitt exempel.
     NIS2-guiden skickar "val-2" när verksamheten sannolikt inte
     omfattas direkt, annars "val-1". */
  från_val: {
    "val-1": "nis2",
    "val-2": "krav",
    "val-3": "grund",
    "val-4": "incident"
  },

  exempel: [
    {
      id: "grund",
      etikett: "Ett litet företag som vill få ordning",
      not: null,
      alternativ: null,
      åtgärder: [
        { namn: "Automatiska säkerhetsuppdateringar", effekt: 5, kostnad: 1, källa: "NCSC 2022, åtgärd 1", verifierad: false },
        { namn: "Flerfaktorsinloggning och lösenordshanterare för viktiga system", effekt: 5, kostnad: 2, källa: "NCSC 2022, åtgärd 2", verifierad: false },
        { namn: "Backup som testats genom återläsning", effekt: 4, kostnad: 2, källa: "NCSC 2022, åtgärd 5", verifierad: false },
        { namn: "Övervakning dygnet runt", effekt: 4, kostnad: 5, källa: "NCSC 2022, åtgärd 10", verifierad: false },
        { namn: "Lär alla i verksamheten känna igen nätfiske och bedrägerier", effekt: 3, kostnad: 1, källa: "CIS Controls v8, IG1, kontroll 14; SSF och Demoskop, december 2025", verifierad: false }
      ]
    },
    {
      id: "nis2",
      etikett: "En verksamhet som kan omfattas av cybersäkerhetslagen",
      not: "Omfattas ni, krävs allt utom certifieringen av lagen och föreskrifterna. Exemplet visar i vilken ordning, inte vad som kan väljas bort.",
      alternativ: null,
      åtgärder: [
        { namn: "Avgör om ni omfattas av CSL (NIS2)", effekt: 5, kostnad: 1, källa: "Cybersäkerhetslag (2025:1506) 2 kap. 2 §", verifierad: false },
        { namn: "Utse samordnare och utbilda ledningen", effekt: 5, kostnad: 2, källa: "Utbildning: cybersäkerhetslag (2025:1506) 2 kap. 4 §. Samordnare: MCFFS 2026:11, 3 kap. 5 §", verifierad: false },
        { namn: "Incidentrutin för 24 och 72 timmar", effekt: 4, kostnad: 2, källa: "Cybersäkerhetslag (2025:1506) 2 kap. 5–6 §§", verifierad: false },
        { namn: "Säkerhetskrav i nya leverantörsavtal och, där det går, i befintliga", effekt: 4, kostnad: 4, källa: "MCFFS 2026:11, 4 kap. 1 §", verifierad: false },
        { namn: "Certifiering mot ISO 27001", effekt: 3, kostnad: 5, källa: "Krävs inte av lagen", verifierad: false }
      ]
    },
    {
      id: "krav",
      etikett: "En leverantör som får krav från kunder",
      not: null,
      alternativ: "inkop",
      åtgärder: [
        { namn: "Samla kraven ni fått och läs reglerna kunden själv lyder under", effekt: 5, kostnad: 1, källa: "MCFFS 2026:11, 4 kap. 1 §", verifierad: false },
        { namn: "Färdigt svarsunderlag med bevis", effekt: 4, kostnad: 2, källa: "Egen bedömning", verifierad: false },
        { namn: "Grundskydd: uppdateringar, flerfaktorsinloggning och testad backup", effekt: 4, kostnad: 3, källa: "NCSC 2022, åtgärd 1, 2 och 5", verifierad: false },
        { namn: "Policy som beskriver hur ni faktiskt arbetar", effekt: 3, kostnad: 3, källa: "Egen bedömning", verifierad: false },
        { namn: "Certifiering mot ISO 27001", effekt: 3, kostnad: 5, källa: "Egen bedömning", verifierad: false }
      ]
    },
    {
      id: "inkop",
      etikett: "En verksamhet som ställer krav på leverantörer",
      not: null,
      alternativ: "krav",
      åtgärder: [
        { namn: "Lista leverantörerna och vilka ni är mest beroende av", effekt: 5, kostnad: 1, källa: "NCSC (UK) Supply Chain Playbook, steg 1–2", verifierad: false },
        { namn: "Samma grundkrav i alla nya avtal, anpassade efter leverantörens storlek", effekt: 4, kostnad: 2, källa: "NCSC (UK) Supply Chain Playbook, steg 3 och 6", verifierad: false },
        { namn: "Komplettera de viktigaste befintliga avtalen", effekt: 4, kostnad: 3, källa: "MCFFS 2026:11, 4 kap. 1 §", verifierad: false },
        { namn: "Följ upp att kraven uppfylls hos de viktigaste", effekt: 3, kostnad: 4, källa: "NCSC (UK) Supply Chain Playbook, steg 7", verifierad: false },
        { namn: "Revision på plats hos alla leverantörer", effekt: 3, kostnad: 5, källa: "Egen bedömning", verifierad: false }
      ]
    },
    {
      id: "incident",
      etikett: "En verksamhet som vill vara redo för en incident",
      not: null,
      alternativ: null,
      åtgärder: [
        { namn: "Kontaktlista: vem larmar och vem bestämmer", effekt: 5, kostnad: 1, källa: "NCSC 2022, åtgärd 11", verifierad: false },
        { namn: "Kort scenarioövning", effekt: 4, kostnad: 2, källa: "NCSC 2022, åtgärd 11; NCSC (UK) Exercise in a Box", verifierad: false },
        { namn: "Backup som testats genom återläsning", effekt: 4, kostnad: 3, källa: "NCSC 2022, åtgärd 5", verifierad: false },
        { namn: "Övervakning dygnet runt", effekt: 4, kostnad: 5, källa: "NCSC 2022, åtgärd 10", verifierad: false },
        { namn: "Ta reda på vart ni anmäler och inom vilken tid", effekt: 3, kostnad: 2, källa: "Cybersäkerhetslag (2025:1506) 2 kap. 5–6 §§; dataskyddsförordningen art. 33", verifierad: false }
      ]
    }
  ]
};

/* Låst mot ändring. Texten ska vara exakt den som står här, oavsett
   vad annan kod på sidan gör efteråt. */
(function frys(o) {
  Object.getOwnPropertyNames(o).forEach(function (k) {
    if (o[k] && typeof o[k] === 'object') { frys(o[k]); }
  });
  return Object.freeze(o);
})(PRIORITERINGAR);
