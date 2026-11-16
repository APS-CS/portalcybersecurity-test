/* =================================================================
   SITUATIONER — DATA till "Vad stämmer bäst in på er?"
   =================================================================
   Källan till texten i de fyra panelerna på startsidan. Samma text
   står också i index.html, så att panelerna går att läsa utan
   JavaScript. Ändras något här ska index.html följa med.

   Varje faktum har fyra fält:
     text         det som står på sidan
     källa        varifrån uppgiften kommer
     verifierad   true först när innehavaren har bekräftat uppgiften
     gäller_från  datum då uppgiften börjar gälla, null om det saknas

   Texterna godkändes av innehavaren 2026-11-15. Fakta bekräftades av
   innehavaren samma dag; de är inte kontrollerade mot källan av någon
   annan.
   ================================================================= */
const SITUATIONER = [
  {
    id: "val-1",
    val: "Vi kan beröras av NIS2",
    handlar_om: "Många vet inte om de omfattas, eller om kraven når dem genom en kund.",
    faktum: {
      text: "Ledningen ska informeras om genomförandet av säkerhetsåtgärder vid behov, men minst en gång per år.",
      källa: "MCFFS 2026:11, 3 kap. 4 § p. 5",
      verifierad: true,
      gäller_från: null   // PLATSHÅLLARE: datum då föreskriften börjar gälla
    },
    tjänster: ["nis2"]
  },
  {
    id: "val-2",
    val: "Vi ställer eller får säkerhetskrav",
    handlar_om: "Säkerhetskrav kommer allt oftare i avtal och upphandlingar, både till er och från er.",
    faktum: {
      text: "Avtal som ingåtts före 1 oktober 2026 ska om möjligt kompletteras med cybersäkerhetskrav. Gäller verksamhetsutövare.",
      källa: "MCFFS 2026:11, 4 kap. 1 § andra stycket",
      verifierad: true,
      gäller_från: "2026-10-01"
    },
    tjänster: ["inkop", "genomgang"]   // ställer krav, får krav
  },
  {
    id: "val-3",
    val: "Vi vill få ordning på säkerheten",
    handlar_om: "De flesta har gjort en del, men saknar en samlad bild av vad som är viktigast.",
    faktum: {
      text: "Över hälften av små företag saknar åtgärdsplan för incidenter, och bara vart femte utbildar personalen.",
      källa: "SSF Stöldskyddsföreningen och Demoskop, december 2025",
      verifierad: true,
      gäller_från: "2025-12"
    },
    tjänster: ["genomgang", "klassning", "policyer"]
  },
  {
    id: "val-4",
    val: "Vi har haft en incident eller vill vara redo",
    handlar_om: "Har ni haft en incident eller ett tillbud? Då är det det bästa underlaget för nästa steg. Inte ännu? Då börjar vi med planen.",
    faktum: {
      text: "Tidig varning senast 24 timmar och incidentanmälan senast 72 timmar efter att incidenten bedömts som betydande. Gäller verksamhetsutövare.",
      källa: "MCFFS 2026:8, 2 kap. 3–6 §§",
      verifierad: true,
      gäller_från: null   // PLATSHÅLLARE: datum då föreskriften börjar gälla
    },
    tjänster: ["kontinuitet"]
  }
];

/* Underlag som är bekräftat men inte används på sidan ännu. */
const SITUATIONER_RESERV = [
  {
    text: "12 % av små företag (1–49 anställda) har märkt ökade kundkrav på cybersäkerhet de senaste tolv månaderna.",
    källa: "SSF Stöldskyddsföreningen och Demoskop, december 2025",
    verifierad: true,
    gäller_från: "2025-12"
  },
  {
    text: "Slutrapport ska lämnas senast en månad efter incidentanmälan.",
    källa: "MCFFS 2026:8, 2 kap. 3–6 §§",
    verifierad: true,
    gäller_från: null
  }
];
