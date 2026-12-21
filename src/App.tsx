import React, { useEffect, useMemo, useState } from "react";
import santantonioAudit from "./santantonio-audit.json";
import santantonioReportUrl from "./santantonio-report.pdf?url";
import perlaAudit from "./perla-saracena-audit.json";
import perlaReportUrl from "./perla-saracena-report.pdf?url";
import braAudit from "./bra-hotel-audit.json";
import braReportUrl from "./bra-hotel-report.pdf?url";
import { buildRateComparisonRows } from "./rate-comparison";
import VeloraWorkspace from "./VeloraWorkspace";
import VeloraRadar, {type VeloraRadarSector} from "./VeloraRadar";
import { buildFrontendConsultingReportHtml } from "./frontend-consulting-report";

declare global {
  interface Window {
    veloraDesktop?: {
      savePdf: (
        html: string,
        suggestedName?: string
      ) => Promise<{ ok: boolean; filePath?: string; canceled?: boolean; error?: string }>;
    };
  }
}

type AssessmentMode = "full" | "quick-hotel-bb" | "web-audit";
type AuditData = typeof santantonioAudit | typeof perlaAudit | typeof braAudit;

const LOCAL_AGENT_BASE = "http://127.0.0.1:8768";
const EXPECTED_LEONARDO_BUILD = "direct-ota-room-discovery-r13-20261120";
function localAgentUrl(path: string): string {
  return window.location.hostname === "127.0.0.1" && window.location.port === "8768" ? path : LOCAL_AGENT_BASE + path;
}

type AuditStatus = "" | "present" | "partial" | "missing" | "unverified" | "not-applicable";

type AssessmentItem = {
  id: string;
  text: string;
};

type AssessmentCategory = {
  id: string;
  title: string;
  items: AssessmentItem[];
};

type AssessmentMacro = {
  id: string;
  title: string;
  categories: AssessmentCategory[];
};

type Answer = {
  importance: number;
  current: number;
  fit: number;
  note: string;
  auditStatus?: AuditStatus;
  manualPresence?:{status:"not_found_by_operator";reportedAt:string;previousAuditStatus?:AuditStatus};
};

type OwnerInfo = {
  propertyName: string;
  ownerName: string;
  consultantName: string;
  location: string;
  city: string;
  province: string;
  propertyType: string;
  rooms: string;
  channels: string;
  objective: string;
};

const EMPTY_OWNER_INFO: OwnerInfo = {
  propertyName: "",
  ownerName: "",
  consultantName: "",
  location: "",
  city: "",
  province: "",
  propertyType: "",
  rooms: "",
  channels: "",
  objective: "",
};

const ASSESSMENT_DATA: AssessmentMacro[] = [
  {
    "id": "m4",
    "title": "MARKETING & POSIZIONAMENTO STRUTTURA",
    "categories": [
      {
        "id": "c5",
        "title": "Branding struttura ricettiva",
        "items": [
          {
            "id": "q6",
            "text": "Posizionamento"
          },
          {
            "id": "q7",
            "text": "Target ospite"
          },
          {
            "id": "q8",
            "text": "Promessa di soggiorno"
          },
          {
            "id": "q9",
            "text": "Identità territoriale"
          },
          {
            "id": "q10",
            "text": "Strategia Ocean Blue (associato a raggiungimento USP)"
          }
        ]
      },
      {
        "id": "c11",
        "title": "Sito ufficiale direct booking",
        "items": [
          {
            "id": "q12",
            "text": "UX mobile"
          },
          {
            "id": "q13",
            "text": "Booking engine"
          },
          {
            "id": "q14",
            "text": "Camere/tariffe"
          },
          {
            "id": "q15",
            "text": "Trust elements"
          },
          {
            "id": "q16",
            "text": "Conversione prenotazioni dirette"
          }
        ]
      },
      {
        "id": "c17",
        "title": "Infrastruttura digitale",
        "items": [
          {
            "id": "q18",
            "text": "Hosting"
          },
          {
            "id": "q19",
            "text": "Dominio"
          },
          {
            "id": "q20",
            "text": "SSL"
          },
          {
            "id": "q21",
            "text": "Cookie/GDPR"
          },
          {
            "id": "q22",
            "text": "Privacy"
          },
          {
            "id": "q23",
            "text": "Licenze software"
          },
          {
            "id": "q24",
            "text": "Tracciamenti marketing"
          }
        ]
      }
    ]
  },
  {
    "id": "m25",
    "title": "PMS / STACK OPERATIVO RICETTIVO",
    "categories": [
      {
        "id": "c26",
        "title": "Calendario unificato disponibilità camere/unità",
        "items": [
          {
            "id": "q27",
            "text": "Calendario unificato disponibilità camere/unità"
          },
          {
            "id": "q28",
            "text": "Allotment"
          },
          {
            "id": "q29",
            "text": "Stop-sale"
          },
          {
            "id": "q30",
            "text": "Minimum stay"
          },
          {
            "id": "q31",
            "text": "Blocchi operativi"
          }
        ]
      },
      {
        "id": "c32",
        "title": "Gestione prenotazioni",
        "items": [
          {
            "id": "q33",
            "text": "Conferme"
          },
          {
            "id": "q34",
            "text": "Modifiche"
          },
          {
            "id": "q35",
            "text": "Cancellazioni"
          },
          {
            "id": "q36",
            "text": "No-show"
          },
          {
            "id": "q37",
            "text": "Policy tariffarie"
          },
          {
            "id": "q38",
            "text": "Note operative"
          }
        ]
      },
      {
        "id": "c39",
        "title": "Channel Manager integrato",
        "items": [
          {
            "id": "q40",
            "text": "Sincronizzazione OTA"
          },
          {
            "id": "q41",
            "text": "Sito diretto"
          },
          {
            "id": "q42",
            "text": "Metasearch"
          },
          {
            "id": "q43",
            "text": "Allotment"
          },
          {
            "id": "q44",
            "text": "Restrizioni tariffarie"
          }
        ]
      },
      {
        "id": "c45",
        "title": "Pricing e revenue management",
        "items": [
          {
            "id": "q46",
            "text": "Listini"
          },
          {
            "id": "q47",
            "text": "BAR"
          },
          {
            "id": "q48",
            "text": "Piani tariffari"
          },
          {
            "id": "q49",
            "text": "Supplementi"
          },
          {
            "id": "q50",
            "text": "Occupancy"
          },
          {
            "id": "q51",
            "text": "Compressione domanda"
          }
        ]
      },
      {
        "id": "c52",
        "title": "Anagrafiche camere/unità",
        "items": [
          {
            "id": "q53",
            "text": "Tipologie"
          },
          {
            "id": "q54",
            "text": "Dotazioni"
          },
          {
            "id": "q55",
            "text": "Capienza"
          },
          {
            "id": "q56",
            "text": "Servizi"
          },
          {
            "id": "q57",
            "text": "Foto"
          },
          {
            "id": "q58",
            "text": "Amenities"
          },
          {
            "id": "q59",
            "text": "Standard vendita"
          }
        ]
      },
      {
        "id": "c60",
        "title": "Contabilità e fatturazione ospiti",
        "items": [
          {
            "id": "q61",
            "text": "Acconti"
          },
          {
            "id": "q62",
            "text": "Saldo"
          },
          {
            "id": "q63",
            "text": "Ricevute"
          },
          {
            "id": "q64",
            "text": "Fatture"
          },
          {
            "id": "q65",
            "text": "Split payment"
          },
          {
            "id": "q66",
            "text": "Note credito"
          },
          {
            "id": "q67",
            "text": "Riconciliazioni"
          }
        ]
      },
      {
        "id": "c68",
        "title": "Gestione proprietà/direzione",
        "items": [
          {
            "id": "q69",
            "text": "Marginalità"
          },
          {
            "id": "q70",
            "text": "Report economici"
          },
          {
            "id": "q71",
            "text": "Budget"
          },
          {
            "id": "q72",
            "text": "Forecast"
          },
          {
            "id": "q73",
            "text": "Decisioni commerciali"
          }
        ]
      },
      {
        "id": "c74",
        "title": "Gestione ospiti",
        "items": [
          {
            "id": "q75",
            "text": "Guest journey"
          },
          {
            "id": "q76",
            "text": "Documenti"
          },
          {
            "id": "q77",
            "text": "Preferenze"
          },
          {
            "id": "q78",
            "text": "Consensi"
          },
          {
            "id": "q79",
            "text": "Comunicazioni"
          },
          {
            "id": "q80",
            "text": "Storico soggiorni"
          }
        ]
      },
      {
        "id": "c81",
        "title": "Operations e housekeeping",
        "items": [
          {
            "id": "q82",
            "text": "Planning pulizie"
          },
          {
            "id": "q83",
            "text": "Cambio biancheria"
          },
          {
            "id": "q84",
            "text": "Camere pronte"
          },
          {
            "id": "q85",
            "text": "Extra"
          },
          {
            "id": "q86",
            "text": "Priorità arrivi"
          }
        ]
      },
      {
        "id": "c87",
        "title": "Reportistica direzionale",
        "items": [
          {
            "id": "q88",
            "text": "ADR"
          },
          {
            "id": "q89",
            "text": "RevPAR"
          },
          {
            "id": "q90",
            "text": "TrevPAR"
          },
          {
            "id": "q91",
            "text": "GopPAR"
          },
          {
            "id": "q92",
            "text": "Occupancy"
          },
          {
            "id": "q93",
            "text": "Pickup"
          },
          {
            "id": "q94",
            "text": "Cancellazioni"
          },
          {
            "id": "q95",
            "text": "Produzione per canale"
          },
          {
            "id": "q96",
            "text": "Marginalità"
          }
        ]
      },
      {
        "id": "c97",
        "title": "Integrazioni istituzionali",
        "items": [
          {
            "id": "q98",
            "text": "Alloggiati Web"
          },
          {
            "id": "q99",
            "text": "ISTAT"
          },
          {
            "id": "q100",
            "text": "Tassa di soggiorno"
          },
          {
            "id": "q101",
            "text": "Portali comunali"
          },
          {
            "id": "q102",
            "text": "Flussi obbligatori"
          }
        ]
      },
      {
        "id": "c103",
        "title": "Modulo contratti e documentale",
        "items": [
          {
            "id": "q104",
            "text": "Condizioni di soggiorno"
          },
          {
            "id": "q105",
            "text": "Liberatorie"
          },
          {
            "id": "q106",
            "text": "Informative"
          },
          {
            "id": "q107",
            "text": "Policy"
          },
          {
            "id": "q108",
            "text": "Archiviazione digitale"
          }
        ]
      },
      {
        "id": "c109",
        "title": "Sicurezza e permessi",
        "items": [
          {
            "id": "q110",
            "text": "Ruoli staff"
          },
          {
            "id": "q111",
            "text": "Accessi PMS"
          },
          {
            "id": "q112",
            "text": "Log operativi"
          },
          {
            "id": "q113",
            "text": "Protezione dati ospiti"
          },
          {
            "id": "q114",
            "text": "Procedure interne"
          }
        ]
      }
    ]
  },
  {
    "id": "m115",
    "title": "MODULISTICA & CONSULENZA PER STRUTTURE",
    "categories": [
      {
        "id": "c116",
        "title": "Contrattualistica ospite",
        "items": [
          {
            "id": "q117",
            "text": "Condizioni prenotazione"
          },
          {
            "id": "q118",
            "text": "Penali"
          },
          {
            "id": "q119",
            "text": "Cauzioni"
          },
          {
            "id": "q120",
            "text": "House rules"
          },
          {
            "id": "q121",
            "text": "Privacy"
          },
          {
            "id": "q122",
            "text": "Consenso marketing"
          }
        ]
      },
      {
        "id": "c123",
        "title": "Contratti fornitori",
        "items": [
          {
            "id": "q124",
            "text": "Lavanderia"
          },
          {
            "id": "q125",
            "text": "Pulizie"
          },
          {
            "id": "q126",
            "text": "Manutentori"
          },
          {
            "id": "q127",
            "text": "Transfer"
          },
          {
            "id": "q128",
            "text": "Tour"
          },
          {
            "id": "q129",
            "text": "Ristorazione"
          },
          {
            "id": "q130",
            "text": "SLA"
          },
          {
            "id": "q131",
            "text": "Livelli di servizio"
          }
        ]
      },
      {
        "id": "c132",
        "title": "Partnership B2B per vendita camere/esperienze",
        "items": [
          {
            "id": "q133",
            "text": "Agenzie viaggio"
          },
          {
            "id": "q134",
            "text": "DMC"
          },
          {
            "id": "q135",
            "text": "Aziende"
          },
          {
            "id": "q136",
            "text": "Wedding planner"
          },
          {
            "id": "q137",
            "text": "Tour operator"
          }
        ]
      },
      {
        "id": "c138",
        "title": "Assistenza legale, fiscale e normativa",
        "items": [
          {
            "id": "q139",
            "text": "Classificazione struttura"
          },
          {
            "id": "q140",
            "text": "SCIA"
          },
          {
            "id": "q141",
            "text": "CIR/CIN"
          },
          {
            "id": "q142",
            "text": "Imposta soggiorno"
          },
          {
            "id": "q143",
            "text": "Adempimenti locali"
          }
        ]
      }
    ]
  },
  {
    "id": "m144",
    "title": "ACQUISIZIONE / SVILUPPO OFFERTA RICETTIVA",
    "categories": [
      {
        "id": "c145",
        "title": "Analisi prodotto ricettivo",
        "items": [
          {
            "id": "q146",
            "text": "Camere/unità"
          },
          {
            "id": "q147",
            "text": "Location"
          },
          {
            "id": "q148",
            "text": "Servizi"
          },
          {
            "id": "q149",
            "text": "Target ospite"
          },
          {
            "id": "q150",
            "text": "Stagionalità"
          },
          {
            "id": "q151",
            "text": "Competitività territoriale"
          }
        ]
      },
      {
        "id": "c152",
        "title": "Analisi potenziale economico",
        "items": [
          {
            "id": "q153",
            "text": "ADR atteso"
          },
          {
            "id": "q154",
            "text": "Occupancy"
          },
          {
            "id": "q155",
            "text": "RevPAR"
          },
          {
            "id": "q156",
            "text": "Costi operativi"
          },
          {
            "id": "q157",
            "text": "Margine"
          },
          {
            "id": "q158",
            "text": "Break-even"
          }
        ]
      },
      {
        "id": "c159",
        "title": "Business plan per proprietà/direzione",
        "items": [
          {
            "id": "q160",
            "text": "Scenari tariffari"
          },
          {
            "id": "q161",
            "text": "Budget annuale"
          },
          {
            "id": "q162",
            "text": "Forecast"
          },
          {
            "id": "q163",
            "text": "Piano di rientro investimenti"
          }
        ]
      },
      {
        "id": "c164",
        "title": "Formalizzazione accordi commerciali",
        "items": [
          {
            "id": "q165",
            "text": "Gestione"
          },
          {
            "id": "q166",
            "text": "Revenue"
          },
          {
            "id": "q167",
            "text": "Marketing"
          },
          {
            "id": "q168",
            "text": "Commissioni"
          },
          {
            "id": "q169",
            "text": "Fee"
          },
          {
            "id": "q170",
            "text": "Responsabilità operative"
          }
        ]
      },
      {
        "id": "c171",
        "title": "Raccolta documentale",
        "items": [
          {
            "id": "q172",
            "text": "Planimetrie"
          },
          {
            "id": "q173",
            "text": "Autorizzazioni"
          },
          {
            "id": "q174",
            "text": "Visure"
          },
          {
            "id": "q175",
            "text": "Documenti titolare"
          },
          {
            "id": "q176",
            "text": "Certificazioni impianti"
          },
          {
            "id": "q177",
            "text": "Polizze"
          }
        ]
      },
      {
        "id": "c178",
        "title": "Prescrizioni sicurezza struttura",
        "items": [
          {
            "id": "q179",
            "text": "Antincendio"
          },
          {
            "id": "q180",
            "text": "Estintori"
          },
          {
            "id": "q181",
            "text": "Segnaletica"
          },
          {
            "id": "q182",
            "text": "Cassette primo soccorso"
          },
          {
            "id": "q183",
            "text": "Accessi"
          },
          {
            "id": "q184",
            "text": "Procedure emergenza"
          }
        ]
      },
      {
        "id": "c185",
        "title": "Onboarding iniziale in PMS",
        "items": [
          {
            "id": "q186",
            "text": "Creazione struttura"
          },
          {
            "id": "q187",
            "text": "Camere/unità"
          },
          {
            "id": "q188",
            "text": "Tariffe base"
          },
          {
            "id": "q189",
            "text": "Policy"
          },
          {
            "id": "q190",
            "text": "Tasse"
          },
          {
            "id": "q191",
            "text": "Canali"
          }
        ]
      }
    ]
  },
  {
    "id": "m192",
    "title": "GESTIONE PROPRIETÀ / DIREZIONE STRUTTURA",
    "categories": [
      {
        "id": "c193",
        "title": "Customer service alla proprietà/direzione",
        "items": [
          {
            "id": "q194",
            "text": "Aggiornamenti operativi"
          },
          {
            "id": "q195",
            "text": "Criticità"
          },
          {
            "id": "q196",
            "text": "Reclami"
          },
          {
            "id": "q197",
            "text": "Manutenzioni"
          },
          {
            "id": "q198",
            "text": "Performance"
          }
        ]
      },
      {
        "id": "c199",
        "title": "Relazioni commerciali con proprietà e stakeholder",
        "items": [
          {
            "id": "q200",
            "text": "Obiettivi"
          },
          {
            "id": "q201",
            "text": "Marginalità"
          },
          {
            "id": "q202",
            "text": "Investimenti"
          },
          {
            "id": "q203",
            "text": "Standard"
          },
          {
            "id": "q204",
            "text": "Piani di crescita"
          }
        ]
      },
      {
        "id": "c205",
        "title": "Rendicontazione economica",
        "items": [
          {
            "id": "q206",
            "text": "Produzione"
          },
          {
            "id": "q207",
            "text": "Commissioni OTA"
          },
          {
            "id": "q208",
            "text": "Costi variabili"
          },
          {
            "id": "q209",
            "text": "Fee gestione"
          },
          {
            "id": "q210",
            "text": "Incassi"
          },
          {
            "id": "q211",
            "text": "Pagamenti"
          }
        ]
      }
    ]
  },
  {
    "id": "m212",
    "title": "LICENZE, AUTORIZZAZIONI E ADEMPIMENTI",
    "categories": [
      {
        "id": "c213",
        "title": "SCIA e pratiche autorizzative",
        "items": [
          {
            "id": "q214",
            "text": "Apertura"
          },
          {
            "id": "q215",
            "text": "Subentro"
          },
          {
            "id": "q216",
            "text": "Variazioni camere/posti letto"
          },
          {
            "id": "q217",
            "text": "Insegna"
          },
          {
            "id": "q218",
            "text": "Requisiti locali"
          }
        ]
      },
      {
        "id": "c219",
        "title": "CIN/CIR e codici identificativi",
        "items": [
          {
            "id": "q220",
            "text": "Ottenimento"
          },
          {
            "id": "q221",
            "text": "Esposizione"
          },
          {
            "id": "q222",
            "text": "Coerenza sui portali"
          },
          {
            "id": "q223",
            "text": "Aggiornamento dati struttura"
          }
        ]
      },
      {
        "id": "c224",
        "title": "Alloggiati Web",
        "items": [
          {
            "id": "q225",
            "text": "Abilitazione questura"
          },
          {
            "id": "q226",
            "text": "Invio schedine"
          },
          {
            "id": "q227",
            "text": "Gestione documenti ospiti"
          },
          {
            "id": "q228",
            "text": "Controlli di pubblica sicurezza"
          }
        ]
      },
      {
        "id": "c229",
        "title": "Comune e tassa di soggiorno",
        "items": [
          {
            "id": "q230",
            "text": "Configurazione tariffe"
          },
          {
            "id": "q231",
            "text": "Esenzioni"
          },
          {
            "id": "q232",
            "text": "Dichiarazioni"
          },
          {
            "id": "q233",
            "text": "Riversamenti"
          },
          {
            "id": "q234",
            "text": "Riconciliazione incassi"
          }
        ]
      }
    ]
  },
  {
    "id": "m235",
    "title": "ASSICURAZIONI E COPERTURE RISCHI",
    "categories": [
      {
        "id": "c236",
        "title": "RC fabbricato/struttura",
        "items": [
          {
            "id": "q237",
            "text": "Copertura danni a ospiti"
          },
          {
            "id": "q238",
            "text": "Aree comuni"
          },
          {
            "id": "q239",
            "text": "Impianti"
          },
          {
            "id": "q240",
            "text": "Incendio"
          },
          {
            "id": "q241",
            "text": "Eventi atmosferici"
          },
          {
            "id": "q242",
            "text": "Responsabilità civile"
          }
        ]
      },
      {
        "id": "c243",
        "title": "RC attività ricettiva/locazione turistica",
        "items": [
          {
            "id": "q244",
            "text": "Responsabilità verso ospiti"
          },
          {
            "id": "q245",
            "text": "Gestione"
          },
          {
            "id": "q246",
            "text": "Collaboratori"
          },
          {
            "id": "q247",
            "text": "Terzi"
          }
        ]
      },
      {
        "id": "c248",
        "title": "Coperture danni causati dall’ospite",
        "items": [
          {
            "id": "q249",
            "text": "Cauzione"
          },
          {
            "id": "q250",
            "text": "Pre-autorizzazione"
          },
          {
            "id": "q251",
            "text": "Franchigie"
          },
          {
            "id": "q252",
            "text": "Sinistri"
          },
          {
            "id": "q253",
            "text": "Procedura addebito danni"
          }
        ]
      },
      {
        "id": "c254",
        "title": "Coperture ospite",
        "items": [
          {
            "id": "q255",
            "text": "Annullamento"
          },
          {
            "id": "q256",
            "text": "Interruzione soggiorno"
          },
          {
            "id": "q257",
            "text": "Assistenza viaggio"
          },
          {
            "id": "q258",
            "text": "Policy assicurative opzionali"
          }
        ]
      }
    ]
  },
  {
    "id": "m259",
    "title": "ONBOARDING SCHEDA PRODOTTO RICETTIVA",
    "categories": [
      {
        "id": "c260",
        "title": "Servizio fotografico professionale",
        "items": [
          {
            "id": "q261",
            "text": "Camere"
          },
          {
            "id": "q262",
            "text": "Bagni"
          },
          {
            "id": "q263",
            "text": "Aree comuni"
          },
          {
            "id": "q264",
            "text": "Esterni"
          },
          {
            "id": "q265",
            "text": "Breakfast"
          },
          {
            "id": "q266",
            "text": "Dettagli esperienziali"
          },
          {
            "id": "q267",
            "text": "Shooting stagionale"
          }
        ]
      },
      {
        "id": "c268",
        "title": "Scheda tecnica struttura",
        "items": [
          {
            "id": "q269",
            "text": "Camere"
          },
          {
            "id": "q270",
            "text": "Letti"
          },
          {
            "id": "q271",
            "text": "Bagni"
          },
          {
            "id": "q272",
            "text": "Amenities"
          },
          {
            "id": "q273",
            "text": "Accessibilità"
          },
          {
            "id": "q274",
            "text": "Parcheggio"
          },
          {
            "id": "q275",
            "text": "Colazione"
          },
          {
            "id": "q276",
            "text": "Servizi"
          },
          {
            "id": "q277",
            "text": "Regole casa"
          }
        ]
      },
      {
        "id": "c278",
        "title": "Copywriting vendita",
        "items": [
          {
            "id": "q279",
            "text": "Descrizioni camere"
          },
          {
            "id": "q280",
            "text": "USP"
          },
          {
            "id": "q281",
            "text": "Territorio"
          },
          {
            "id": "q282",
            "text": "Esperienze"
          },
          {
            "id": "q283",
            "text": "Servizi inclusi"
          },
          {
            "id": "q284",
            "text": "Policy"
          },
          {
            "id": "q285",
            "text": "Tono di voce hospitality"
          }
        ]
      },
      {
        "id": "c286",
        "title": "Traduzioni multilingua",
        "items": [
          {
            "id": "q287",
            "text": "Inglese"
          },
          {
            "id": "q288",
            "text": "Lingue target in base a provenienza ospiti"
          },
          {
            "id": "q289",
            "text": "OTA"
          },
          {
            "id": "q290",
            "text": "Mercati di riferimento"
          }
        ]
      },
      {
        "id": "c291",
        "title": "Caricamento in PMS/booking engine/OTA",
        "items": [
          {
            "id": "q292",
            "text": "Contenuti"
          },
          {
            "id": "q293",
            "text": "Tariffe"
          },
          {
            "id": "q294",
            "text": "Policy"
          },
          {
            "id": "q295",
            "text": "Foto"
          },
          {
            "id": "q296",
            "text": "Servizi"
          },
          {
            "id": "q297",
            "text": "Tasse"
          },
          {
            "id": "q298",
            "text": "Condizioni di prenotazione"
          }
        ]
      },
      {
        "id": "c299",
        "title": "Sincronizzazione prenotazioni",
        "items": [
          {
            "id": "q300",
            "text": "Sincronizzazione prenotazioni"
          },
          {
            "id": "q301",
            "text": "Blocchi"
          },
          {
            "id": "q302",
            "text": "Restrizioni"
          },
          {
            "id": "q303",
            "text": "Minimum stay"
          },
          {
            "id": "q304",
            "text": "CTA/CTD"
          },
          {
            "id": "q305",
            "text": "Disponibilità reale per canale"
          }
        ]
      },
      {
        "id": "c306",
        "title": "Pubblicazione online e controllo qualità schede",
        "items": [
          {
            "id": "q307",
            "text": "Sito"
          },
          {
            "id": "q308",
            "text": "OTA"
          },
          {
            "id": "q309",
            "text": "Metasearch"
          },
          {
            "id": "q310",
            "text": "Google Business Profile"
          },
          {
            "id": "q311",
            "text": "Coerenza contenuti"
          }
        ]
      }
    ]
  },
  {
    "id": "m312",
    "title": "GESTIONE OTA E CANALI DI VENDITA",
    "categories": [
      {
        "id": "c313",
        "title": "Pubblicazione schede su OTA",
        "items": [
          {
            "id": "q314",
            "text": "Booking.com"
          },
          {
            "id": "q315",
            "text": "Airbnb"
          },
          {
            "id": "q316",
            "text": "Expedia"
          },
          {
            "id": "q317",
            "text": "Vrbo"
          },
          {
            "id": "q318",
            "text": "Google Hotel"
          },
          {
            "id": "q319",
            "text": "Canali verticali di destinazione"
          }
        ]
      },
      {
        "id": "c320",
        "title": "Sincronizzazione prezzi/disponibilità con PMS e channel manager",
        "items": [
          {
            "id": "q321",
            "text": "Piani tariffari"
          },
          {
            "id": "q322",
            "text": "Allotment"
          },
          {
            "id": "q323",
            "text": "Restrizioni"
          },
          {
            "id": "q324",
            "text": "Stop-sale"
          }
        ]
      },
      {
        "id": "c325",
        "title": "Aggiornamento contenuti OTA",
        "items": [
          {
            "id": "q326",
            "text": "Foto"
          },
          {
            "id": "q327",
            "text": "Descrizioni"
          },
          {
            "id": "q328",
            "text": "Servizi"
          },
          {
            "id": "q329",
            "text": "Policy"
          },
          {
            "id": "q330",
            "text": "Promozioni"
          },
          {
            "id": "q331",
            "text": "Ranking factors"
          },
          {
            "id": "q332",
            "text": "Contenuti stagionali"
          }
        ]
      },
      {
        "id": "c333",
        "title": "Messaggistica ospiti OTA",
        "items": [
          {
            "id": "q334",
            "text": "Tempi risposta"
          },
          {
            "id": "q335",
            "text": "Template"
          },
          {
            "id": "q336",
            "text": "Richieste speciali"
          },
          {
            "id": "q337",
            "text": "Upsell"
          },
          {
            "id": "q338",
            "text": "Problemi arrivo"
          },
          {
            "id": "q339",
            "text": "Gestione aspettative"
          }
        ]
      },
      {
        "id": "c340",
        "title": "Gestione recensioni e reputation",
        "items": [
          {
            "id": "q341",
            "text": "Richiesta recensioni"
          },
          {
            "id": "q342",
            "text": "Risposte pubbliche"
          },
          {
            "id": "q343",
            "text": "Analisi sentiment"
          },
          {
            "id": "q344",
            "text": "Azioni correttive"
          }
        ]
      },
      {
        "id": "c345",
        "title": "Gestione incassi OTA",
        "items": [
          {
            "id": "q346",
            "text": "Virtual card"
          },
          {
            "id": "q347",
            "text": "Bonifici"
          },
          {
            "id": "q348",
            "text": "Commissioni"
          },
          {
            "id": "q349",
            "text": "Riconciliazioni"
          },
          {
            "id": "q350",
            "text": "Rimborsi"
          },
          {
            "id": "q351",
            "text": "Fatturazione"
          }
        ]
      },
      {
        "id": "c352",
        "title": "Fatture e adempimenti OTA",
        "items": [
          {
            "id": "q353",
            "text": "Commissioni"
          },
          {
            "id": "q354",
            "text": "Reverse charge/intrastat"
          },
          {
            "id": "q355",
            "text": "Documentazione fiscale"
          },
          {
            "id": "q356",
            "text": "Verifica estratti conto"
          }
        ]
      },
      {
        "id": "c357",
        "title": "Reclami, contestazioni e rimborsi",
        "items": [
          {
            "id": "q358",
            "text": "Casi no-show"
          },
          {
            "id": "q359",
            "text": "Overbooking"
          },
          {
            "id": "q360",
            "text": "Danni"
          },
          {
            "id": "q361",
            "text": "Disservizi"
          },
          {
            "id": "q362",
            "text": "Chargeback"
          },
          {
            "id": "q363",
            "text": "Mediazione OTA"
          }
        ]
      }
    ]
  },
  {
    "id": "m364",
    "title": "REVENUE MANAGEMENT",
    "categories": [
      {
        "id": "c365",
        "title": "Analisi competitiva comp set",
        "items": [
          {
            "id": "q366",
            "text": "Strutture simili"
          },
          {
            "id": "q367",
            "text": "Posizione"
          },
          {
            "id": "q368",
            "text": "Servizi"
          },
          {
            "id": "q369",
            "text": "Recensioni"
          },
          {
            "id": "q370",
            "text": "Pricing"
          },
          {
            "id": "q371",
            "text": "Restrizioni"
          },
          {
            "id": "q372",
            "text": "Value perception"
          }
        ]
      },
      {
        "id": "c373",
        "title": "Analisi stagionalità e lead time",
        "items": [
          {
            "id": "q374",
            "text": "Pickup"
          },
          {
            "id": "q375",
            "text": "Booking window"
          },
          {
            "id": "q376",
            "text": "Eventi locali"
          },
          {
            "id": "q377",
            "text": "Ponti"
          },
          {
            "id": "q378",
            "text": "Festività"
          },
          {
            "id": "q379",
            "text": "Domanda per segmento"
          }
        ]
      },
      {
        "id": "c380",
        "title": "Ottimizzazione prezzi manuale/AI",
        "items": [
          {
            "id": "q381",
            "text": "BAR"
          },
          {
            "id": "q382",
            "text": "Dynamic pricing"
          },
          {
            "id": "q383",
            "text": "Rate shopper"
          },
          {
            "id": "q384",
            "text": "Regole tariffarie"
          },
          {
            "id": "q385",
            "text": "Controllo parità tariffaria"
          }
        ]
      },
      {
        "id": "c386",
        "title": "Scontistiche e promozioni",
        "items": [
          {
            "id": "q387",
            "text": "Last minute"
          },
          {
            "id": "q388",
            "text": "Early booking"
          },
          {
            "id": "q389",
            "text": "Long stay"
          },
          {
            "id": "q390",
            "text": "Non rimborsabile"
          },
          {
            "id": "q391",
            "text": "Mobile rate"
          },
          {
            "id": "q392",
            "text": "Offerte OTA mirate"
          }
        ]
      },
      {
        "id": "c393",
        "title": "Strategie OTA specifiche",
        "items": [
          {
            "id": "q394",
            "text": "Genius"
          },
          {
            "id": "q395",
            "text": "Preferred"
          },
          {
            "id": "q396",
            "text": "Visibility booster"
          },
          {
            "id": "q397",
            "text": "Expedia Accelerator"
          },
          {
            "id": "q398",
            "text": "Promozioni chiuse"
          },
          {
            "id": "q399",
            "text": "Canali wholesale"
          }
        ]
      },
      {
        "id": "c400",
        "title": "Report performance",
        "items": [
          {
            "id": "q401",
            "text": "RevPAR"
          },
          {
            "id": "q402",
            "text": "ADR"
          },
          {
            "id": "q403",
            "text": "Occupancy"
          },
          {
            "id": "q404",
            "text": "GOPPAR"
          },
          {
            "id": "q405",
            "text": "Pickup"
          },
          {
            "id": "q406",
            "text": "Cancellation rate"
          },
          {
            "id": "q407",
            "text": "Channel mix"
          },
          {
            "id": "q408",
            "text": "Costo acquisizione"
          }
        ]
      },
      {
        "id": "c409",
        "title": "Forecasting ricavi e occupazione",
        "items": [
          {
            "id": "q410",
            "text": "Budget mensile"
          },
          {
            "id": "q411",
            "text": "Previsione domanda"
          },
          {
            "id": "q412",
            "text": "Scenari prezzo"
          },
          {
            "id": "q413",
            "text": "Azioni correttive"
          }
        ]
      }
    ]
  },
  {
    "id": "m414",
    "title": "CENTRO PRENOTAZIONI / SALES OFFICE",
    "categories": [
      {
        "id": "c415",
        "title": "Prenotazioni dirette struttura",
        "items": [
          {
            "id": "q416",
            "text": "Telefono"
          },
          {
            "id": "q417",
            "text": "Email"
          },
          {
            "id": "q418",
            "text": "WhatsApp"
          },
          {
            "id": "q419",
            "text": "Sito"
          },
          {
            "id": "q420",
            "text": "Booking engine"
          },
          {
            "id": "q421",
            "text": "Preventivi"
          },
          {
            "id": "q422",
            "text": "Follow-up commerciale"
          }
        ]
      },
      {
        "id": "c423",
        "title": "Prenotazioni da circuito/network proprietario",
        "items": [
          {
            "id": "q424",
            "text": "Database clienti"
          },
          {
            "id": "q425",
            "text": "Referral"
          },
          {
            "id": "q426",
            "text": "Convenzioni"
          },
          {
            "id": "q427",
            "text": "Repeat guest"
          },
          {
            "id": "q428",
            "text": "Campagne CRM"
          }
        ]
      },
      {
        "id": "c429",
        "title": "Prenotazioni indirette da OTA",
        "items": [
          {
            "id": "q430",
            "text": "Gestione richieste"
          },
          {
            "id": "q431",
            "text": "Modifiche"
          },
          {
            "id": "q432",
            "text": "Upsell"
          },
          {
            "id": "q433",
            "text": "Policy"
          },
          {
            "id": "q434",
            "text": "Protezione marginalità"
          }
        ]
      },
      {
        "id": "c435",
        "title": "Prenotazioni da agenzie viaggi e B2B",
        "items": [
          {
            "id": "q436",
            "text": "Tariffe nette"
          },
          {
            "id": "q437",
            "text": "Voucher"
          },
          {
            "id": "q438",
            "text": "Allotment"
          },
          {
            "id": "q439",
            "text": "Fatturazione"
          },
          {
            "id": "q440",
            "text": "Gruppi"
          },
          {
            "id": "q441",
            "text": "Corporate"
          }
        ]
      },
      {
        "id": "c442",
        "title": "Infrastruttura centralino/CRM",
        "items": [
          {
            "id": "q443",
            "text": "VoIP cloud"
          },
          {
            "id": "q444",
            "text": "Registrazione chiamate"
          },
          {
            "id": "q445",
            "text": "Tracciamento lead"
          },
          {
            "id": "q446",
            "text": "SLA risposta"
          },
          {
            "id": "q447",
            "text": "Report conversione"
          }
        ]
      }
    ]
  },
  {
    "id": "m448",
    "title": "CUSTOMER EXPERIENCE / GUEST JOURNEY",
    "categories": [
      {
        "id": "c449",
        "title": "Comunicazioni pre-stay",
        "items": [
          {
            "id": "q450",
            "text": "Conferma"
          },
          {
            "id": "q451",
            "text": "Istruzioni arrivo"
          },
          {
            "id": "q452",
            "text": "Upsell"
          },
          {
            "id": "q453",
            "text": "Richiesta documenti"
          },
          {
            "id": "q454",
            "text": "Orari"
          },
          {
            "id": "q455",
            "text": "Parcheggio"
          },
          {
            "id": "q456",
            "text": "Policy"
          }
        ]
      },
      {
        "id": "c457",
        "title": "Web check-in documentale e riconoscimento",
        "items": [
          {
            "id": "q458",
            "text": "Raccolta dati ospiti"
          },
          {
            "id": "q459",
            "text": "Documenti"
          },
          {
            "id": "q460",
            "text": "Firme digitali"
          },
          {
            "id": "q461",
            "text": "Invio Alloggiati Web"
          }
        ]
      },
      {
        "id": "c462",
        "title": "Contratti/condizioni soggiorno con firma OTP",
        "items": [
          {
            "id": "q463",
            "text": "Regole struttura"
          },
          {
            "id": "q464",
            "text": "Cauzione"
          },
          {
            "id": "q465",
            "text": "Privacy"
          },
          {
            "id": "q466",
            "text": "Responsabilità"
          },
          {
            "id": "q467",
            "text": "Autorizzazioni"
          }
        ]
      },
      {
        "id": "c468",
        "title": "Assistenza ospite multilivello",
        "items": [
          {
            "id": "q469",
            "text": "Prima risposta"
          },
          {
            "id": "q470",
            "text": "Escalation manutenzione"
          },
          {
            "id": "q471",
            "text": "Emergenze"
          },
          {
            "id": "q472",
            "text": "Concierge"
          },
          {
            "id": "q473",
            "text": "Gestione reclami"
          }
        ]
      },
      {
        "id": "c474",
        "title": "Upselling",
        "items": [
          {
            "id": "q475",
            "text": "Transfer"
          },
          {
            "id": "q476",
            "text": "Colazione"
          },
          {
            "id": "q477",
            "text": "Late check-out"
          },
          {
            "id": "q478",
            "text": "Esperienze"
          },
          {
            "id": "q479",
            "text": "Noleggi"
          },
          {
            "id": "q480",
            "text": "Spa"
          },
          {
            "id": "q481",
            "text": "Ristorazione"
          },
          {
            "id": "q482",
            "text": "Tour"
          },
          {
            "id": "q483",
            "text": "Servizi in camera"
          }
        ]
      },
      {
        "id": "c484",
        "title": "Coinvolgimento post-stay",
        "items": [
          {
            "id": "q485",
            "text": "Ringraziamento"
          },
          {
            "id": "q486",
            "text": "Richiesta recensione"
          },
          {
            "id": "q487",
            "text": "Recupero criticità"
          },
          {
            "id": "q488",
            "text": "Offerte ritorno"
          },
          {
            "id": "q489",
            "text": "Referral"
          }
        ]
      },
      {
        "id": "c490",
        "title": "Survey soddisfazione",
        "items": [
          {
            "id": "q491",
            "text": "NPS"
          },
          {
            "id": "q492",
            "text": "Pulizia"
          },
          {
            "id": "q493",
            "text": "Accoglienza"
          },
          {
            "id": "q494",
            "text": "Comfort"
          },
          {
            "id": "q495",
            "text": "Rapporto qualità/prezzo"
          },
          {
            "id": "q496",
            "text": "Aree di miglioramento"
          }
        ]
      }
    ]
  },
  {
    "id": "m497",
    "title": "GESTIONE OPERATIONS",
    "categories": [
      {
        "id": "c498",
        "title": "Coordinamento pulizie camere/unità",
        "items": [
          {
            "id": "q499",
            "text": "Planning arrivi/partenze"
          },
          {
            "id": "q500",
            "text": "Camere in fermata"
          },
          {
            "id": "q501",
            "text": "Standard rifacimento"
          },
          {
            "id": "q502",
            "text": "Controlli"
          }
        ]
      },
      {
        "id": "c503",
        "title": "Coordinamento biancheria",
        "items": [
          {
            "id": "q504",
            "text": "Par stock"
          },
          {
            "id": "q505",
            "text": "Consegne"
          },
          {
            "id": "q506",
            "text": "Ritiri"
          },
          {
            "id": "q507",
            "text": "Lavanderia"
          },
          {
            "id": "q508",
            "text": "Extra letto"
          },
          {
            "id": "q509",
            "text": "Teli"
          },
          {
            "id": "q510",
            "text": "Rotture"
          },
          {
            "id": "q511",
            "text": "Consumi"
          }
        ]
      },
      {
        "id": "c512",
        "title": "Coordinamento self check-in/out",
        "items": [
          {
            "id": "q513",
            "text": "Serrature smart"
          },
          {
            "id": "q514",
            "text": "Keybox"
          },
          {
            "id": "q515",
            "text": "Codici accesso"
          },
          {
            "id": "q516",
            "text": "Verifiche identità"
          },
          {
            "id": "q517",
            "text": "Assistenza remota"
          }
        ]
      },
      {
        "id": "c518",
        "title": "Gestione check-in in presenza",
        "items": [
          {
            "id": "q519",
            "text": "Turni staff"
          },
          {
            "id": "q520",
            "text": "Accoglienza"
          },
          {
            "id": "q521",
            "text": "Spiegazione servizi"
          },
          {
            "id": "q522",
            "text": "Incasso extra"
          },
          {
            "id": "q523",
            "text": "Gestione arrivi tardivi"
          }
        ]
      }
    ]
  },
  {
    "id": "m524",
    "title": "DEPOSITO CAUZIONALE / PRE-AUTORIZZAZIONI",
    "categories": [
      {
        "id": "c525",
        "title": "Incasso/pre-autorizzazione cauzione",
        "items": [
          {
            "id": "q526",
            "text": "Carta"
          },
          {
            "id": "q527",
            "text": "POS online"
          },
          {
            "id": "q528",
            "text": "Link pagamento"
          },
          {
            "id": "q529",
            "text": "Importi per tipologia"
          },
          {
            "id": "q530",
            "text": "Policy danni"
          }
        ]
      },
      {
        "id": "c531",
        "title": "Custodia e monitoraggio cauzione",
        "items": [
          {
            "id": "q532",
            "text": "Scadenze"
          },
          {
            "id": "q533",
            "text": "Blocchi"
          },
          {
            "id": "q534",
            "text": "Segnalazioni housekeeping"
          },
          {
            "id": "q535",
            "text": "Danni rilevati"
          },
          {
            "id": "q536",
            "text": "Documentazione fotografica"
          }
        ]
      },
      {
        "id": "c537",
        "title": "Restituzione/sblocco cauzione",
        "items": [
          {
            "id": "q538",
            "text": "Tempi"
          },
          {
            "id": "q539",
            "text": "Verifiche finali"
          },
          {
            "id": "q540",
            "text": "Addebiti"
          },
          {
            "id": "q541",
            "text": "Contestazioni"
          },
          {
            "id": "q542",
            "text": "Comunicazione all’ospite"
          }
        ]
      }
    ]
  },
  {
    "id": "m543",
    "title": "GESTIONE INCASSI OSPITI",
    "categories": [
      {
        "id": "c544",
        "title": "POS online e payment link",
        "items": [
          {
            "id": "q545",
            "text": "Acconti"
          },
          {
            "id": "q546",
            "text": "Saldi"
          },
          {
            "id": "q547",
            "text": "Extra"
          },
          {
            "id": "q548",
            "text": "Cauzioni"
          },
          {
            "id": "q549",
            "text": "Carte virtuali"
          },
          {
            "id": "q550",
            "text": "Pagamenti contactless"
          }
        ]
      },
      {
        "id": "c551",
        "title": "Bonifici",
        "items": [
          {
            "id": "q552",
            "text": "Riconciliazione prenotazioni"
          },
          {
            "id": "q553",
            "text": "Scadenze pagamento"
          },
          {
            "id": "q554",
            "text": "Solleciti"
          },
          {
            "id": "q555",
            "text": "Causali"
          },
          {
            "id": "q556",
            "text": "Controllo accrediti"
          }
        ]
      },
      {
        "id": "c557",
        "title": "Contanti",
        "items": [
          {
            "id": "q558",
            "text": "Gestione nei limiti normativi"
          },
          {
            "id": "q559",
            "text": "Ricevute"
          },
          {
            "id": "q560",
            "text": "Cassa"
          },
          {
            "id": "q561",
            "text": "Quadratura giornaliera"
          },
          {
            "id": "q562",
            "text": "Procedure antifrode"
          }
        ]
      }
    ]
  },
  {
    "id": "m563",
    "title": "GESTIONE PAGAMENTI E USCITE",
    "categories": [
      {
        "id": "c564",
        "title": "Pagamenti clienti/ospiti",
        "items": [
          {
            "id": "q565",
            "text": "Rimborsi"
          },
          {
            "id": "q566",
            "text": "Storni"
          },
          {
            "id": "q567",
            "text": "Chargeback"
          },
          {
            "id": "q568",
            "text": "Note credito"
          },
          {
            "id": "q569",
            "text": "Gestione contestazioni"
          }
        ]
      },
      {
        "id": "c570",
        "title": "Pagamenti proprietà/direzione",
        "items": [
          {
            "id": "q571",
            "text": "Rendiconti"
          },
          {
            "id": "q572",
            "text": "Canoni"
          },
          {
            "id": "q573",
            "text": "Fee"
          },
          {
            "id": "q574",
            "text": "Revenue share"
          },
          {
            "id": "q575",
            "text": "Minimi garantiti"
          },
          {
            "id": "q576",
            "text": "Scadenze contrattuali"
          }
        ]
      },
      {
        "id": "c577",
        "title": "Pagamenti fornitori",
        "items": [
          {
            "id": "q578",
            "text": "Pulizie"
          },
          {
            "id": "q579",
            "text": "Lavanderia"
          },
          {
            "id": "q580",
            "text": "Manutenzioni"
          },
          {
            "id": "q581",
            "text": "Servizi esterni"
          },
          {
            "id": "q582",
            "text": "Provvigioni"
          },
          {
            "id": "q583",
            "text": "Controllo SLA"
          }
        ]
      },
      {
        "id": "c584",
        "title": "Pagamenti tassa di soggiorno ai comuni",
        "items": [
          {
            "id": "q585",
            "text": "Riversamenti"
          },
          {
            "id": "q586",
            "text": "Dichiarazioni periodiche"
          },
          {
            "id": "q587",
            "text": "Esenzioni"
          },
          {
            "id": "q588",
            "text": "Riconciliazione ospiti"
          }
        ]
      },
      {
        "id": "c589",
        "title": "Ritenute, imposte e adempimenti fiscali",
        "items": [
          {
            "id": "q590",
            "text": "Ritenute"
          },
          {
            "id": "q591",
            "text": "Certificazioni"
          },
          {
            "id": "q592",
            "text": "Scadenze fiscali"
          },
          {
            "id": "q593",
            "text": "Coordinamento consulente"
          }
        ]
      }
    ]
  },
  {
    "id": "m594",
    "title": "AMMINISTRAZIONE",
    "categories": [
      {
        "id": "c595",
        "title": "Emissione fatture/ricevute",
        "items": [
          {
            "id": "q596",
            "text": "Ospiti"
          },
          {
            "id": "q597",
            "text": "Aziende"
          },
          {
            "id": "q598",
            "text": "Agenzie"
          },
          {
            "id": "q599",
            "text": "Fornitori"
          },
          {
            "id": "q600",
            "text": "Proprietà"
          },
          {
            "id": "q601",
            "text": "Note di variazione"
          }
        ]
      },
      {
        "id": "c602",
        "title": "Trasmissione fatture elettroniche",
        "items": [
          {
            "id": "q603",
            "text": "SDI"
          },
          {
            "id": "q604",
            "text": "Codici destinatario"
          },
          {
            "id": "q605",
            "text": "PEC"
          },
          {
            "id": "q606",
            "text": "Controlli scarti"
          },
          {
            "id": "q607",
            "text": "Conservazione sostitutiva"
          }
        ]
      },
      {
        "id": "c608",
        "title": "Registrazioni contabili",
        "items": [
          {
            "id": "q609",
            "text": "Incassi"
          },
          {
            "id": "q610",
            "text": "Costi operativi"
          },
          {
            "id": "q611",
            "text": "Commissioni OTA"
          },
          {
            "id": "q612",
            "text": "Cauzioni"
          },
          {
            "id": "q613",
            "text": "Riconciliazioni bancarie"
          },
          {
            "id": "q614",
            "text": "Cassa"
          }
        ]
      },
      {
        "id": "c615",
        "title": "Rapporti con amministrazioni pubbliche",
        "items": [
          {
            "id": "q616",
            "text": "Comune"
          },
          {
            "id": "q617",
            "text": "Regione"
          },
          {
            "id": "q618",
            "text": "Questura"
          },
          {
            "id": "q619",
            "text": "Agenzia Entrate"
          },
          {
            "id": "q620",
            "text": "SUAP"
          },
          {
            "id": "q621",
            "text": "Uffici turismo"
          }
        ]
      },
      {
        "id": "c622",
        "title": "Comunicazioni ISTAT",
        "items": [
          {
            "id": "q623",
            "text": "Flussi turistici"
          },
          {
            "id": "q624",
            "text": "Arrivi/presenze"
          },
          {
            "id": "q625",
            "text": "Nazionalità ospiti"
          },
          {
            "id": "q626",
            "text": "Scadenze"
          },
          {
            "id": "q627",
            "text": "Controlli errori"
          }
        ]
      },
      {
        "id": "c628",
        "title": "Comunicazioni pubblica sicurezza",
        "items": [
          {
            "id": "q629",
            "text": "Schedine alloggiati"
          },
          {
            "id": "q630",
            "text": "Invii giornalieri"
          },
          {
            "id": "q631",
            "text": "Deleghe"
          },
          {
            "id": "q632",
            "text": "Conservazione dati"
          },
          {
            "id": "q633",
            "text": "Procedure"
          }
        ]
      },
      {
        "id": "c634",
        "title": "Adempimenti imposta soggiorno",
        "items": [
          {
            "id": "q635",
            "text": "Calcolo"
          },
          {
            "id": "q636",
            "text": "Esenzioni"
          },
          {
            "id": "q637",
            "text": "Incasso"
          },
          {
            "id": "q638",
            "text": "Dichiarazione"
          },
          {
            "id": "q639",
            "text": "Riversamento"
          },
          {
            "id": "q640",
            "text": "Report ospiti"
          }
        ]
      },
      {
        "id": "c641",
        "title": "Archiviazione documentale e informatica",
        "items": [
          {
            "id": "q642",
            "text": "Contratti"
          },
          {
            "id": "q643",
            "text": "Documenti ospiti"
          },
          {
            "id": "q644",
            "text": "Fatture"
          },
          {
            "id": "q645",
            "text": "Autorizzazioni"
          },
          {
            "id": "q646",
            "text": "Privacy"
          },
          {
            "id": "q647",
            "text": "Backup"
          }
        ]
      }
    ]
  },
  {
    "id": "m648",
    "title": "LEGALE / PRIVACY / RECLAMI",
    "categories": [
      {
        "id": "c649",
        "title": "Modulistica contrattuale",
        "items": [
          {
            "id": "q650",
            "text": "Condizioni generali"
          },
          {
            "id": "q651",
            "text": "Policy cancellazione"
          },
          {
            "id": "q652",
            "text": "Cauzioni"
          },
          {
            "id": "q653",
            "text": "House rules"
          },
          {
            "id": "q654",
            "text": "Liberatorie"
          },
          {
            "id": "q655",
            "text": "Clausole ospite"
          }
        ]
      },
      {
        "id": "c656",
        "title": "Verifica privacy GDPR",
        "items": [
          {
            "id": "q657",
            "text": "Informative"
          },
          {
            "id": "q658",
            "text": "Consensi marketing"
          },
          {
            "id": "q659",
            "text": "Data retention"
          },
          {
            "id": "q660",
            "text": "Nomine responsabili"
          },
          {
            "id": "q661",
            "text": "Gestione data breach"
          }
        ]
      },
      {
        "id": "c662",
        "title": "Consulenza specialistica",
        "items": [
          {
            "id": "q663",
            "text": "Autorizzazioni"
          },
          {
            "id": "q664",
            "text": "Contenziosi"
          },
          {
            "id": "q665",
            "text": "Fiscalità turistica"
          },
          {
            "id": "q666",
            "text": "Classificazione struttura"
          },
          {
            "id": "q667",
            "text": "Contratti B2B"
          }
        ]
      },
      {
        "id": "c668",
        "title": "Gestione reclami operativi",
        "items": [
          {
            "id": "q669",
            "text": "Pulizia"
          },
          {
            "id": "q670",
            "text": "Manutenzione"
          },
          {
            "id": "q671",
            "text": "Rumore"
          },
          {
            "id": "q672",
            "text": "Overbooking"
          },
          {
            "id": "q673",
            "text": "Disservizi"
          },
          {
            "id": "q674",
            "text": "Compensazioni commerciali"
          }
        ]
      },
      {
        "id": "c675",
        "title": "Gestione reclami legali",
        "items": [
          {
            "id": "q676",
            "text": "Diffide"
          },
          {
            "id": "q677",
            "text": "Chargeback"
          },
          {
            "id": "q678",
            "text": "Contestazioni danni"
          },
          {
            "id": "q679",
            "text": "Responsabilità civile"
          },
          {
            "id": "q680",
            "text": "Rapporti con legali/assicurazioni"
          }
        ]
      }
    ]
  },
  {
    "id": "m681",
    "title": "MANUTENZIONE STRUTTURA",
    "categories": [
      {
        "id": "c682",
        "title": "Manutenzione ordinaria",
        "items": [
          {
            "id": "q683",
            "text": "Impianti"
          },
          {
            "id": "q684",
            "text": "Climatizzazione"
          },
          {
            "id": "q685",
            "text": "Serrature"
          },
          {
            "id": "q686",
            "text": "Arredi"
          },
          {
            "id": "q687",
            "text": "Elettrodomestici"
          },
          {
            "id": "q688",
            "text": "Wi-Fi"
          },
          {
            "id": "q689",
            "text": "Controlli programmati"
          }
        ]
      },
      {
        "id": "c690",
        "title": "Emergenze e problem solving",
        "items": [
          {
            "id": "q691",
            "text": "Guasti durante soggiorno"
          },
          {
            "id": "q692",
            "text": "Reperibilità"
          },
          {
            "id": "q693",
            "text": "Tempi intervento"
          },
          {
            "id": "q694",
            "text": "Escalation"
          },
          {
            "id": "q695",
            "text": "Comunicazione ospite"
          }
        ]
      },
      {
        "id": "c696",
        "title": "Gestione fornitori tecnici",
        "items": [
          {
            "id": "q697",
            "text": "Idraulico"
          },
          {
            "id": "q698",
            "text": "Elettricista"
          },
          {
            "id": "q699",
            "text": "Fabbro"
          },
          {
            "id": "q700",
            "text": "Condizionatori"
          },
          {
            "id": "q701",
            "text": "Piscina"
          },
          {
            "id": "q702",
            "text": "Giardino"
          },
          {
            "id": "q703",
            "text": "Controllo qualità interventi"
          }
        ]
      },
      {
        "id": "c704",
        "title": "Preventivi e follow-up lavori",
        "items": [
          {
            "id": "q705",
            "text": "Sopralluoghi"
          },
          {
            "id": "q706",
            "text": "Approvazioni"
          },
          {
            "id": "q707",
            "text": "Comparazione fornitori"
          },
          {
            "id": "q708",
            "text": "Consuntivi"
          },
          {
            "id": "q709",
            "text": "Impatto su disponibilità"
          }
        ]
      },
      {
        "id": "c710",
        "title": "Verifiche periodiche impianti",
        "items": [
          {
            "id": "q711",
            "text": "Caldaie"
          },
          {
            "id": "q712",
            "text": "Climatizzatori"
          },
          {
            "id": "q713",
            "text": "Estintori"
          },
          {
            "id": "q714",
            "text": "Ascensori"
          },
          {
            "id": "q715",
            "text": "Piscina"
          },
          {
            "id": "q716",
            "text": "Antincendio"
          },
          {
            "id": "q717",
            "text": "Certificazioni"
          }
        ]
      }
    ]
  },
  {
    "id": "m718",
    "title": "CONTROLLI DI QUALITÀ",
    "categories": [
      {
        "id": "c719",
        "title": "Controlli qualità struttura",
        "items": [
          {
            "id": "q720",
            "text": "Stato camere"
          },
          {
            "id": "q721",
            "text": "Aree comuni"
          },
          {
            "id": "q722",
            "text": "Odori"
          },
          {
            "id": "q723",
            "text": "Usura"
          },
          {
            "id": "q724",
            "text": "Manutenzioni visibili"
          },
          {
            "id": "q725",
            "text": "Coerenza standard brand"
          }
        ]
      },
      {
        "id": "c726",
        "title": "Verifica standard pulizie",
        "items": [
          {
            "id": "q727",
            "text": "Checklist camera/bagno/cucina"
          },
          {
            "id": "q728",
            "text": "Linen"
          },
          {
            "id": "q729",
            "text": "Superfici"
          },
          {
            "id": "q730",
            "text": "Dettagli"
          },
          {
            "id": "q731",
            "text": "Ispezione prima arrivo"
          }
        ]
      },
      {
        "id": "c732",
        "title": "Verifica dotazioni minime e premium",
        "items": [
          {
            "id": "q733",
            "text": "Amenities"
          },
          {
            "id": "q734",
            "text": "Wi-Fi"
          },
          {
            "id": "q735",
            "text": "Minibar"
          },
          {
            "id": "q736",
            "text": "Courtesy set"
          },
          {
            "id": "q737",
            "text": "Cucina"
          },
          {
            "id": "q738",
            "text": "Safety kit"
          },
          {
            "id": "q739",
            "text": "Materiali informativi"
          }
        ]
      },
      {
        "id": "c740",
        "title": "Audit periodici foto vs realtà",
        "items": [
          {
            "id": "q741",
            "text": "Aggiornamento immagini"
          },
          {
            "id": "q742",
            "text": "Arredi cambiati"
          },
          {
            "id": "q743",
            "text": "Servizi non più disponibili"
          },
          {
            "id": "q744",
            "text": "Aspettative ospite"
          }
        ]
      },
      {
        "id": "c745",
        "title": "Mystery guest test",
        "items": [
          {
            "id": "q746",
            "text": "Prenotazione"
          },
          {
            "id": "q747",
            "text": "Check-in"
          },
          {
            "id": "q748",
            "text": "Assistenza"
          },
          {
            "id": "q749",
            "text": "Pulizia"
          },
          {
            "id": "q750",
            "text": "Upsell"
          },
          {
            "id": "q751",
            "text": "Check-out"
          },
          {
            "id": "q752",
            "text": "Valutazione esperienza reale"
          }
        ]
      }
    ]
  },
  {
    "id": "m753",
    "title": "SERVIZI A VALORE AGGIUNTO",
    "categories": [
      {
        "id": "c754",
        "title": "Inserimento nel sito/portale diretto della struttura",
        "items": [
          {
            "id": "q755",
            "text": "Booking engine"
          },
          {
            "id": "q756",
            "text": "Offerte"
          },
          {
            "id": "q757",
            "text": "Pacchetti"
          },
          {
            "id": "q758",
            "text": "Contenuti territoriali"
          }
        ]
      },
      {
        "id": "c759",
        "title": "Inserimento su portali e network di vendita selezionati",
        "items": [
          {
            "id": "q760",
            "text": "OTA"
          },
          {
            "id": "q761",
            "text": "Metasearch"
          },
          {
            "id": "q762",
            "text": "Consorzi"
          },
          {
            "id": "q763",
            "text": "DMC"
          },
          {
            "id": "q764",
            "text": "Marketplace verticali"
          }
        ]
      },
      {
        "id": "c765",
        "title": "Abilitazione alla vendita cross-selling",
        "items": [
          {
            "id": "q766",
            "text": "Camere"
          },
          {
            "id": "q767",
            "text": "Appartamenti"
          },
          {
            "id": "q768",
            "text": "Esperienze"
          },
          {
            "id": "q769",
            "text": "Servizi ancillari"
          },
          {
            "id": "q770",
            "text": "Portfolio collegato"
          }
        ]
      },
      {
        "id": "c771",
        "title": "Anticipo finanziario/minimo garantito o revenue guarantee",
        "items": [
          {
            "id": "q772",
            "text": "Condizioni"
          },
          {
            "id": "q773",
            "text": "Rischio"
          },
          {
            "id": "q774",
            "text": "Cash flow"
          },
          {
            "id": "q775",
            "text": "Sostenibilità economica"
          }
        ]
      },
      {
        "id": "c776",
        "title": "Google Workspace e strumenti professionali",
        "items": [
          {
            "id": "q777",
            "text": "Email dominio"
          },
          {
            "id": "q778",
            "text": "Drive"
          },
          {
            "id": "q779",
            "text": "Calendar staff"
          },
          {
            "id": "q780",
            "text": "Documentale"
          },
          {
            "id": "q781",
            "text": "Firme"
          },
          {
            "id": "q782",
            "text": "Collaborazione interna"
          }
        ]
      }
    ]
  }
];

const STORAGE_KEY = "velora-owner-assessment-v2";
const INTERVIEW_TEMPLATE_KEY = "velora-interview-template-v1";
function savedInterviewTemplate(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(INTERVIEW_TEMPLATE_KEY) || "null");
    if (Array.isArray(v) && v.length) return v;
    const legacy = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (legacy?.useCustomQuickSelection && legacy?.customQuickItemIds?.length) return legacy.customQuickItemIds;
    // Migrazione protettiva: recupera la selezione già salvata sulla scheda
    // quando il precedente software non aveva ancora una chiave modello globale.
    const archived = JSON.parse(localStorage.getItem("velora-analyzed-structures-v1") || "[]");
    if (Array.isArray(archived)) {
      const activeId = localStorage.getItem("velora-active-structure-v1");
      const active = archived.find((row: any) => row?.id === activeId);
      if (active?.useCustomQuickSelection && active.customQuickItemIds?.length) return active.customQuickItemIds;
      const candidates = archived.filter((row: any) => row?.useCustomQuickSelection && Array.isArray(row.customQuickItemIds) && row.customQuickItemIds.length);
      candidates.sort((x: any, y: any) => String(y.updatedAt || "").localeCompare(String(x.updatedAt || "")));
      if (candidates.length) return candidates[0].customQuickItemIds;
    }
  } catch {}
  return SCREENSHOT_INTERVIEW_PRESET_IDS;
}
const STRUCTURES_KEY = "velora-analyzed-structures-v1";
const ACTIVE_STRUCTURE_KEY = "velora-active-structure-v1";
const DELETED_STRUCTURES_KEY = "velora-deleted-structures-v1";
const UI_STATE_KEY = "velora-ui-state-v1";

function loadDeletedStructureIds(): Set<string> {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(DELETED_STRUCTURES_KEY) || "[]");
    return new Set(Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : []);
  } catch {
    return new Set();
  }
}

function isStructureDeleted(id: string): boolean {
  return loadDeletedStructureIds().has(id);
}

function markStructureDeleted(id: string) {
  const deleted = loadDeletedStructureIds();
  deleted.add(id);
  window.localStorage.setItem(DELETED_STRUCTURES_KEY, JSON.stringify([...deleted]));
}

function unmarkStructureDeleted(id: string) {
  const deleted = loadDeletedStructureIds();
  if (!deleted.delete(id)) return;
  window.localStorage.setItem(DELETED_STRUCTURES_KEY, JSON.stringify([...deleted]));
}

type PersistedUiState = {
  showStructures?: boolean;
  activeMacroId?: string;
  searchTerm?: string;
  auditSourceFilter?: string;
  scrollY?: number;
  autoAuditDraft?: { name: string; website: string; city: string; province: string; rooms: string };
};

function loadUiState(): PersistedUiState {
  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(UI_STATE_KEY) || "{}");
    return parsed && typeof parsed === "object" ? parsed as PersistedUiState : {};
  } catch {
    return {};
  }
}

// Aggiorna soltanto i riscontri pubblicati nel primo audit, senza toccare le note modificate dall'utente.
const SANTANTONIO_PREVIOUS_EVIDENCE: Record<string, string> = {
  q14: "Scheda camere e listino 2026 presenti, senza prezzo e disponibilità per data.",
  q385: "Confronto omogeneo impossibile: il sito non espone una tariffa diretta prenotabile per data.",
  q15: "Recensioni presenti senza data; widget con 5 Excellent non rappresentativo dei rating pubblici.",
  q141: "Codici rilevati sui portali, non sulle pagine principali del sito ufficiale.",
  q222: "CIN IT072003A100027082 coerente su Booking e Tripadvisor.",
  q261: "Galleria dedicata alle camere con circa dieci immagini.",
  q266: "Fotografie principalmente descrittive; limitati dettagli di esperienza ospite.",
  q308: "Schede su Booking, Hotels.com/Expedia, Trip.com e altri distributori.",
  q342: "Nel campione recente di Tripadvisor non sono state rilevate risposte della direzione.",
  q369: "Booking discreto; Google 3,6/5 e Tripadvisor 3,1/5 evidenziano un gap di percezione.",
  q372: "Posizione e pulizia apprezzate; camere e comfort generano riserve.",
  q669: "Booking circa 8,3/10 e Tripadvisor 4,1/5 per pulizia.",
  q670: "Recensioni ripetute su camere datate, arredi, rumore e assenza di climatizzazione.",
  q720: "Camere ampie e pulite, ma spesso descritte come semplici o datate.",
  q724: "Recensioni segnalano aggiornamenti necessari; impossibile ispezionare fisicamente.",
  q744: "Promessa di comfort da chiarire: solo 3 camere Superior su 24 hanno aria condizionata.",
};

type AnalyzedStructure = {
  id: string;
  name: string;
  city: string;
  province: string;
  rooms: string;
  website?: string;
  reportPath?: string;
  auditedAt?: string;
  ownerInfo: OwnerInfo;
  answers: Record<string, Answer>;
  rateQuotes?: RateQuote[];
  otaContentSnapshots?: OtaContentSnapshot[];
  availabilityProbes?: AvailabilityProbe[];
  auditData?: AuditData;
  assessmentMode: AssessmentMode;
  customQuickItemIds?: string[];
  useCustomQuickSelection?: boolean;
  updatedAt: string;
};

type VrboPresenceResult = {
  schema:"velora-vrbo-presence-v1";propertyId:string;propertyName:string;
  checkedAt:string;status:"candidates_found"|"not_identified"|"inconclusive";
  label:string;explanation:string;candidateUrls:string[];
  engines:{engine:string;searched:boolean;results:number|null}[];
  evidence:string;identityVerified:boolean;pricingChecked:boolean;absenceConfirmed:boolean;
};
type VrboPresenceState = {
  propertyId?:string;state:"not_started"|"queued"|"running"|"completed"|"failed";
  message?:string;error?:string;result?:VrboPresenceResult;
};
type OtaContentSnapshot = {
  otaId:"expedia"|"vrbo"|"holidu";propertyName:string;sourceUrl:string;observedAt:string;
  roomCount:number;visibleImageCount:number|null;photoAltSamples:string[];
  visibleServices:string[];descriptionExcerpt:string;
  evidenceScope:string;identityVerified:boolean;
};
type ExpediaPresentation = {
  visibleImageCount:number|null;photoAltSamples:string[];visibleServices:string[];
  descriptionExcerpt:string;roomCount:number;evidenceScope:string;
};
type ExpediaCompanionRoom = {
  roomType:string;total:number;currency?:"EUR"|"USD";board:string;refund:string;taxes:string;confidence:string;
};
type ExpediaCompanionCapture = {
  schema:"velora-expedia-visible-v1";pageTitle:string;propertyName:string;
  sourceUrl:string;checkin:string;checkout:string;nights:number;guests:number;
  rooms:ExpediaCompanionRoom[];presentation?:ExpediaPresentation;capturedAt:string;warning:string;propertyId:string;
};
type VrboCompanionCapture = Omit<ExpediaCompanionCapture,"schema"> & {schema:"velora-vrbo-visible-v1"};
type HoliduCompanionCapture = Omit<ExpediaCompanionCapture,"schema"> & {schema:"velora-holidu-visible-v1"};
type ExpediaFamilyOtaId = "hotels" | "travelocity";
type ExpediaFamilyCapture = Omit<ExpediaCompanionCapture,"schema"> & {
  schema:"velora-hotels-visible-v1" | "velora-travelocity-visible-v1";
  otaId:ExpediaFamilyOtaId;
};
const FAMILY_COMPANION_LABELS:Record<ExpediaFamilyOtaId,string>={hotels:"Hotels.com",travelocity:"Travelocity"};
const FAMILY_COMPANION_HOMES:Record<ExpediaFamilyOtaId,string>={hotels:"https://it.hotels.com/",travelocity:"https://www.travelocity.com/"};
function observedRateLabel(amount:number,currency:"EUR"|"USD"="EUR"):string {
  return (currency==="USD"?"$":"€")+amount.toLocaleString("it-IT",{minimumFractionDigits:2,maximumFractionDigits:2});
}
function familyCompanionHostMatches(otaId:ExpediaFamilyOtaId, url:string):boolean {
  try {
    const parsed=new URL(url);
    if(parsed.protocol!=="https:")return false;
    const host=parsed.hostname.toLowerCase();
    return otaId==="hotels"
      ? (host==="hotels.com"||host.endsWith(".hotels.com"))
      : (host==="travelocity.com"||host.endsWith(".travelocity.com"));
  } catch { return false; }
}
function matchingExpediaProperty(observed:string,expected:string,city:string):boolean {
  const normalize=(value:string)=>value.toLocaleLowerCase("it-IT")
    .normalize("NFKD").replace(/[\u0300-\u036f]/g,"")
    .replace(/[^a-z0-9]+/g," ").trim();
  const found=normalize(observed);
  const reference=normalize(expected);
  if(!found||!reference) return false;
  // Similar spellings such as Speculizzi/Specolizzi are NOT identity proof.
  // Do not silently whitelist a previously ambiguous Expedia listing.
  const insignificant=new Set(["hotel","masseria","tenuta","agriturismo","boutique","resort","spa","b","b","villa","rooms","suites"]);
  const tokens=reference.split(" ").filter(w=>w.length>3&&!insignificant.has(w));
  return tokens.length>0 && tokens.every(word=>found.split(" ").includes(word));
}
function nearbyBookingRoom(room:string,bookingRooms:string[]):{room:string;score:number}|null {
  const clean=(value:string)=>value.toLocaleLowerCase("it-IT")
    .normalize("NFKD").replace(/[\u0300-\u036f]/g,"")
    .replace(/[^a-z0-9]+/g," ")
    .split(" ").filter(word=>word.length>3&&!["camera","room","suite","vista","bagno","private","privato","letto","queen","king","piano"].includes(word));
  const wanted=new Set(clean(room));
  if(!wanted.size)return null;
  const ranked=bookingRooms.map(item=>{
    const actual=new Set(clean(item));
    const intersection=[...wanted].filter(word=>actual.has(word)).length;
    const score=2*intersection/(wanted.size+actual.size||1);
    return {room:item,score};
  }).sort((a,b)=>b.score-a.score);
  return ranked[0]?.score>=0.67 ? ranked[0] : null;
}

type RateQuote = {
  id: string;
  otaId: string;
  stayDate: string;
  observedAt: string;
  total: number;
  currency?: "EUR" | "USD"; // Older records without currency are EUR.
  nights: number;
  roomType: string;
  unitId?: string;
  referenceRoomKey?: string;
  bookingReferenceRoom?: string;
  roomMatchStatus?: string;
  roomMatchScore?: number;
  comparisonWarning?: string;
  guests: number;
  board: string;
  refund: string;
  audience: string;
  taxes: string;
  promotion: string;
  promotionKind?: string;
  originalTotal?: number;
  eventTag: string;
  sourceUrl: string;
  ratePlan?: string;
  origin?: "manual" | "pilot" | "browser-assisted";
  manualListingTitle?: string;
  manualIdentityConfirmed?: boolean;
  pilotKey?: string;
  pilotVerified?: boolean;
};

type BrowserPilotQuoteCandidate = {
  sourceUrl?: string;
  roomType: string;
  ratePlan?: string;
  total: number;
  nightlyRate?: number;
  displayedAmount?: number;
  displayedBasis?: "nightly" | "stay-total" | "unknown";
  priceDerivation?: string;
  comparisonSelected?: boolean;
  bookingReferenceRoom?: string;
  referenceRoomKey?: string;
  roomMatchStatus?: "booking-reference" | "same-room" | "different-room-fallback" | "not-selected" | string;
  roomMatchScore?: number;
  comparisonWarning?: string;
  currency: string;
  nights: number;
  guests: number;
  board: string;
  refund: string;
  audience: string;
  taxes: string;
  verified?: boolean;
  evidence?: string;
};

type BrowserPilotReviewTheme = {
  theme: string;
  count: number;
  weight?: string;
  sentiment?: string;
  phrases?: string[];
  examples?: string[];
  action?: string;
};

type BrowserPilotReputation = {
  status: string;
  source?: string;
  url?: string;
  name?: string;
  rating?: number | null;
  reviewCount?: number | null;
  sampleSize?: number;
  sampleAverage?: number | null;
  responseCount?: number;
  responseRate?: number;
  strengths?: BrowserPilotReviewTheme[];
  weaknesses?: BrowserPilotReviewTheme[];
  isolatedSignals?: BrowserPilotReviewTheme[];
  positiveSignals?: BrowserPilotReviewTheme[];
  sampleQuality?: "sampled" | "limited" | "no_text";
  sampleCoveragePct?: number | null;
  panelOpened?: boolean;
  scrollPasses?: number;
  recurringThemes?: BrowserPilotReviewTheme[];
  keywords?: { word: string; count: number }[];
  evidence?: string;
};

type BrowserPilotPhotoAudit = {
  status: string;
  source?: string;
  url?: string;
  score?: number;
  imageCount?: number;
  highResolutionCount?: number;
  altTextCount?: number;
  categoryCounts?: Record<string, number>;
  components?: Record<string, number>;
  strengths?: string[];
  gaps?: string[];
  actions?: string[];
  evidence?: string;
};

type BrowserPilotObservation = {
  otaId: string;
  month: string;
  checkin: string;
  checkout: string;
  nights?: number;
  adults?: number;
  status: string;
  evidence?: string;
  requestedUrl?: string;
  finalUrl?: string;
  title?: string;
  identityQuarantined?: boolean;
  identityQuarantineReason?: string;
  identityUnverified?: boolean;
  identityVerificationNote?: string;
  quotes?: BrowserPilotQuoteCandidate[];
};

type BrowserPilotOtaProfile = {
  status: string;
  url?: string;
  title?: string;
  rating?: number | null;
  ratingScale?: number | null;
  reviewCount?: number | null;
  recommendationRate?: number | null;
  visiblePrices?: { amount: number; currency: string; text?: string }[];
  outboundHosts?: string[];
  commercialHosts?: string[];
  commercialLinks?: { host: string; url: string; text?: string; otaId?: string }[];
  visibleExcerpt?: string;
  evidence?: string;
};

type DiscoveredPilotSource = {
  status: string;
  url?: string;
  candidateUrl?: string;
  title?: string;
  score?: number;
  evidence?: string;
  searchUrl?: string;
  identityVerified?: boolean;
  presenceDetected?: boolean;
  verification?: string;
};

type BrowserPilotResult = {
  schema: "velora-browser-audit-pilot-v1";
  propertyId: string;
  agentId?: string;
  propertyName?: string;
  createdAt: string;
  bookingEngine?: { status: string; provider: string; url: string; mode: string; evidence: string; otaName?:string; otaUrl?:string; otaSourcePage?:string; clickVerified?:boolean };
  directBookingVerification?: { status?: string; navigation?: string; bookingFlow?: string; availability?: string; datedPrices?: unknown[]; controls?: {dates?: boolean; guests?: boolean; bookingAction?: boolean}; evidence?: string[]; ctaNavigation?: {status?:string;resolvedUrl?:string;connectionType?:string;provider?:string;evidence?:string[]} };
  siteTraffic?:{provider?:string;status?:string;domain?:string;scope?:string;measurement?:string;
    visitsMonthlyEstimate?:number|null;wholeSiteVisits?:number|null;estimateType?:string;
    month?:string;confidence?:string;momChangePct?:number|null;retrievedAt?:string;
    sourcesPct?:Record<string,number>;topRegions?:Array<{country:string;sharePct:number}>;
    reportUrl?:string;note?:string;monthlyVisits?:Array<{month:string;visits:number}>;
    annualSummaries?:Array<{year:number;sumAvailableMonths:number;monthsAvailable:number;monthsMissing?:string[];completeYear:boolean}>;
    bounceRatePct?:number|null;pagesPerVisit?:number|null;timeOnSiteSeconds?:number|null;schemaVersion?:number};
  bookingReferenceStays?:Array<{requestedCheckin?:string;requestedCheckout?:string;checkin?:string;checkout?:string;adults?:number;status?:string}>;
  directCommercialAudit?: { status?: string; evidence?: string[]; robotsDiagnostic?:{url?:string;httpStatus?:number;allowed?:boolean|null;error?:string}; searchedTotal?:number; plannedTotal?:number; plannedStays?:Array<{checkin:string;checkout:string;adults:number}>; observedRoomPrices?:Array<{checkin:string;checkout:string;guests:number;nights:number;roomType:string;displayedAmount:number;currency:string;priceBasis:string;dateContextConfirmed:boolean;occupancyConfirmed:boolean;sourceUrl?:string;conditions?:string}>; verifiedQuotes?: Array<{checkin:string;checkout:string;guests:number;nights:number;roomType:string;referenceRoomKey?:string;total:number;board:string;refund:string;taxes:string;audience:string;sourceUrl?:string;verified?:boolean}>;
    samples?: Array<{checkin:string;checkout:string;guests:number;nights:number;status:string;sourceUrl?:string;availability?:string;
      navigation?:{openingMethod?:string;httpStatus?:number|null;siteHttpStatus?:number|null;pageReached?:boolean;reason?:string;fallbackUsed?:boolean};
      formReadiness?:{ready?:boolean;checkin?:boolean;checkout?:boolean;controls?:number;frameUrl?:string;reason?:string};
      diagnosticScreenshot?:string;
      searchSubmitted?:boolean;datesConfirmedAfterSearch?:boolean;searchAction?:{submitted?:boolean;reason?:string;action?:string};dateAttempts?:Array<{frameUrl?:string;dates?:{applied?:boolean;reason?:string;trace?:string[];method?:string;displayedDates?:{checkin?:string;checkout?:string}};error?:string}>;occupancyControl?:{confirmed?:boolean;evidence?:string};controls?:{applied?:boolean;reason?:string};
      visiblePrices?:Array<{amount:number;text:string}>;quotes?:Array<{roomType:string;displayedAmount:number;currency:string;displayedBasis:string;verified:boolean;evidence:string}>;
      formDiagnostic?:{fieldSamples?:Array<{type?:string;label?:string;readOnly?:boolean}>;searchActions?:string[];dateWidgets?:number};
      frameDiagnostics?:Array<{frameUrl?:string;form?:{fieldSamples?:Array<{type?:string;label?:string;readOnly?:boolean}>;searchActions?:string[];dateWidgets?:number}}>;
      evidence?:string[]}> };
  navigationAudit?: {pagesVisited?:number;internalLinksSeen?:number;failedPages?:Array<{url:string;status?:number;error?:string}>;status?:string;evidence?:string};
  discoveredSources?: Record<string, DiscoveredPilotSource>;
  otaProfiles?: Record<string, BrowserPilotOtaProfile>;
  reputation?: BrowserPilotReputation;
  bookingReputation?: BrowserPilotReputation;
  photoAudit?: BrowserPilotPhotoAudit;
  discoveryProgress?: {
    stage?: string;
    completed?: number;
    total?: number;
    otaId?: string;
    label?: string;
    updatedAt?: string;
  };
  plan?: { month?: string; checkin?: string; checkout?: string; nights?: number; adults?: number }[];
  roomReferences?: {
    checkin: string;
    checkout: string;
    roomType: string;
    referenceRoomKey: string;
    matchedOtas?: number;
    evidence?: string;
  }[];
  observations: BrowserPilotObservation[];
};

const SITE_TRAFFIC_LABELS:Record<string,string>={
  search:"Ricerca organica",direct:"Accessi diretti",referrals:"Siti referenti",
  search_paid:"Ricerca a pagamento",display_ads:"Pubblicità display",
  social:"Social",affiliate:"Affiliazioni",mail:"Email",
  gen_ai:"Intelligenza artificiale",other:"Altre fonti"
};

function SiteTrafficDetails({traffic}:{traffic:NonNullable<BrowserPilotResult["siteTraffic"]>}) {
  const history=(traffic.monthlyVisits||[])
    .filter(row=>/^20\d{2}-(0[1-9]|1[0-2])$/.test(row.month) && Number.isFinite(row.visits))
    .sort((a,b)=>a.month.localeCompare(b.month));
  const sources=Object.entries(traffic.sourcesPct||{})
    .filter(([,share])=>Number.isFinite(share)&&share>=0&&share<=100)
    .sort((a,b)=>b[1]-a[1]);
  const annual=traffic.annualSummaries||[];
  if(!history.length&&!sources.length&&!(traffic.timeOnSiteSeconds!=null))
    return <p className="mt-2 text-[11px] text-[#50627F]">Vaneform non ha fornito uno storico mensile o una ripartizione dei canali per questo dominio.</p>;
  return <div className="mt-3 grid gap-3 text-[11px]">
    {history.length>0&&<div>
      <p className="mb-2 font-black">Visite stimate mese per mese</p>
      <div className="overflow-x-auto"><table className="w-full min-w-[320px] text-left">
        <thead><tr className="border-b border-[#D8D3E2]"><th className="py-1 pr-3">Mese</th><th className="py-1 text-right">Visite stimate</th></tr></thead>
        <tbody>{history.map(item=><tr key={item.month} className="border-b border-[#E5DDF1]">
          <td className="py-1 pr-3">{new Date(item.month+"-01T12:00:00Z").toLocaleDateString("it-IT",{month:"long",year:"numeric",timeZone:"UTC"})}</td>
          <td className="py-1 text-right font-bold">{item.visits.toLocaleString("it-IT")}</td>
        </tr>)}</tbody>
      </table></div>
      {annual.map(y=><p key={y.year} className="mt-2">
        <b>{y.completeYear?"Totale stimato "+y.year:"Somma mesi disponibili "+y.year}:</b>
        {" "}{y.sumAvailableMonths.toLocaleString("it-IT")} visite · {y.monthsAvailable}/12 mesi.
        {!y.completeYear?" Non è un totale annuale completo.":""}
      </p>)}
    </div>}
    {sources.length>0&&<div>
      <p className="mb-2 font-black">Provenienza stimata del traffico · {traffic.month||"ultimo mese disponibile"}</p>
      {sources.map(([channel,share])=><div key={channel} className="mb-1.5 flex items-center gap-2">
        <span className="w-[135px] shrink-0">{SITE_TRAFFIC_LABELS[channel]||channel}</span>
        <div className="h-2 flex-1 overflow-hidden rounded bg-[#D8D3E2]">
          <div className="h-full rounded bg-[#5478A6]" style={{width:Math.min(100,share)+"%"}}/>
        </div>
        <span className="w-12 shrink-0 text-right font-semibold">{share.toLocaleString("it-IT")}%</span>
      </div>)}
    </div>}
    {(traffic.timeOnSiteSeconds!=null||traffic.pagesPerVisit!=null||traffic.bounceRatePct!=null)&&
      <p className="text-[#50627F]">
        {traffic.timeOnSiteSeconds!=null?"Durata media "+Math.floor(traffic.timeOnSiteSeconds/60)+"m "+Math.round(traffic.timeOnSiteSeconds%60)+"s · ":""}
        {traffic.pagesPerVisit!=null?"Pagine/visita "+traffic.pagesPerVisit.toLocaleString("it-IT")+" · ":""}
        {traffic.bounceRatePct!=null?"Frequenza di rimbalzo "+traffic.bounceRatePct.toLocaleString("it-IT")+"%":""}
      </p>}
    <p className="text-[#50627F]">Stime per dominio, non conteggi Analytics. I mesi non disponibili non valgono zero; il totale annuale si mostra soltanto con 12 mesi.</p>
  </div>;
}

function formatLeonardoTechnicalLog(result: BrowserPilotResult): string {
  const commercial=result.directCommercialAudit;
  if(!commercial) return "Leonardo: nessun risultato commerciale salvato.";
  const lines=[
    "VELORA · LOG TECNICO LEONARDO",
    "Struttura: "+(result.propertyName||result.propertyId),
    "Esito: "+(commercial.status||"non verificato"),
    ...(result.bookingEngine?.url?["Booking engine individuato: "+result.bookingEngine.url,
      "Fornitore: "+(result.bookingEngine.provider||"non riconosciuto")]:[]),
    ...(commercial.robotsDiagnostic?["Robots.txt: "+(commercial.robotsDiagnostic.url||"n.d.")+
      " · HTTP "+(commercial.robotsDiagnostic.httpStatus??"n.d.")+
      " · "+(commercial.robotsDiagnostic.allowed===true?"consentito":commercial.robotsDiagnostic.allowed===false?"non consentito":"non verificabile")+
      (commercial.robotsDiagnostic.error?" · "+commercial.robotsDiagnostic.error:"")]:[]),
    ...(result.bookingEngine?.status==="ota_redirect"
      ? ["Prenota ora → OTA: "+(result.bookingEngine.otaName||"non identificata"),
        "Pagina origine: "+(result.bookingEngine.otaSourcePage||"non rilevata"),
        "URL OTA: "+(result.bookingEngine.otaUrl||"non rilevato"),
        "Booking engine diretto NON rilevato."] : []),
    "Traffico esterno Vaneform: "+(result.siteTraffic?.status||"non acquisito")+
      (result.siteTraffic?.wholeSiteVisits!=null
        ?" · "+Number(result.siteTraffic.wholeSiteVisits)+" visite/mese stimate":""),

    "Ricerche effettivamente inviate: "+Number(commercial.searchedTotal||0),
    "Tariffe camere lette: "+(commercial.observedRoomPrices||[]).length,
    "Preventivi verificati: "+(commercial.verifiedQuotes||[]).length,
    ...(commercial.evidence||[]).map(message=>"Sintesi: "+message),
  ];
  for(const [index,sample] of (commercial.samples||[]).entries()){
    lines.push("","TENTATIVO "+(index+1)+" · "+sample.checkin+" → "+sample.checkout,
      "Stato: "+sample.status+" · Ricerca inviata: "+(sample.searchSubmitted?"SI":"NO"),
      "Navigazione: "+(sample.navigation?.openingMethod||"n.d.")+
        " · HTTP sito "+(sample.navigation?.siteHttpStatus??"n.d.")+
        " · HTTP motore "+(sample.navigation?.httpStatus??"n.d."),
      "Dettaglio apertura: "+(sample.navigation?.reason||"n.d."),
      "Modulo disponibile: "+(sample.formReadiness?.ready?"SI":"NO")+
        " · frame "+(sample.formReadiness?.frameUrl||"n.d.")+
        " · controlli "+(sample.formReadiness?.controls??0));
    for(const [j,attempt] of (sample.dateAttempts||[]).entries()){
      lines.push("Frame "+(j+1)+": "+(attempt.frameUrl||"n.d."),
        "  Date: "+(attempt.dates?.applied?"applicate":"NON applicate")+
        " · "+(attempt.dates?.method||"senza metodo"),
        "  Errore: "+(attempt.dates?.reason||attempt.error||"nessun errore dichiarato"));
      for(const step of attempt.dates?.trace||[])lines.push("  Passaggio: "+step);
    }
    for(const frame of sample.frameDiagnostics||[]){
      const labels=(frame.form?.fieldSamples||[]).map(field=>
        [field.type,field.label,field.readOnly?"sola lettura":""].filter(Boolean).join(" · "));
      lines.push("Diagnostica frame: "+(frame.frameUrl||"n.d."),
        "  Campi: "+(labels.join(" | ")||"nessuno"),
        "  Azioni: "+((frame.form?.searchActions||[]).join(" | ")||"nessuna"),
        "  Calendari: "+(frame.form?.dateWidgets??0));
    }
    if(sample.diagnosticScreenshot)lines.push("Schermata sul PC: "+sample.diagnosticScreenshot);
    for(const evidence of sample.evidence||[])lines.push("Evidenza: "+evidence);
  }
  return lines.join("\n");
}

type VerifiedRatingChannel = { id:string; label:string; raw:number; scale:number; normalized:number; reviewCount:number|null };
function verifiedRatingChannels(result: BrowserPilotResult | null | undefined): VerifiedRatingChannel[] {
  if (!result) return [];
  const values:VerifiedRatingChannel[]=[];
  const google=result.reputation;
  if(google && ["sampled","listing_found_no_reviews"].includes(google.status) && Number.isFinite(google.rating) && Number(google.rating)>0 && Number(google.rating)<=5) {
    values.push({id:"google",label:"Google",raw:Number(google.rating),scale:5,
      normalized:Number(google.rating),reviewCount:google.reviewCount??null});
  }
  const labels:Record<string,string>={booking:"Booking.com",agoda:"Agoda",airbnb:"Airbnb",
    expedia:"Expedia",vrbo:"Vrbo",holidu:"Holidu",hotels:"Hotels.com",
    trip:"Trip.com",priceline:"Priceline",travelocity:"Travelocity"};
  for(const [id,p] of Object.entries(result.otaProfiles||{})) {
    const raw=Number(p.rating),scale=Number(p.ratingScale);
    if(!labels[id] || p.status!=="sampled" || p.rating===null || p.rating===undefined ||
       p.ratingScale===null || p.ratingScale===undefined ||
       !Number.isFinite(raw)||!Number.isFinite(scale)||scale<=0||raw<=0||raw>scale) continue;
    values.push({id,label:labels[id],raw,scale,normalized:(raw/scale)*5,reviewCount:p.reviewCount??null});
  }
  return values;
}

function mergeBrowserPilotResults(previous: BrowserPilotResult | null | undefined, next: BrowserPilotResult): BrowserPilotResult {
  if (!previous || previous.propertyId !== next.propertyId) return next;
  // v98: conserva il progresso della STESSA scansione; non mescolare le OTA di
  // esecuzioni differenti (il loro storico resta distinto sul backend).
  if (previous.createdAt && next.createdAt && previous.createdAt !== next.createdAt) {
    return next;
  }
  const observations = new Map<string, BrowserPilotObservation>();
  for (const item of previous.observations || []) {
    observations.set([item.otaId,item.month,item.checkin,item.checkout].join("|"), item);
  }
  for (const item of next.observations || []) {
    observations.set([item.otaId,item.month,item.checkin,item.checkout].join("|"), item);
  }
  return {
    ...previous,
    ...next,
    createdAt: next.createdAt || previous.createdAt,
    bookingEngine: next.bookingEngine?.status && next.bookingEngine.status !== "unverified" ? next.bookingEngine : previous.bookingEngine,
    discoveredSources: { ...(previous.discoveredSources || {}), ...(next.discoveredSources || {}) },
    otaProfiles: { ...(previous.otaProfiles || {}), ...(next.otaProfiles || {}) },
    reputation: next.reputation?.status ? next.reputation : previous.reputation,
    bookingReputation: next.bookingReputation?.status ? next.bookingReputation : previous.bookingReputation,
    photoAudit: next.photoAudit?.status ? next.photoAudit : previous.photoAudit,
    siteTraffic: next.siteTraffic?.status ? next.siteTraffic : previous.siteTraffic,
    roomReferences: next.roomReferences?.length ? next.roomReferences : previous.roomReferences,
    observations: [...observations.values()].sort((a,b) => (a.month + a.otaId).localeCompare(b.month + b.otaId)),
  };
}

type AvailabilityStatus = "no-rate" | "calendar-closed" | "blocked";

type AvailabilityProbe = {
  id: string;
  otaId: string;
  stayDate: string;
  observedAt: string;
  status: AvailabilityStatus;
  roomType: string;
  guests: number;
  sourceUrl: string;
  note: string;
};

const EMPTY_AVAILABILITY_DRAFT: AvailabilityProbe = {
  id: "", otaId: "booking", stayDate: "", observedAt: "", status: "no-rate",
  roomType: "Matrimoniale", guests: 2, sourceUrl: "", note: "",
};

const AVAILABILITY_LABELS: Record<AvailabilityStatus, string> = {
  "no-rate": "Nessun prezzo mostrato per questa ricerca",
  "calendar-closed": "Data non selezionabile / calendario non aperto",
  blocked: "Verifica impedita dal portale",
};

const EMPTY_RATE_DRAFT: RateQuote = {
  id: "", otaId: "booking", stayDate: "", observedAt: "", total: 0,
  nights: 1, roomType: "Matrimoniale", unitId: "", guests: 2, board: "Colazione inclusa",
  refund: "Rimborsabile", audience: "Pubblico senza login", taxes: "IVA inclusa, tassa di soggiorno esclusa",
  promotion: "", promotionKind: "Non verificata", originalTotal: 0, eventTag: "", sourceUrl: "",
};

function providerFromBookingUrl(value: string): { provider: string; mode: string; status: AuditStatus } | null {
  try {
    const url = new URL(value.trim());
    if (!['https:', 'http:'].includes(url.protocol)) return null;
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'booking.bedzzle.com' || host.endsWith('.booking.bedzzle.com')) {
      return { provider: 'Bedzzle', mode: 'Fornitore indicato dal dominio del percorso di prenotazione', status: 'present' };
    }
    if (host.endsWith('.kross.travel') || host === 'book.krossbooking.com') {
      return { provider: 'Kross Booking', mode: 'Fornitore indicato dal dominio del percorso di prenotazione', status: 'present' };
    }
    if (host === 'book.ermeshotels.com' || host.endsWith('.book.ermeshotels.com')) {
      return { provider: 'ErmesHotels', mode: 'Fornitore indicato dal dominio del percorso di prenotazione', status: 'present' };
    }
    if (host.endsWith('.praenoto.it')) {
      return { provider: 'Praenoto (Booking Designer)', mode: 'Fornitore indicato dal dominio del percorso di prenotazione', status: 'present' };
    }
    if (['booking.com', 'airbnb.com', 'expedia.com', 'expedia.it', 'vrbo.com', 'hotels.com', 'agoda.com', 'trip.com'].some((domain) => host === domain || host.endsWith(`.${domain}`))) {
      return null;
    }
    return { provider: '', mode: `Fornitore non identificato dal dominio ${host}`, status: 'partial' };
  } catch {
    return null;
  }
}

function formatPilotElapsed(milliseconds: number): string {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return hours > 0
    ? `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
    : `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function todayLocalIso(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function rateCohortKey(quote: RateQuote): string {
  const physicalUnit = quote.referenceRoomKey?.trim().toLowerCase()
    || quote.unitId?.trim().toLowerCase()
    || `non-verificata:${quote.otaId}:${quote.roomType.trim().toLowerCase()}`;
  return [physicalUnit, quote.guests, quote.nights, quote.board, quote.refund, quote.audience, quote.taxes, quote.currency||"EUR"].join("|");
}

function rateCohortLabel(quote: RateQuote): string {
  const room = quote.referenceRoomKey
    ? `Reference Booking: ${quote.bookingReferenceRoom || quote.roomType}`
    : quote.unitId?.trim()
      ? `Unità ${quote.unitId.trim()}`
      : `${quote.roomType} (camera non comparabile)`;
  return `${room} · ${quote.guests} ospiti · ${quote.nights} notte/i · ${quote.board} · ${quote.refund} · ${quote.audience} · ${quote.taxes} · ${quote.currency||"EUR"}`;
}

function monthKeys(from: string, count = 12): string[] {
  const [year, month] = from.split("-").map(Number);
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1 + index, 1));
    return date.toISOString().slice(0, 7);
  });
}

function futureMonthKeys(date = new Date()): string[] {
  return monthKeys(todayLocalIso(date).slice(0, 7), 24 - date.getMonth());
}

function latestRateQuotes(quotes: RateQuote[], cohort: string): RateQuote[] {
  const latest = new Map<string, RateQuote>();
  const today = todayLocalIso();
  for (const quote of quotes.filter((item) => rateCohortKey(item) === cohort && Number.isFinite(item.total) && item.total > 0 && Number.isFinite(item.nights) && item.nights > 0 && /^\d{4}-\d{2}-\d{2}$/.test(item.stayDate) && item.stayDate >= today)) {
    const key = `${quote.otaId}|${quote.stayDate}`;
    const old = latest.get(key);
    if (!old || old.observedAt < quote.observedAt) latest.set(key, quote);
  }
  return [...latest.values()];
}

function monthlyAvailabilitySummary(probes: AvailabilityProbe[], month: string, otaId: string): string {
  const latest = new Map<string, AvailabilityProbe>();
  for (const probe of probes.filter((item) => item.otaId === otaId && item.stayDate.startsWith(month) && item.stayDate >= todayLocalIso())) {
    const key = `${probe.stayDate}|${probe.roomType}|${probe.guests}`;
    const old = latest.get(key);
    if (!old || old.observedAt < probe.observedAt) latest.set(key, probe);
  }
  const values = [...latest.values()];
  if (!values.length) return "Non verificato";
  const counts = { "no-rate": 0, "calendar-closed": 0, blocked: 0 };
  values.forEach((item) => { counts[item.status] += 1; });
  return [counts["no-rate"] && `Prezzo non mostrato: ${counts["no-rate"]} data/e`, counts["calendar-closed"] && `Calendario non aperto: ${counts["calendar-closed"]} data/e`, counts.blocked && `Verifica impedita: ${counts.blocked} data/e`].filter(Boolean).join("; ");
}

function pilotCoverageSummary(result: BrowserPilotResult | null | undefined, month: string, otaId: string): string {
  const entries = (result?.observations || []).filter((item) => item.month === month && item.otaId === otaId);
  if (!entries.length) return "";
  const item = entries[entries.length - 1];
  if(result) {
    const identityWarning=pilotListingIdentityWarning(result,item);
    if(identityWarning) return identityWarning;
  }
  const quotes = Array.isArray(item.quotes) ? item.quotes : [];
  const quoteCount = quotes.length;
  const verifiedCount = quotes.filter((quote) => quote.verified).length;

  if (item.status === "quote_candidates") {
    if (!quoteCount) return "Tariffe rilevate";
    if (otaId === "booking") {
      if (verifiedCount === quoteCount) return `Tariffe rilevate: ${quoteCount} · camera e prezzo validati`;
      if (verifiedCount > 0) return `Tariffe rilevate: ${quoteCount} · ${verifiedCount} validate · confronto OTA da completare`;
      return `Tariffe rilevate: ${quoteCount} · condizioni da completare`;
    }
    return verifiedCount
      ? `Tariffe rilevate: ${quoteCount} · ${verifiedCount} validate`
      : `Prezzi rilevati: ${quoteCount} · attribuzione camera/piano da verificare`;
  }

  if (item.status === "quote_candidates_unverified") {
    if (!quoteCount) return "Prezzi rilevati · attribuzione da verificare";
    return otaId === "booking"
      ? `Tariffe rilevate: ${quoteCount} · associazione camera/piano non ancora validata`
      : `Prezzi rilevati: ${quoteCount} · attribuzione camera/piano da verificare`;
  }

  const discovery = result?.discoveredSources?.[otaId];
  if (item.status === "source_missing" && (discovery?.presenceDetected || discovery?.candidateUrl)) {
    return "Pagina OTA rilevata · identità/prezzo da verificare";
  }
  const labels: Record<string, string> = {
    no_public_rate: "Nessuna tariffa pubblica rilevata sulle date testate",
    needs_human_review: "Pagina letta · prezzo non attribuibile con certezza",
    dates_unconfirmed: "Date non confermate dal portale",
    date_adapter_missing: "Date non applicate automaticamente",
    source_not_retested: "Scheda non ritestata nel test rapido",
    source_missing: "Scheda non individuata automaticamente in questo passaggio",
    rate_limited: "Portale limita temporaneamente la verifica",
    rate_limited_session: "Accesso limitato per questa scansione: richieste successive sospese",
    access_blocked: "Accesso negato senza verifica completabile",
    source_unverified: "Pagina candidata trovata, identità da confermare",
    portal_redirect: "Reindirizzamento verso altro portale · prezzi non attribuiti",
    wrong_property_listing: "Identità della pagina non confermata",
    blocked: "Verifica impedita dal portale",
    http_error: "Errore HTTP durante la verifica",
    navigation_error: "Errore di navigazione durante la verifica",
    empty_page: "Pagina senza contenuto tariffario leggibile",
    dated_search_inconclusive: "Ricerca datata non conclusiva",
    login_required: "Login richiesto dal portale · nessun prezzo usato",
  };
  return labels[item.status] || item.status || "";
}

function pilotProfileMetricFallback(profile: BrowserPilotOtaProfile): string {
  const labels: Record<string,string> = {
    source_missing: "Non individuato in questa scansione",
    http_error: "Non leggibile (HTTP)",
    rate_limited: "Temporaneamente limitato",
    blocked: "Bloccato dal portale",
    robots_denied: "Accesso automatico non consentito",
    robots_unavailable: "Verifica non conclusiva",
    navigation_error: "Verifica non conclusiva",
    sampled: "Dato non esposto",
  };
  return labels[profile.status] || "Dato non disponibile";
}

function pilotProfileMetric(value: number | null | undefined, profile: BrowserPilotOtaProfile, suffix = ""): string {
  return Number.isFinite(value) ? `${Number(value).toFixed(suffix === "%" ? 1 : 0)}${suffix}` : pilotProfileMetricFallback(profile);
}

function monthlyCoverageSummary(quotes: RateQuote[], probes: AvailabilityProbe[], month: string, otaId: string, pilotResult?: BrowserPilotResult | null): string {
  const priceCount = monthlyRateCell(quotes, month, otaId).count;
  const probeSummary = monthlyAvailabilitySummary(probes, month, otaId);
  const manualSummary = [priceCount && `Prezzo visibile: ${priceCount} data/e`, probeSummary !== "Non verificato" && probeSummary].filter(Boolean).join("; ");
  return manualSummary || pilotCoverageSummary(pilotResult, month, otaId) || "Non verificato";
}

function promotionSummary(quote: RateQuote): string {
  const type = quote.promotionKind || (quote.promotion ? "Tipo non classificato" : "Non verificata");
  const discount = Number(quote.originalTotal) > quote.total
    ? ` · -${((1 - quote.total / Number(quote.originalTotal)) * 100).toFixed(1)}% rispetto al prezzo barrato`
    : "";
  return `${type}${quote.promotion ? ` · ${quote.promotion}` : ""}${discount}`;
}

function monthlyRateCell(quotes: RateQuote[], month: string, otaId: string): { average: number | null; count: number; verified: number; deltaPct: number | null; matched: number } {
  // EUR is the only unit allowed in EUR monthly averages and Booking deltas.
  const own = quotes.filter((quote) => quote.otaId === otaId && quote.stayDate.startsWith(month)
    && (quote.currency||"EUR")==="EUR");
  if (!own.length) return { average: null, count: 0, verified: 0, deltaPct: null, matched: 0 };
  const average = own.reduce((sum, quote) => sum + quote.total / quote.nights, 0) / own.length;
  // Manual quotes have a human-stated source but are never parser-validated.
  const verified = own.filter((quote) => quote.origin === "pilot" && quote.pilotVerified === true).length;
  const pairs = otaId === "booking" ? [] : own.flatMap((quote) => {
    if (quote.origin === "pilot" && quote.pilotVerified === false) return [];
    const comparisonUnit = quote.referenceRoomKey?.trim().toLowerCase() || quote.unitId?.trim().toLowerCase();
    if (!comparisonUnit) return [];
    const base = quotes.find((other) => other.otaId === "booking" && (other.currency||"EUR")==="EUR" &&
      !(other.origin === "pilot" && other.pilotVerified === false) &&
      (other.referenceRoomKey?.trim().toLowerCase() || other.unitId?.trim().toLowerCase()) === comparisonUnit &&
      other.stayDate === quote.stayDate && other.observedAt.slice(0, 10) === quote.observedAt.slice(0, 10));
    return base ? [{ own: quote.total / quote.nights, base: base.total / base.nights }] : [];
  });
  const deltaPct = pairs.length ? pairs.reduce((sum, pair) => sum + 100 * (pair.own - pair.base) / pair.base, 0) / pairs.length : null;
  return { average, count: own.length, verified, deltaPct, matched: pairs.length };
}
function normalizedRateToken(value: string | undefined): string {
  return String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
}

const PILOT_TARIFF_OTA_IDS = ["booking","agoda","airbnb","vrbo","holidu","expedia","hotels","travelocity","trip","priceline"] as const;
const PILOT_OTA_LABELS: Record<string,string> = {
  booking:"Booking.com", airbnb:"Airbnb", expedia:"Expedia", hotels:"Hotels.com", vrbo:"Vrbo",
  holidu:"Holidu", agoda:"Agoda", trip:"Trip.com", priceline:"Priceline", travelocity:"Travelocity",
  tripadvisor:"Tripadvisor", trivago:"Trivago", googlehotels:"Google Hotels", holidaycheck:"HolidayCheck",
};

// UI-level safeguard: keep raw parser evidence, but never silently treat a
// clearly different OTA listing as the property being audited.
const PILOT_GENERIC_PROPERTY_TOKENS=new Set([
  "villa","tenuta","masseria","agriturismo","hotel","relais","resort",
  "agriresort","b","bb","bed","breakfast","suites","suite","appartamento",
  "apartments","apartment","camera","camere","casa","dimora","holiday",
  "luxury","booking","airbnb","agoda","expedia","spa","in","di","del",
  "della","the","and","le","la","il","con","it","italia","italy",
  "si","apre","nuova","finestra","www","com","vista","mare",
]);
function pilotDistinctiveNameWords(value:string):string[] {
  return (value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()
    .replace(/[^a-z0-9]+/g," ").trim().split(/\s+/)
    .filter(token=>token.length>=4&&!PILOT_GENERIC_PROPERTY_TOKENS.has(token));
}
function pilotListingIdentityWarning(result:BrowserPilotResult,observation:BrowserPilotObservation):string {
  // A challenge/login page is NOT a competing property. Its HTML title is
  // often "Sei un robot?" or "Sign in", never a listing identity.
  const technicalStatuses=new Set([
    "rate_limited","rate_limited_session","access_blocked","blocked",
    "http_error","navigation_error","robots_denied","robots_unavailable",
    "login_required","human_verification_pending","portal_redirect"
  ]);
  if(technicalStatuses.has(observation.status)) return "";
  const expected=String(result.propertyName||"").trim();
  if(!expected) return "";
  const expectedWords=pilotDistinctiveNameWords(expected);
  if(!expectedWords.length) return "";
  const discovery=result.discoveredSources?.[observation.otaId];
  // An unverified URL is never evidence that a property's identity matches.
  // Booking title is the property name; Airbnb multi-listing uses the listing
  // title (often stored in roomType); for other portals prefer the page title.
  const ownTitle=String(observation.title||discovery?.title||"").trim();
  const airbnbListing=observation.otaId==="airbnb"
    ? String((observation.quotes||[]).find(q=>/villa|agriturismo|masseria|tenuta|hotel|relais|resort|b&b|dimora/i.test(String(q.roomType||"")))?.roomType||"").trim()
    : "";
  const listingName=observation.otaId==="airbnb" ? (airbnbListing||ownTitle) : ownTitle;
  if (!listingName) return "";
  // Even when an older agent assigned a generic status, never treat a
  // security/login screen as evidence of another accommodation.
  if(/^(sei un robot\??|are you a robot\??|verify you are human|access denied|accesso negato|sign in|login|captcha|security check)/i.test(listingName) ||
    /(?:captcha|robot|security check|verifica.*sicurezza|account\/signin)/i.test(listingName)) return "";
  const candidateWords=pilotDistinctiveNameWords(listingName);
  if(!candidateWords.length) return "";
  if(expectedWords.some(word=>candidateWords.includes(word))) return "";
  // Treat strongly different observed titles as identity mismatches, not a
  // proof of a different legal property. No price is used for comparison.
  return "Identità non coerente: struttura richiesta «"+expected+"», scheda osservata «"+listingName.slice(0,110)+"». Prezzi esclusi dal confronto.";
}
// A wrong-property listing is retained ONLY as diagnostic evidence.
// Its price must not count in this property's rates or enter the PDF.
function pilotWrongListingReason(result:BrowserPilotResult,observation:BrowserPilotObservation):string {
  // Old cached data may label a robot/login challenge as wrong_property_listing:
  // ignore the challenge heading but preserve status and technical evidence.
  if(/^(sei un robot|are you a robot|verify you are human|sign in|login|captcha|security check)/i.test(String(observation.title||"").trim())) return "";
  const mismatch=pilotListingIdentityWarning(result,observation);
  if(mismatch)return mismatch;
  const confirmedMismatch=["wrong_property_listing","wrong_property",
    "identity_mismatch","listing_identity_mismatch"].includes(observation.status);
  const explicitQuarantine=Boolean(observation.identityQuarantined &&
    /annuncio diverso|altra struttura|another property/i.test(
      observation.identityQuarantineReason||""));
  // Old agent versions incorrectly quarantined a merely unverified Booking
  // page. Do not turn that *uncertainty* into a false "different hotel" alert.
  if(confirmedMismatch||explicitQuarantine)
    return "Scheda di altra struttura: identificazione non corrispondente.";

  return "";
}
function pilotEligiblePriceObservations(result:BrowserPilotResult|null|undefined):BrowserPilotObservation[] {
  if(!result)return [];
  return (result.observations||[]).filter(observation=>!pilotWrongListingReason(result,observation));
}
function pilotComparisonEvidence(result:BrowserPilotResult|null|undefined):{comparable:boolean; channels:number; identityWarnings:string[]} {
  if(!result) return {comparable:false,channels:0,identityWarnings:[]};
  const warnings=new Set<string>();
  const cohorts=new Map<string,Set<string>>();
  for(const obs of result.observations||[]) {
    const warning=pilotWrongListingReason(result,obs);
    if(warning) { warnings.add((PILOT_OTA_LABELS[obs.otaId]||obs.otaId)+": "+warning);continue; }
    for(const q of obs.quotes||[]) {
      if(!q.verified || !q.referenceRoomKey || q.comparisonSelected===false) continue;
      const conditions=[q.board,q.refund,q.taxes,q.audience].map(normalizedRateToken);
      if(conditions.some(value=>!value || /da verificare|non verificat|unknown|not verified/.test(value))) continue;
      const key=[obs.checkin,obs.checkout,q.referenceRoomKey,q.guests,q.nights,...conditions].join("|");
      if(!cohorts.has(key)) cohorts.set(key,new Set());
      cohorts.get(key)!.add(obs.otaId);
    }
  }
  const compared=[...cohorts.values()].filter(channels=>channels.size>=2);
  return {comparable:compared.length>0,channels:compared.length?Math.max(...compared.map(c=>c.size)):0,identityWarnings:[...warnings]};
}

type OtaDistributionAsymmetry = {
  checkin: string; checkout: string; otaId: string; otaLabel: string;
  unitCount: number; maxUnitCount: number; referenceChannels: string[]; units: string[]; finding: string;
};

function pilotDistributionAsymmetries(result: BrowserPilotResult | null | undefined): OtaDistributionAsymmetry[] {
  if (!result) return [];
  const stayMap = new Map<string, Map<string, { units:Set<string>; labels:Map<string,string>; explicitNoRate:boolean }>>();
  for (const observation of result.observations || []) {
    if (!PILOT_TARIFF_OTA_IDS.includes(observation.otaId as typeof PILOT_TARIFF_OTA_IDS[number])) continue;
    if(pilotWrongListingReason(result,observation)) continue;
    if(!observation.checkin||!observation.checkout)continue;
    const key=[observation.checkin,observation.checkout,Number(observation.adults||2)].join("|");
    if (!stayMap.has(key)) stayMap.set(key,new Map());
    const byOta=stayMap.get(key)!;
    if (!byOta.has(observation.otaId)) byOta.set(observation.otaId,{units:new Set(),labels:new Map(),explicitNoRate:false});
    const slot=byOta.get(observation.otaId)!;
    if (observation.status==="no_public_rate") slot.explicitNoRate=true;
    for (const quote of observation.quotes || []) {
      if (!quote.verified || quote.comparisonSelected===false) continue;
      const room=String(quote.roomType || "").trim();
      if (!room || /tipologia camera da verificare/i.test(room)) continue;
      const normalized=normalizedRateToken(room);
      slot.units.add(normalized);
      if (!slot.labels.has(normalized)) slot.labels.set(normalized,room);
    }
  }
  const out: OtaDistributionAsymmetry[]=[];
  for (const [stayKey,byOta] of stayMap) {
    const [checkin,checkout,guests]=stayKey.split("|");
    // Booking is the mandatory baseline; the channel with most rooms is
    // not automatically the reference. Only compare verified priced units.
    const booking=byOta.get("booking");
    if(!booking?.units.size)continue;
    const maxUnitCount=booking.units.size;
    const referenceChannels=["Booking.com"];
    for(const [otaId,slot] of byOta) {
      if(otaId==="booking")continue;
      const count=slot.units.size;
      if(count>0 && count<maxUnitCount) {
        const units=[...slot.labels.values()];
        out.push({
          checkin,checkout,otaId,otaLabel:PILOT_OTA_LABELS[otaId]||otaId,unitCount:count,maxUnitCount,referenceChannels,units,
          finding:(PILOT_OTA_LABELS[otaId]||otaId)+" ha "+count+" tipologia/e con preventivo validato nel campione, contro "+maxUnitCount+" su Booking nelle stesse date e per "+guests+" ospiti. La differenza riguarda i preventivi visibili, non dimostra da sola che le altre tipologie non siano pubblicate. Verificare mapping, restrizioni, allotment e disponibilità.",
        });
      } else if(count===0 && slot.explicitNoRate) {
        out.push({
          checkin,checkout,otaId,otaLabel:PILOT_OTA_LABELS[otaId]||otaId,unitCount:0,maxUnitCount,referenceChannels,units:[],
          finding:(PILOT_OTA_LABELS[otaId]||otaId)+" non mostra un preventivo pubblico sulle date e per "+guests+" ospiti testati, mentre Booking mostra "+maxUnitCount+" tipologie con prezzo validato. Questo non prova l'assenza della scheda né una mancata pubblicazione: verificare disponibilità e restrizioni.",
        });
      }
    }
  }
  return out.slice(0,40);
}
const OTA_DISTRIBUTION_BAR_COLORS: Record<string,string> = {
  booking:"#10B981", agoda:"#0EA5E9", airbnb:"#F43F5E", vrbo:"#3B82F6",
  expedia:"#EAB308", holidu:"#14B8A6", hotels:"#F97316",
  travelocity:"#06B6D4", trip:"#8B5CF6", priceline:"#6366F1",
};

function OtaDistributionMiniChart({ items }: { items: OtaDistributionAsymmetry[] }) {
  const byStay=new Map<string,OtaDistributionAsymmetry[]>();
  for(const item of items) {
    const key=item.checkin+"|"+item.checkout;
    if(!byStay.has(key)) byStay.set(key,[]);
    byStay.get(key)!.push(item);
  }
  return <div className="mt-3 space-y-3" aria-label="Grafico compatto copertura tipologie OTA">
    {[...byStay.entries()].map(([key,stayItems])=>{
      const [checkin,checkout]=key.split("|");
      const max=Math.max(1,...stayItems.map(item=>item.maxUnitCount));
      const refs=[...new Set(stayItems.flatMap(item=>item.referenceChannels))];
      const rows=[
        ...refs.map(label=>({
          id:Object.keys(PILOT_OTA_LABELS).find(id=>PILOT_OTA_LABELS[id]===label)||"booking",
          label,count:max,reference:true,
        })),
        ...stayItems.map(item=>({id:item.otaId,label:item.otaLabel,count:item.unitCount,reference:false})),
      ];
      const seen=new Set<string>();
      return <div key={key} className="rounded-xl border border-[#DED6EA] bg-white px-3 py-3">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-black text-[#23124A]">Copertura tipologie rilevate</span>
          <span className="text-[10px] font-semibold text-[#50627F]">{checkin} → {checkout}</span>
        </div>
        <div className="space-y-2.5">
          {rows.filter(row=>{if(seen.has(row.id))return false;seen.add(row.id);return true;}).map(row=><div key={row.id} className="grid grid-cols-[98px_minmax(0,1fr)_58px] items-center gap-2 sm:grid-cols-[120px_minmax(0,1fr)_70px]">
            <span className="truncate text-[11px] font-bold text-[#23124A]" title={row.label}>{row.label}{row.reference?" ★":""}</span>
            <div className="h-2.5 overflow-hidden rounded-full bg-[#F0EFF3]" role="progressbar" aria-label={row.label+" tipologie rilevate"} aria-valuemin={0} aria-valuemax={max} aria-valuenow={row.count}>
              <div className="h-full rounded-full" style={{width:`${Math.min(100,100*row.count/max)}%`,backgroundColor:OTA_DISTRIBUTION_BAR_COLORS[row.id]||"#8B5CF6"}} />
            </div>
            <span className="text-right text-[10px] font-black tabular-nums text-[#23124A]">{row.count} su {max}</span>
          </div>)}
        </div>
        <p className="mt-3 text-[10px] leading-4 text-[#68758B]">★ Riferimento per questo soggiorno · Barre proporzionali alle tipologie con prezzo verificato. Non misurano la percentuale di inventario realmente distribuito.</p>
      </div>;
    })}
  </div>;
}

function pilotDetectedRateQuotes(result: BrowserPilotResult): RateQuote[] {
  const rows: RateQuote[] = [];
  for (const observation of result.observations || []) {
    if (!PILOT_TARIFF_OTA_IDS.includes(observation.otaId as typeof PILOT_TARIFF_OTA_IDS[number])) continue;
    if(pilotWrongListingReason(result,observation)) continue;
    const sourceUrl = observation.finalUrl || observation.requestedUrl || "";
    for (const quote of observation.quotes || []) {
      if (quote.comparisonSelected === false) continue;
      if (!Number.isFinite(quote.total) || quote.total <= 0 || quote.nights < 1) continue;
      const roomType = String(quote.roomType || "").trim();
      if (!roomType) continue;
      // A raw quote from an OLD agent may still carry verified=true even
      // though its parent listing was only a candidate. Never promote it.
      const verifiedIdentity=Boolean(quote.verified &&
        !observation.identityQuarantined &&
        !observation.identityUnverified &&
        observation.sourceIdentityVerified!==false);
      const ratePlan = String(quote.ratePlan || "").trim();
      const pilotKey = [
        observation.otaId,
        observation.checkin,
        observation.checkout,
        normalizedRateToken(roomType),
        normalizedRateToken(ratePlan || quote.refund),
        normalizedRateToken(quote.board),
        quote.guests,
        String(quote.sourceUrl || sourceUrl),
        Number(quote.total).toFixed(2),
      ].join("|");
      rows.push({
        id: "pilot-" + pilotKey.replace(/[^a-z0-9|_-]+/gi, "-"),
        otaId: observation.otaId,
        stayDate: observation.checkin,
        observedAt: result.createdAt || new Date().toISOString(),
        total: Number(quote.total),
        nights: Number(quote.nights),
        roomType,
        referenceRoomKey: verifiedIdentity ? (quote.referenceRoomKey || undefined) : undefined,
        bookingReferenceRoom: quote.bookingReferenceRoom || undefined,
        roomMatchStatus: verifiedIdentity ? (quote.roomMatchStatus || undefined) : "not-selected",
        roomMatchScore: verifiedIdentity && Number.isFinite(quote.roomMatchScore) ? Number(quote.roomMatchScore) : undefined,
        comparisonWarning: quote.comparisonWarning || (verifiedIdentity ? undefined : "Prezzo osservato sulla pagina OTA: identità o condizioni ancora da verificare; escluso dal delta."),
        guests: Number(quote.guests || 2),
        board: quote.board || "Trattamento da verificare",
        refund: quote.refund || "Cancellazione da verificare",
        audience: quote.audience || "Pubblico senza login",
        taxes: quote.taxes || "Da verificare nel dettaglio del preventivo",
        promotion: "",
        promotionKind: "Non verificata",
        originalTotal: 0,
        eventTag: "",
        sourceUrl: quote.sourceUrl || sourceUrl,
        ratePlan,
        origin: "pilot",
        pilotKey,
        pilotVerified: verifiedIdentity,
      });
    }
  }
  const latest = new Map<string, RateQuote>();
  rows.forEach((row) => latest.set(row.pilotKey || row.id, row));
  return [...latest.values()];
}

function mergePilotRateQuotes(existing: RateQuote[], incoming: RateQuote[]): RateQuote[] {
  if (!incoming.length) return existing;
  // Ogni nuova scansione sostituisce SOLO le precedenti quotazioni automatiche
  // della stessa OTA e dello stesso check-in. I prezzi inseriti a mano restano.
  // Evita i duplicati delle vecchie versioni con pilotKey diverso.
  const retested = new Set(incoming.map((item) => [item.otaId, item.stayDate].join("|")));
  const kept = existing.filter((item) =>
    item.origin !== "pilot" || !retested.has([item.otaId, item.stayDate].join("|"))
  );
  return [...kept, ...incoming];
}

function auditSeedStructure(data: AuditData): AnalyzedStructure {
  const sources = data.sources as Record<string, { label: string; url: string }>;
  const answers: Record<string, Answer> = {};
  for (const check of data.checks) {
    const status = check.status as AuditStatus;
    const sourceLinks = check.sources
      .map((sourceId) => sources[sourceId]?.url)
      .filter(Boolean);
    answers[check.id] = {
      importance: status === "unverified" ? 0 : 3,
      current: status === "present" ? 3 : status === "partial" ? 1.5 : 0,
      fit: status === "unverified" ? 0 : 3,
      auditStatus: status,
      note: `${check.evidence}\nFonti: ${sourceLinks.join(" · ")}`,
    };
  }
  for (const channel of data.otaPresence) {
    const source = sources[channel.source];
    answers[`audit-ota-${channel.id}`] = {
      ...emptyAnswer(),
      auditStatus: channel.status as AuditStatus,
      note: `${channel.finding}\nFonte: ${source?.url ?? "verifica manuale"}`,
    };
  }
  for (const policy of data.pricingAudit.policies) {
    const source = sources[policy.source];
    answers[`audit-policy-${policy.otaId}`] = {
      ...emptyAnswer(),
      note: `Piani: ${policy.plans}\nPromozioni/sconti: ${policy.promotions}\nAffidabilità: ${policy.confidence}. Fonte: ${source?.url ?? "verifica manuale"}`,
    };
  }
  answers["audit-policy-direct"] = { ...emptyAnswer(), note: data.pricingAudit.direct };
  answers["audit-booking-engine"] = { ...emptyAnswer(), auditStatus: data.bookingEngine.status === "provider_identified" ? "present" : data.bookingEngine.status === "provider_unknown" ? "partial" : "unverified" };
  answers["audit-booking-engine-provider"] = { ...emptyAnswer(), note: data.bookingEngine.provider };
  answers["audit-booking-engine-url"] = { ...emptyAnswer(), note: data.bookingEngine.url };
  answers["audit-booking-engine-mode"] = { ...emptyAnswer(), note: data.bookingEngine.mode };
  answers["audit-booking-engine-evidence"] = { ...emptyAnswer(), note: data.bookingEngine.evidence };
  answers["audit-google-strengths"] = { ...emptyAnswer(), note: data.reviewInsights.strengths.map((entry) => `${entry.theme}: ${entry.finding}`).join("\n") };
  answers["audit-google-weaknesses"] = { ...emptyAnswer(), note: data.reviewInsights.weaknesses.map((entry) => `${entry.theme}: ${entry.finding}`).join("\n") };
  answers["audit-google-actions"] = { ...emptyAnswer(), note: data.reviewInsights.weaknesses.map((entry) => `${entry.theme}: ${entry.action}`).join("\n") };
  answers["audit-photo-score"] = { ...emptyAnswer(), current: data.photoAssessment.score, note: `${data.photoAssessment.gaps}\nAzione: ${data.photoAssessment.actions}` };
  return {
    id: data.id,
    name: data.name,
    city: data.city,
    province: data.province,
    rooms: data.rooms ? String(data.rooms) : "n.d.",
    website: data.website,
    reportPath: data.reportPath,
    auditedAt: data.auditedAt,
    ownerInfo: {
      ...EMPTY_OWNER_INFO,
      propertyName: data.name,
      location: data.city,
      city: data.city,
      province: data.province,
      propertyType: data.propertyType,
      rooms: data.rooms ? String(data.rooms) : "n.d.",
      channels: "Sito ufficiale, Booking.com, Google Hotels, Airbnb, Vrbo, Trip.com",
      objective: "Audit pubblico di visibilità, prenotazione diretta e reputazione",
    },
    answers,
    rateQuotes: [],
    availabilityProbes: [],
    auditData: data,
    assessmentMode: "web-audit",
    updatedAt: data.auditedAt,
  };
}

function santantonioStructure(): AnalyzedStructure {
  return auditSeedStructure(santantonioAudit);
}

function knownAuditData(id: string | null | undefined): AuditData | null {
  if (id === santantonioAudit.id) return santantonioAudit;
  if (id === perlaAudit.id) return perlaAudit;
  if (id === braAudit.id) return braAudit;
  return null;
}

function blankAuditDataForStructure(structure: Pick<AnalyzedStructure, "id" | "name" | "city" | "province" | "rooms" | "website">): AuditData {
  const template = JSON.parse(JSON.stringify(santantonioAudit)) as any;
  template.id = structure.id;
  template.name = structure.name || "Nuova struttura";
  template.city = structure.city || "";
  template.province = structure.province || "";
  template.rooms = Number.parseInt(structure.rooms || "", 10) || 0;
  template.propertyType = "Struttura ricettiva";
  template.website = structure.website || "";
  template.auditedAt = todayLocalIso();
  template.reportPath = "";
  template.sources = { sito: { label: "Sito ufficiale", url: structure.website || "" } };
  template.bookingEngine = { status: "unverified", provider: "", url: "", mode: "", evidence: "Da verificare." };
  template.otaPresence = template.otaPresence.map((channel: any) => ({
    ...channel, status: "unverified", finding: "Da verificare su fonte pubblica.", source: "sito",
  }));
  template.pricingAudit = {
    capturedAt: todayLocalIso(),
    method: "Campionamento da eseguire: nessun prezzo viene stimato senza preventivo verificato.",
    direct: "Non verificato.",
    policies: template.otaPresence.map((channel: any) => ({ otaId: channel.id, plans: "Non verificato", promotions: "Non verificato", confidence: "Da verificare", source: "sito" })),
    priceCalendar: { from: todayLocalIso(), through: "", status: "Non verificato", reason: "Da campionare.", metric: "Preventivo datato / notti", focus: "2 adulti; date campione omogenee." },
  };
  template.reviewInsights = { googleRating: "Non verificato", method: "Da verificare.", strengths: [], weaknesses: [] };
  template.photoAssessment = { score: 0, method: "Da verificare.", strengths: "", gaps: "Non verificato.", actions: "Verificare gallery sito e OTA." };
  delete template.reportNarrative;
  template.checks = template.checks.map((check: any) => ({
    ...check, status: "unverified", evidence: "Non ancora verificato.", sources: ["sito"],
  }));
  return template as AuditData;
}

function isAuditData(value: unknown): value is AuditData {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  return typeof data.id === "string"
    && typeof data.name === "string"
    && typeof data.website === "string"
    && Array.isArray(data.checks)
    && Array.isArray(data.otaPresence)
    && Boolean(data.pricingAudit && typeof data.pricingAudit === "object")
    && Boolean(data.bookingEngine && typeof data.bookingEngine === "object")
    && Boolean(data.sources && typeof data.sources === "object")
    && Boolean(data.reviewInsights && typeof data.reviewInsights === "object")
    && Boolean(data.photoAssessment && typeof data.photoAssessment === "object");
}

function loadAnalyzedStructures(): AnalyzedStructure[] {
  const seed = santantonioStructure();
  const perlaSeed = auditSeedStructure(perlaAudit);
  const braSeed = auditSeedStructure(braAudit);
  const deleted = loadDeletedStructureIds();
  try {
    const saved = JSON.parse(window.localStorage.getItem(STRUCTURES_KEY) || "[]");
    if (!Array.isArray(saved)) return [seed, perlaSeed, braSeed].filter((item) => !deleted.has(item.id));
    const existing = saved.filter((item): item is AnalyzedStructure =>
      Boolean(item && typeof item.id === "string" && item.ownerInfo && item.answers && !deleted.has(item.id))
    );
    const migrated = existing.map((item) => {
      if (item.id !== seed.id) return item;
      const answers = { ...item.answers };
      for (const [id, answer] of Object.entries(seed.answers)) {
        if (id.startsWith("audit-") && !answers[id]) answers[id] = answer;
        const oldEvidence = SANTANTONIO_PREVIOUS_EVIDENCE[id];
        const noteLines = answers[id]?.note?.split("\n") ?? [];
        if (oldEvidence && noteLines.length === 2 && noteLines[0] === oldEvidence && noteLines[1].startsWith("Fonti: ")) {
          answers[id] = answer;
        }
      }
      return { ...item, answers, auditData: item.auditData ?? knownAuditData(item.id) ?? undefined, rateQuotes: Array.isArray(item.rateQuotes) ? item.rateQuotes : [], availabilityProbes: Array.isArray(item.availabilityProbes) ? item.availabilityProbes : [] };
    });
    const withSantAntonio = deleted.has(seed.id) || migrated.some((item) => item.id === seed.id)
      ? migrated
      : [seed, ...migrated];
    const withPerla = deleted.has(perlaSeed.id) || withSantAntonio.some((item) => item.id === perlaSeed.id)
      ? withSantAntonio
      : [...withSantAntonio, perlaSeed];
    return deleted.has(braSeed.id) || withPerla.some((item) => item.id === braSeed.id)
      ? withPerla
      : [...withPerla, braSeed];
  } catch {
    return [seed, perlaSeed, braSeed].filter((item) => !deleted.has(item.id));
  }
}

const QUICK_HOTEL_BB_CORE_ITEM_IDS = [
  "q6",   // Posizionamento
  "q7",   // Target ospite
  "q8",   // Promessa di soggiorno
  "q13",  // Booking engine
  "q16",  // Conversione prenotazioni dirette
  "q27",  // Calendario unificato
  "q33",  // Conferme prenotazioni
  "q35",  // Cancellazioni
  "q40",  // Sincronizzazione OTA
  "q44",  // Restrizioni tariffarie
  "q47",  // BAR
  "q69",  // Marginalità
  "q70",  // Report economici
  "q89",  // RevPAR
  "q93",  // Pickup
  "q156", // Costi operativi
  "q158", // Break-even
  "q168", // Commissioni
  "q170", // Responsabilità operative
  "q194", // Aggiornamenti operativi alla proprietà
  "q198", // Performance alla proprietà
  "q220", // Ottenimento CIN/CIR - unica verifica burocratica
  "q261", // Servizio fotografico: camere
  "q314", // Pubblicazione Booking.com
  "q366", // Comp set: strutture simili
  "q375", // Booking window
  "q382", // Dynamic pricing
  "q445", // Tracciamento lead CRM
  "q727", // Checklist qualità pulizie
  "q769", // Servizi ancillari
] as const;

const QUICK_HOTEL_BB_DEEP_DIVE_ITEM_IDS = [
  "q9",   // Identità territoriale
  "q15",  // Trust elements
  "q30",  // Minimum stay
  "q34",  // Modifiche prenotazioni
  "q48",  // Piani tariffari
  "q51",  // Compressione domanda
  "q72",  // Forecast
  "q95",  // Produzione per canale
  "q153", // ADR atteso
  "q157", // Margine potenziale
  "q167", // Marketing negli accordi commerciali
  "q195", // Gestione criticità verso la proprietà
  "q266", // Dettagli fotografici esperienziali
  "q370", // Pricing del comp set
  "q376", // Eventi locali
  "q383", // Rate shopper
  "q446", // SLA di risposta
  "q725", // Coerenza con lo standard del brand
  "q731", // Ispezione prima dell'arrivo
  "q756", // Offerte sul canale diretto
] as const;

const EXTERNAL_AUDIT_SOURCE_GROUPS = [
  {
    label: "Sito ufficiale",
    itemIds: [
      "q6", "q7", "q8", "q9", "q12", "q13", "q14", "q15", "q19", "q20", "q21", "q22", "q24",
      "q37", "q41", "q46", "q47", "q48", "q49", "q53", "q54", "q55", "q56", "q57", "q58", "q59",
      "q104", "q105", "q106", "q107", "q139", "q141", "q142", "q146", "q147", "q148", "q149", "q150",
      "q261", "q262", "q263", "q264", "q265", "q266", "q267", "q269", "q270", "q271", "q272", "q273",
      "q274", "q275", "q276", "q277", "q279", "q280", "q281", "q282", "q283", "q284", "q285", "q287",
      "q288", "q292", "q293", "q294", "q295", "q296", "q297", "q298", "q307", "q310", "q311",
      "q416", "q417", "q418", "q419", "q420", "q433", "q454", "q455", "q456", "q475", "q476",
      "q477", "q478", "q479", "q480", "q481", "q482", "q483", "q526", "q527", "q528", "q529",
      "q530", "q545", "q546", "q547", "q548", "q550", "q650", "q651", "q652", "q653", "q654",
      "q655", "q657", "q658", "q755", "q756", "q757", "q758", "q766", "q767", "q768", "q769", "q777",
    ],
  },
  {
    label: "Booking engine",
    itemIds: [
      "q13", "q14", "q15", "q30", "q37", "q41", "q44", "q46", "q47", "q48", "q49", "q104",
      "q117", "q118", "q119", "q120", "q121", "q292", "q293", "q294", "q295", "q296", "q297",
      "q298", "q303", "q305", "q321", "q323", "q381", "q382", "q384", "q385", "q387", "q388",
      "q389", "q390", "q391", "q392", "q419", "q420", "q421", "q450", "q451", "q452", "q453",
      "q454", "q455", "q456", "q463", "q464", "q465", "q466", "q467", "q526", "q527", "q528",
      "q529", "q530", "q545", "q546", "q547", "q548", "q549", "q550", "q650", "q651", "q652",
      "q653", "q654", "q655", "q755", "q756", "q757",
    ],
  },
  {
    label: "OTA e metasearch",
    itemIds: [
      "q14", "q30", "q37", "q42", "q44", "q53", "q54", "q55", "q56", "q57", "q58", "q59",
      "q141", "q146", "q147", "q148", "q149", "q150", "q151", "q220", "q221", "q222", "q223",
      "q261", "q262", "q263", "q264", "q265", "q266", "q267", "q269", "q270", "q271", "q272",
      "q273", "q274", "q275", "q276", "q277", "q279", "q280", "q281", "q282", "q283", "q284",
      "q285", "q287", "q288", "q289", "q290", "q292", "q293", "q294", "q295", "q296", "q297",
      "q298", "q305", "q308", "q309", "q311", "q314", "q315", "q316", "q317", "q318", "q319",
      "q321", "q323", "q326", "q327", "q328", "q329", "q330", "q331", "q332", "q342", "q343",
      "q366", "q367", "q368", "q369", "q370", "q371", "q372", "q381", "q382", "q384", "q385",
      "q387", "q388", "q389", "q390", "q391", "q392", "q394", "q395", "q396", "q397", "q398",
      "q399", "q430", "q431", "q432", "q433", "q760", "q761", "q762", "q763", "q764",
    ],
  },
  {
    label: "Google e Maps",
    itemIds: [
      "q6", "q7", "q8", "q9", "q19", "q139", "q141", "q142", "q147", "q148", "q149", "q150",
      "q151", "q220", "q221", "q222", "q223", "q261", "q263", "q264", "q265", "q266", "q269",
      "q270", "q271", "q272", "q273", "q274", "q275", "q276", "q277", "q279", "q280", "q281",
      "q282", "q283", "q287", "q288", "q307", "q309", "q310", "q311", "q318", "q319", "q326",
      "q327", "q328", "q329", "q330", "q331", "q332", "q342", "q343", "q366", "q367", "q368",
      "q369", "q370", "q371", "q372", "q376", "q377", "q378", "q379", "q760", "q761", "q762",
      "q763", "q764",
    ],
  },
  {
    label: "Recensioni ospiti",
    itemIds: [
      "q6", "q7", "q8", "q9", "q148", "q261", "q262", "q263", "q264", "q265", "q266", "q269",
      "q270", "q271", "q272", "q273", "q274", "q275", "q276", "q277", "q280", "q281", "q282",
      "q283", "q311", "q326", "q327", "q328", "q329", "q342", "q343", "q366", "q367", "q368",
      "q369", "q370", "q371", "q372", "q669", "q670", "q671", "q672", "q673", "q720", "q721",
      "q722", "q723", "q724", "q725", "q733", "q734", "q735", "q736", "q737", "q738", "q739",
      "q741", "q742", "q743", "q744",
    ],
  },
  {
    label: "Social e contenuti",
    itemIds: [
      "q6", "q7", "q8", "q9", "q147", "q148", "q149", "q150", "q151", "q261", "q262", "q263",
      "q264", "q265", "q266", "q267", "q279", "q280", "q281", "q282", "q283", "q284", "q285",
      "q287", "q288", "q307", "q310", "q311", "q326", "q327", "q332", "q376", "q755", "q756",
      "q757", "q758", "q768", "q769",
    ],
  },
  {
    label: "Ricerca web e mercato",
    itemIds: [
      "q6", "q7", "q9", "q139", "q141", "q142", "q146", "q147", "q148", "q149", "q150", "q151",
      "q220", "q221", "q222", "q223", "q366", "q367", "q368", "q369", "q370", "q371", "q372",
      "q376", "q377", "q378", "q379", "q760", "q761", "q762", "q763", "q764",
    ],
  },
  {
    label: "Test di contatto",
    itemIds: [
      "q334", "q335", "q336", "q337", "q339", "q416", "q417", "q418", "q419", "q420", "q421",
      "q422", "q430", "q431", "q432", "q433", "q446", "q450", "q451", "q452", "q453", "q454",
      "q455", "q456", "q463", "q464", "q465", "q466", "q467", "q469", "q472", "q475", "q476",
      "q477", "q478", "q479", "q480", "q481", "q482", "q483",
    ],
  },
] as const;

const FUNDAMENTAL_EXTERNAL_AUDIT_ITEM_IDS = [
  // Brand e proposta di valore
  "q6", "q7", "q8", "q9",
  // Sito, conversione e maturità tecnologica
  "q12", "q13", "q14", "q15", "q20", "q21", "q22", "q24",
  // Conformità pubblicamente verificabile
  "q141", "q221", "q222",
  // Qualità della presentazione del prodotto
  "q261", "q263", "q264", "q266", "q269", "q272", "q279", "q280",
  // Presenza, distribuzione e reputazione online
  "q307", "q308", "q309", "q310", "q311", "q314", "q318", "q342",
  // Competitività e revenue osservabile
  "q366", "q369", "q370", "q372", "q382", "q385",
  // Contatto e conversione commerciale
  "q416", "q417", "q418", "q420", "q446",
  // Qualità percepita e coerenza tra promessa e realtà
  "q669", "q670", "q720", "q724", "q734", "q744",
  // Opportunità commerciali visibili
  "q756", "q769",
] as const;

const EXTERNAL_WEB_AUDIT_ITEM_SET = new Set<string>(
  FUNDAMENTAL_EXTERNAL_AUDIT_ITEM_IDS
);

function getExternalAuditSources(itemId: string) {
  return EXTERNAL_AUDIT_SOURCE_GROUPS
    .filter((group) => (group.itemIds as readonly string[]).includes(itemId))
    .map((group) => group.label);
}

const QUICK_HOTEL_BB_CORE_ITEM_SET = new Set<string>(QUICK_HOTEL_BB_CORE_ITEM_IDS);
const QUICK_HOTEL_BB_DEEP_DIVE_ITEM_SET = new Set<string>(
  QUICK_HOTEL_BB_DEEP_DIVE_ITEM_IDS
);
const QUICK_HOTEL_BB_ALL_ITEM_SET = new Set<string>([
  ...QUICK_HOTEL_BB_CORE_ITEM_IDS,
  ...QUICK_HOTEL_BB_DEEP_DIVE_ITEM_IDS,
]);
const DEFAULT_CUSTOM_QUICK_ITEM_IDS = [
  ...QUICK_HOTEL_BB_CORE_ITEM_IDS,
  ...QUICK_HOTEL_BB_DEEP_DIVE_ITEM_IDS,
] as string[];

// Modello di riferimento ricostruito dalle 20 schermate del 23/10/2026 (31 domande).
// Il preset è usato solo in assenza di selezioni personali già salvate.
const SCREENSHOT_INTERVIEW_PRESET_IDS: string[] = [
  "general-macro-m4",
  "general-macro-m25",
  "general-macro-m115",
  "general-macro-m212",
  "general-macro-m259",
  "general-macro-m312",
  "general-macro-m364",
  "general-macro-m414",
  "general-macro-m448",
  "general-macro-m497",
  "general-macro-m543",
  "general-macro-m563",
  "general-macro-m594",
  "general-macro-m648",
  "general-macro-m718",
  "general-category-c11",
  "general-category-c32",
  "general-category-c152",
  "general-category-c313",
  "general-category-c320",
  "q70",
  "q72",
  "q89",
  "q93",
  "q153",
  "q156",
  "q157",
  "q158",
  "q170",
  "q195",
  "q198"
];

const GENERAL_MACRO_PREFIX = "general-macro-";
function generalMacroQuestion(macro: AssessmentMacro): AssessmentItem {
  const title = macro.title.toLowerCase().replace(/\s+/g, " ").trim();
  const text = macro.title.toUpperCase().includes("AMMINISTRAZ")
    ? "Sarebbe interessante per lei affidare all'esterno l'intera gestione amministrativa, inclusi pagamenti e riconciliazioni?"
    : macro.title.toUpperCase().includes("REVENUE")
    ? "Sarebbe interessante affidare a un partner la gestione strategica dei prezzi e del revenue management?"
    : "Le interesserebbe valutare un supporto esterno o una gestione delegata dell'intera area " + title + "?";
  return { id: GENERAL_MACRO_PREFIX + macro.id, text };
}
const GENERAL_CATEGORY_PREFIX = "general-category-";
function generalCategoryQuestion(category: AssessmentCategory): AssessmentItem {
  return {id:GENERAL_CATEGORY_PREFIX+category.id,text:"Le interesserebbe affidare a un partner la gestione complessiva di "+category.title.toLowerCase()+", senza dover seguire internamente ogni singola attività?"};
}
function selectAssessmentItems(itemIds: Set<string>): AssessmentMacro[] {
  return ASSESSMENT_DATA.map((macro) => ({
    ...macro,
    categories: [
      ...(itemIds.has(GENERAL_MACRO_PREFIX + macro.id) ? [{
        id: GENERAL_MACRO_PREFIX + macro.id + "-category",
        title: "Domanda generale della macro-area",
        items: [generalMacroQuestion(macro)],
      }] : []),
      ...macro.categories.map((category) => ({
        ...category,
        items: [...(itemIds.has(GENERAL_CATEGORY_PREFIX+category.id) ? [generalCategoryQuestion(category)] : []), ...category.items.filter((item) => itemIds.has(item.id))],
      })).filter((category) => category.items.length > 0),
    ],
  })).filter((macro) => macro.categories.length > 0);
}

const QUICK_HOTEL_BB_CORE_DATA = selectAssessmentItems(QUICK_HOTEL_BB_CORE_ITEM_SET);
const QUICK_HOTEL_BB_DEEP_DIVE_DATA = selectAssessmentItems(
  QUICK_HOTEL_BB_DEEP_DIVE_ITEM_SET
);
const QUICK_HOTEL_BB_ALL_DATA = selectAssessmentItems(QUICK_HOTEL_BB_ALL_ITEM_SET);
const EXTERNAL_WEB_AUDIT_DATA = selectAssessmentItems(EXTERNAL_WEB_AUDIT_ITEM_SET);

const AUDIT_STATUS_OPTIONS: Array<{
  value: Exclude<AuditStatus, "">;
  label: string;
  shortLabel: string;
  className: string;
  current: number;
}> = [
  {
    value: "present",
    label: "Presente e coerente",
    shortLabel: "Presente",
    className: "border-emerald-300 bg-emerald-50 text-emerald-800",
    current: 3,
  },
  {
    value: "partial",
    label: "Presente ma parziale",
    shortLabel: "Parziale",
    className: "border-amber-300 bg-amber-50 text-amber-800",
    current: 1.5,
  },
  {
    value: "missing",
    label: "Non trovato / incoerente",
    shortLabel: "Non trovato",
    className: "border-red-300 bg-red-50 text-red-800",
    current: 0,
  },
  {
    value: "unverified",
    label: "Non verificato",
    shortLabel: "Da verificare",
    className: "border-slate-300 bg-slate-50 text-slate-600",
    current: 0,
  },
  {
    value: "not-applicable",
    label: "Non applicabile",
    shortLabel: "N/A",
    className: "border-slate-300 bg-slate-50 text-slate-600",
    current: 3,
  },
];

function getAuditStatusLabel(status?: AuditStatus) {
  return AUDIT_STATUS_OPTIONS.find((option) => option.value === status)?.label ?? "Da verificare";
}

const scoreOptions = [
  { value: 0, label: "0 - Non rilevante / assente" },
  { value: 1, label: "1 - Basso" },
  { value: 2, label: "2 - Medio" },
  { value: 3, label: "3 - Alto / critico" },
];

const currentOptions = [
  { value: 0, label: "0 - Non gestito" },
  { value: 1, label: "1 - Gestito male/parzialmente" },
  { value: 2, label: "2 - Gestito ma migliorabile" },
  { value: 3, label: "3 - Già ben presidiato" },
];

function emptyAnswer(): Answer {
  return { importance: 0, current: 0, fit: 0, note: "", auditStatus: "" };
}

function getItemScore(answer?: Answer) {
  if (!answer) return 0;
  const gap = Math.max(0, 3 - answer.current);
  const opportunity = (answer.importance + answer.fit) * gap;
  return Math.round((opportunity / 18) * 100);
}

function getScoreLabel(score: number) {
  if (score >= 70) {
    return {
      label: "Alta priorità",
      shortLabel: "Alta",
      className: "border-red-200 bg-red-50 text-red-700",
      pillClassName: "bg-[#452C39] text-[#FFE5EB] ring-[#DD9EAF]",
    };
  }

  if (score >= 40) {
    return {
      label: "Priorità media",
      shortLabel: "Media",
      className: "border-amber-200 bg-amber-50 text-amber-700",
      pillClassName: "bg-[#463723] text-[#FFF0CA] ring-[#E0BF81]",
    };
  }

  return {
    label: "Bassa priorità",
    shortLabel: "Bassa",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
    pillClassName: "bg-[#193D3D] text-[#E0FFF4] ring-[#8AD9BF]",
  };
}

function flattenItems(data: AssessmentMacro[] = ASSESSMENT_DATA) {
  return data.flatMap((macro) =>
    macro.categories.flatMap((category) =>
      category.items.map((item) => ({ macro, category, item }))
    )
  );
}

function scoreAverage(scores: number[]) {
  if (!scores.length) return 0;
  return Math.round(scores.reduce((sum, value) => sum + value, 0) / scores.length);
}

function sanitizeFilename(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9àèéìòù]+/gi, "-")
    .replace(/^-+|-+$/g, "") || "struttura";
}

function FieldLabel({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`text-[11px] font-black uppercase tracking-[0.18em] text-slate-500 ${className}`}
    >
      {children}
    </span>
  );
}

const MACRO_GUIDE_PURPOSES: Record<string, string> = {
  m4: "posizionamento, brand e vendite dirette",
  m25: "efficienza e integrazione dei sistemi operativi",
  m115: "solidità dei documenti e degli accordi",
  m144: "fattibilità e potenziale della nuova offerta",
  m192: "controllo e trasparenza verso la proprietà",
  m212: "conformità autorizzativa della struttura",
  m235: "protezione dai principali rischi operativi",
  m259: "qualità e completezza della scheda di vendita",
  m312: "visibilità, distribuzione e rendimento delle OTA",
  m364: "prezzi, domanda e redditività",
  m414: "conversione delle richieste in prenotazioni",
  m448: "qualità dell’esperienza dell’ospite",
  m497: "continuità e precisione delle operations",
  m524: "gestione sicura di cauzioni e danni",
  m543: "incassi corretti e facilmente riconciliabili",
  m563: "controllo di pagamenti, costi e scadenze",
  m594: "correttezza amministrativa e contabile",
  m648: "riduzione dei rischi legali e dei reclami",
  m681: "affidabilità tecnica e tempi di intervento",
  m718: "coerenza degli standard e qualità reale",
  m753: "ricavi aggiuntivi e valore percepito",
};

const GUIDE_ITEM_HINTS: Array<[RegExp, string]> = [
  [/^target ospite$/i, "Identifica il pubblico con maggiore valore potenziale."],
  [/posizionamento/i, "Chiarisce come la struttura si distingue sul mercato."],
  [/booking engine/i, "Verifica se il sito converte visite in prenotazioni."],
  [/booking window|lead time/i, "Misura quanto prima gli ospiti prenotano."],
  [/\badr\b/i, "Misura il prezzo medio realmente venduto."],
  [/revpar/i, "Misura il ricavo prodotto da ogni camera disponibile."],
  [/occupancy|occupazione/i, "Misura quanta disponibilità viene realmente venduta."],
  [/pickup/i, "Mostra la velocità con cui crescono le prenotazioni."],
  [/forecast|previsione domanda/i, "Stima domanda, occupazione e ricavi futuri."],
  [/marginalità|margine|goppar/i, "Misura il guadagno dopo i costi operativi."],
  [/allotment/i, "Controlla le camere riservate a ciascun canale."],
  [/stop.?sale/i, "Verifica la chiusura tempestiva delle vendite."],
  [/minimum stay/i, "Valuta l’uso del soggiorno minimo per proteggere ricavi."],
  [/sincronizzazione/i, "Controlla l’allineamento automatico tra sistemi e canali."],
  [/foto|immagini|shooting/i, "Verifica se le immagini rappresentano e vendono bene la struttura."],
  [/recension|sentiment/i, "Misura reputazione, fiducia e criticità percepite."],
  [/conversion/i, "Misura quante opportunità diventano prenotazioni."],
  [/pricing|prezz|tariff|\bbar\b/i, "Valuta la coerenza dei prezzi con domanda e obiettivi."],
  [/cauzion|pre-autorizzazione/i, "Verifica tutela economica, regole e tempi di sblocco."],
  [/upsell|cross-selling/i, "Misura la capacità di generare ricavi aggiuntivi."],
  [/sla|tempi risposta|tempi intervento/i, "Misura rapidità e livello del servizio garantito."],
  [/check-in/i, "Valuta fluidità, sicurezza e qualità dell’arrivo."],
  [/check-out/i, "Valuta fluidità e controllo della partenza."],
  [/privacy|consens|gdpr/i, "Verifica raccolta, uso e protezione corretta dei dati."],
  [/cin|cir|codici identificativi/i, "Verifica presenza, validità ed esposizione dei codici."],
  [/istat|flussi turistici|arrivi\/presenze/i, "Controlla correttezza e puntualità degli invii statistici."],
  [/alloggiati|questura|pubblica sicurezza/i, "Controlla invio e conformità dei dati degli ospiti."],
  [/tassa di soggiorno|imposta soggiorno/i, "Verifica calcolo, dichiarazione e riversamento dell’imposta."],
  [/housekeeping|pulizi|biancheria/i, "Misura standard, coordinamento e controllo del servizio."],
  [/manutenz|guasti|impianti/i, "Valuta prevenzione, risposta e continuità della struttura."],
  [/rimbors|chargeback|storni/i, "Verifica gestione economica e documentale delle contestazioni."],
  [/report|rendicont/i, "Verifica se i dati supportano decisioni chiare e tempestive."],
  [/budget|business plan/i, "Confronta obiettivi economici, risorse e risultati attesi."],
  [/sito|direct booking|prenotazioni dirette/i, "Misura autonomia commerciale e vendite senza intermediari."],
];

function getGuideText(
  macro: AssessmentMacro,
  category: AssessmentCategory,
  item: AssessmentItem
) {
  const purpose = MACRO_GUIDE_PURPOSES[macro.id] ?? category.title.toLowerCase();

  if (/^target ospite$/i.test(item.text)) {
    if (macro.id === "m4") {
      return "Individua il pubblico ideale per brand e comunicazione.";
    }
    if (macro.id === "m144") {
      return "Stima i segmenti più redditizi per la nuova offerta.";
    }
  }

  const specificHint = GUIDE_ITEM_HINTS.find(([pattern]) => pattern.test(item.text));
  if (specificHint) return `${specificHint[1]} Utile per ${purpose}.`;

  return `Valuta “${item.text}” per ${category.title.toLowerCase()} e ${purpose}.`;
}

function GuideToggle({
  enabled,
  onToggle,
}: {
  enabled: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={enabled}
      onClick={onToggle}
      title={enabled ? "Disattiva le spiegazioni al passaggio del mouse" : "Attiva le spiegazioni al passaggio del mouse"}
      className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-black transition ${
        enabled
          ? "border-emerald-500 bg-emerald-50 text-emerald-700 shadow-sm"
          : "border-[#E5DDF1] bg-white text-[#50627F] hover:border-emerald-300 hover:bg-emerald-50/50"
      }`}
    >
      <span
        className={`flex h-6 w-6 items-center justify-center rounded-full text-sm font-black ${
          enabled ? "bg-emerald-500 text-white" : "bg-[#F3EEF9] text-[#23124A]"
        }`}
      >
        ?
      </span>
      {enabled ? "Guida attiva" : "Attiva guida"}
    </button>
  );
}

const LOCAL_PILOT_OTA_OPTIONS = [
  { id: "booking", label: "Booking.com", active: "border-emerald-500 bg-emerald-100 text-emerald-950 shadow-sm", idle: "border-emerald-300 bg-white text-emerald-900 hover:bg-emerald-50" },
  { id: "agoda", label: "Agoda", active: "border-sky-500 bg-sky-100 text-sky-950 shadow-sm", idle: "border-sky-300 bg-white text-sky-900 hover:bg-sky-50" },
  { id: "airbnb", label: "Airbnb", active: "border-rose-500 bg-rose-100 text-rose-950 shadow-sm", idle: "border-rose-300 bg-white text-rose-900 hover:bg-rose-50" },
  { id: "vrbo", label: "Vrbo", active: "border-blue-500 bg-blue-100 text-blue-950 shadow-sm", idle: "border-blue-300 bg-white text-blue-900 hover:bg-blue-50" },
  { id: "expedia", label: "Expedia", active: "border-yellow-500 bg-yellow-100 text-yellow-950 shadow-sm", idle: "border-yellow-300 bg-white text-yellow-900 hover:bg-yellow-50" },
  { id: "holidu", label: "Holidu", active: "border-teal-500 bg-teal-100 text-teal-950 shadow-sm", idle: "border-teal-300 bg-white text-teal-900 hover:bg-teal-50" },
  { id: "hotels", label: "Hotels.com", active: "border-orange-500 bg-orange-100 text-orange-950 shadow-sm", idle: "border-orange-300 bg-white text-orange-900 hover:bg-orange-50" },
  { id: "travelocity", label: "Travelocity", active: "border-cyan-500 bg-cyan-100 text-cyan-950 shadow-sm", idle: "border-cyan-300 bg-white text-cyan-900 hover:bg-cyan-50" },
  { id: "trip", label: "Trip.com", active: "border-violet-500 bg-violet-100 text-violet-950 shadow-sm", idle: "border-violet-300 bg-white text-violet-900 hover:bg-violet-50" },
  { id: "priceline", label: "Priceline", active: "border-indigo-500 bg-indigo-100 text-indigo-950 shadow-sm", idle: "border-indigo-300 bg-white text-indigo-900 hover:bg-indigo-50" },
] as const;

type LocalPilotPeriod = 1 | 6 | 12 | "custom";
type SpecialistAgentId = "booking" | "agoda" | "airbnb" | "expedia" | "vrbo" | "holidu" | "hotels" | "travelocity" | "trip" | "priceline" | "official_site" | "reviews";
type SpecialistAgentState = {state?: "queued" | "running" | "completed" | "failed"; error?: string; startedAt?: string; runningAt?: string; completedAt?: string; hasResult?: boolean; progress?: number; phase?: string; progressDetail?: string};
type PortalSessionState = {state?: "idle" | "queued" | "open" | "awaiting_user" | "authenticating" | "ready" | "unverified" | "access_limited" | "closed" | "error"; message?: string; profileSaved?: boolean; credentialSaved?: boolean};
type LoginPortalId = "expedia" | "vrbo" | "holidu";
const LOGIN_PORTAL_IDS: LoginPortalId[] = ["expedia","vrbo","holidu"];
// Assisted browser inspection is also supported on these two PUBLIC portals.
// They do NOT inherit the Expedia/Vrbo/Holidu account requirement.
const ASSISTED_PORTAL_IDS: SpecialistAgentId[] = ["expedia","vrbo","holidu","hotels","travelocity"];
type AgentCheck = {agentId: string; code: string; label: string; passed: boolean; detail: string};
const SPECIALIST_AGENTS: Array<{id: SpecialistAgentId; name: string; channel: string; detail: string; beta?: boolean}> = [
  {id:"official_site",name:"Leonardo",channel:"Sito diretto · MASTER",detail:"Primo: booking engine, camere, disponibilità e tariffe"},
  {id:"booking",name:"Minerva",channel:"Booking.com",detail:"Secondo: confronto con sito diretto e riferimento per tutte le OTA"},
  {id:"agoda",name:"Galileo",channel:"Agoda",detail:"Scheda hotel e preventivi"},
  {id:"airbnb",name:"Apollo",channel:"Airbnb",detail:"Annunci e tariffe"},
  {id:"vrbo",name:"Atlante",channel:"Vrbo",detail:"Annunci, identità e preventivi pubblici",beta:true},
  {id:"expedia",name:"Ercole",channel:"Expedia",detail:"Prezzi pubblici, date e blocchi",beta:true},
  {id:"holidu",name:"Mercurio",channel:"Holidu",detail:"Annunci, reindirizzamenti e prezzi",beta:true},
  {id:"hotels",name:"Tesla",channel:"Hotels.com",detail:"Identità e tariffe pubbliche",beta:true},
  {id:"travelocity",name:"Newton",channel:"Travelocity",detail:"Schede e tariffe pubbliche",beta:true},
  {id:"trip",name:"Turing",channel:"Trip.com",detail:"Identità e tariffe, ove visibili",beta:true},
  {id:"priceline",name:"Pitagora",channel:"Priceline",detail:"Schede e prezzi pubblici",beta:true},
  {id:"reviews",name:"Ipazia",channel:"Recensioni",detail:"Reputazione e temi ricorrenti"}
];
const FUTURE_AGENTS = [
  {name:"Socrate",channel:"Tripadvisor"},
  {name:"Keplero",channel:"Trivago"},
  {name:"Euclide",channel:"Google Hotels"},
  {name:"Archimede",channel:"HolidayCheck"}
];
function veloraAgentName(id: string): string {
  const selected=SPECIALIST_AGENTS.find((agent)=>agent.id===id);
  return selected ? selected.name+" ("+selected.channel+")" : id;
}

export default function App({ consultantName = "" }: { consultantName?: string }) {
  const initialUiState = useMemo(() => loadUiState(), []);
  const [structures, setStructures] = useState<AnalyzedStructure[]>(loadAnalyzedStructures);
  const [activeStructureId, setActiveStructureId] = useState<string | null>(null);
  const [showStructures, setShowStructures] = useState(true);
  // Solo presentazione: non entra nei salvataggi delle strutture o dell'intervista.
  const [workspaceSection, setWorkspaceSection] = useState("panoramica");
  const [workspaceMacroId, setWorkspaceMacroId] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [ownerInfo, setOwnerInfo] = useState<OwnerInfo>(EMPTY_OWNER_INFO);

  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [rateQuotes, setRateQuotes] = useState<RateQuote[]>([]);
  const [otaContentSnapshots,setOtaContentSnapshots] = useState<OtaContentSnapshot[]>([]);
  const [rateDraft, setRateDraft] = useState<RateQuote>(EMPTY_RATE_DRAFT);
  const [manualRateSource, setManualRateSource] = useState<null | {
    otaId: string; checkin: string; checkout: string; nights: number; guests: number;
    url: string; locked?: boolean; listingName?: string; identityConfirmed?: boolean;
    suggestedCheckin?: string; suggestedCheckout?: string;
  }>(null);
  const [assistedRateConfirmation,setAssistedRateConfirmation] = useState("");
  const [companionInstalled,setCompanionInstalled] = useState(false);
  const [companionVersion,setCompanionVersion] = useState("");
  const [companionIdentityConfirmed,setCompanionIdentityConfirmed] = useState(false);
  const [companionCapture,setCompanionCapture] = useState<ExpediaCompanionCapture|null>(null);
  const [companionStay,setCompanionStay] = useState({checkin:"",checkout:"",guests:2});
  const [companionMessage,setCompanionMessage] = useState("");
  const [expediaReviewOpen,setExpediaReviewOpen] = useState(false);
  const [vrboSupported,setVrboSupported] = useState(false);
  const [holiduSupported,setHoliduSupported] = useState(false);
  const [otaTabLauncherSupported,setOtaTabLauncherSupported] = useState(false);
  const [otaWorkspaceOpen,setOtaWorkspaceOpen] = useState(false);
  const [otaWorkspaceSelection,setOtaWorkspaceSelection] = useState<"all"|"expedia"|"vrbo"|"holidu"|"hotels"|"travelocity">("all");
  const [otaWorkspaceMessage,setOtaWorkspaceMessage] = useState("");
  const [manualOtaBusy,setManualOtaBusy] = useState<"expedia"|"vrbo"|"holidu"|"trip"|"priceline"|"hotels"|"travelocity"|null>(null);
  const [manualOtaMessage,setManualOtaMessage] = useState<Record<string,string>>({});
  const [holiduCapture,setHoliduCapture] = useState<HoliduCompanionCapture|null>(null);
  const [holiduReviewOpen,setHoliduReviewOpen] = useState(false);
  const [holiduIdentityConfirmed,setHoliduIdentityConfirmed] = useState(false);
  const [holiduMessage,setHoliduMessage] = useState("");
  const [familyCompanionSupported,setFamilyCompanionSupported] = useState(false);
  const [familyCapture,setFamilyCapture] = useState<Partial<Record<ExpediaFamilyOtaId,ExpediaFamilyCapture>>>({});
  const [familyMessage,setFamilyMessage] = useState<Partial<Record<ExpediaFamilyOtaId,string>>>({});
  const [familyLogMessage,setFamilyLogMessage] = useState<Partial<Record<ExpediaFamilyOtaId,string>>>({});
  const [familyIdentityConfirmed,setFamilyIdentityConfirmed] = useState<Record<ExpediaFamilyOtaId,boolean>>({hotels:false,travelocity:false});
  const [vrboCapture,setVrboCapture] = useState<VrboCompanionCapture|null>(null);
  const [vrboReviewOpen,setVrboReviewOpen] = useState(false);
  const [vrboIdentityConfirmed,setVrboIdentityConfirmed] = useState(false);
  const [vrboMessage,setVrboMessage] = useState("");
  const [vrboPresence,setVrboPresence] = useState<VrboPresenceState>({state:"not_started"});
  const [vrboPresenceBusy,setVrboPresenceBusy] = useState(false);
  const [vrboPresenceMessage,setVrboPresenceMessage] = useState("");

  const [availabilityProbes, setAvailabilityProbes] = useState<AvailabilityProbe[]>([]);
  const [availabilityDraft, setAvailabilityDraft] = useState<AvailabilityProbe>(EMPTY_AVAILABILITY_DRAFT);
  const [browserPilotResult, setBrowserPilotResult] = useState<BrowserPilotResult | null>(null);
  const [localPilotToken, setLocalPilotToken] = useState("");
  const [localPilotRunning, setLocalPilotRunning] = useState(false);
  const [localPilotMessage, setLocalPilotMessage] = useState("");
  const [resetScrapingRunning,setResetScrapingRunning]=useState(false);
  const [resetScrapingMessage,setResetScrapingMessage]=useState("");
  const [specialistExpanded, setSpecialistExpanded] = useState(true);
  const [specialistMessage, setSpecialistMessage] = useState("");
  const [leonardoDiagnostic, setLeonardoDiagnostic] = useState("");
  const [vaneformCheck,setVaneformCheck]=useState<{status:string;note?:string;plan?:string;creditsRemaining?:number|null}|null>(null);
  const [vaneformChecking,setVaneformChecking]=useState(false);
  const [trafficRefreshing,setTrafficRefreshing]=useState(false);
  const [trafficRefreshMessage,setTrafficRefreshMessage]=useState("");
  const [trafficRefreshSuccess,setTrafficRefreshSuccess]=useState(false);
  const [trafficLatest,setTrafficLatest]=useState<{propertyId:string;siteTraffic:BrowserPilotResult["siteTraffic"]}|null>(null);
  const [specialistLaunchErrors,setSpecialistLaunchErrors]=useState<Record<string,string>>({});
  const [specialistStatuses, setSpecialistStatuses] = useState<Record<string, SpecialistAgentState>>({});
  const [specialistChecks, setSpecialistChecks] = useState<AgentCheck[] | null>(null);
  const [agentChatOpen,setAgentChatOpen]=useState(false);
  const [agentChatLoading,setAgentChatLoading]=useState(false);
  const [agentChatError,setAgentChatError]=useState("");
  const [agentChatEvents,setAgentChatEvents]=useState<Array<{
    from:string;to:string;type:string;createdAt:string;
    details?:{message?:string;recipient?:string;strategy?:string;decision?:string;observedPriceCount?:number;propertyName?:string;sourceRun?:string;windows?:Array<{
      requestedCheckin?:string;requestedCheckout?:string;checkin?:string;checkout?:string;status?:string
    }>;date?:string;status?:string;roomCount?:number;priceCount?:number;technicalReason?:string;ota?:string;rating?:number;ratingScale?:number;reviewCount?:number;sampleSize?:number;strengthCount?:number;weaknessCount?:number}
  }>>([]);
  const [frontendComparisons,setFrontendComparisons]=useState<Array<{
    leftAgent:string;rightAgent:string;photoCountLeft:number;photoCountRight:number;
    differentServiceMentions:string[];status:string;note:string;
  }>>([]);
  const [specialistBusy, setSpecialistBusy] = useState<Record<string, boolean>>({});
  const [specialistCheckRunning, setSpecialistCheckRunning] = useState(false);
  const [portalSessions, setPortalSessions] = useState<Record<string,PortalSessionState>>({});
  const [firefoxTest,setFirefoxTest] = useState<{state:string;result?:string;message:string}|null>(null);
  const [firefoxTestBusy,setFirefoxTestBusy] = useState(false);
  const [portalSessionMessage, setPortalSessionMessage] = useState("");
  const [portalSessionBusy, setPortalSessionBusy] = useState<string | null>(null);
  const [portalCredentialEditing,setPortalCredentialEditing] = useState<LoginPortalId | null>(null);
  const [portalCredentialDrafts,setPortalCredentialDrafts] = useState<Record<string,{email:string;password:string}>>({});
  const [portalSavedAccounts,setPortalSavedAccounts] = useState<Record<string,{credentialSaved:boolean;savedEmail:string;error?:string}>>({});
  const [launchingBatch, setLaunchingBatch] = useState(false);
  const [agentRunIds, setAgentRunIds] = useState<SpecialistAgentId[]>([]);
  const [agentRunStartedAt, setAgentRunStartedAt] = useState<number | null>(null);
  const [agentRunClock, setAgentRunClock] = useState(Date.now());
  const [agentRunFinishedAt, setAgentRunFinishedAt] = useState<number | null>(null);
  const [selectedSupportAgents, setSelectedSupportAgents] = useState<SpecialistAgentId[]>(() => {
    try {
      const prior = JSON.parse(window.localStorage.getItem("velora-pilot-selected-support-agents") || "[]");
      return (["official_site","reviews"] as SpecialistAgentId[]).filter((id)=>Array.isArray(prior)&&prior.includes(id));
    } catch { return []; }
  });
  const [localPilotGhost, setLocalPilotGhost] = useState(() => window.localStorage.getItem("velora-pilot-ghost") === "1");
  const [localPilotAssisted, setLocalPilotAssisted] = useState(() => window.localStorage.getItem("velora-pilot-assisted") === "1");
  const [localPilotPeriod, setLocalPilotPeriod] = useState<LocalPilotPeriod>(() => {
    const stored = Number(window.localStorage.getItem("velora-pilot-period") || "1");
    if (!window.localStorage.getItem("velora-pilot-period")) return "custom";
    return window.localStorage.getItem("velora-pilot-period") === "custom" ? "custom" : stored === 6 || stored === 12 ? stored : 1;
  });
  const [customPilotStart,setCustomPilotStart]=useState("2027-06-01");
  const [customPilotEnd,setCustomPilotEnd]=useState("2027-06-30");
  const [customPilotNights,setCustomPilotNights]=useState(3);
  const [customPilotAdults,setCustomPilotAdults]=useState(2);
  const [customPilotFrequency,setCustomPilotFrequency]=useState<"daily"|"weekly"|"biweekly">("daily");
  const [localPilotSelectedChannels, setLocalPilotSelectedChannels] = useState<string[]>(() => {
    try {
      const parsed = JSON.parse(window.localStorage.getItem("velora-pilot-selected-channels") || "[]");
      return Array.isArray(parsed)
        ? LOCAL_PILOT_OTA_OPTIONS.map((item) => item.id).filter((id) => parsed.includes(id))
        : [];
    } catch {
      return [];
    }
  });
  const [localPilotIntervention, setLocalPilotIntervention] = useState<null | {
    id?: string; type?: string; otaId?: string; label?: string; reason?: string; instructions?: string;
    propertyName?: string; city?: string; url?: string; stay?: { checkin?: string; checkout?: string; adults?: number };
  }>(null);
  const [localPilotProgress, setLocalPilotProgress] = useState(0);
  const [localPilotPhase, setLocalPilotPhase] = useState("");
  const [localPilotStartedAtMs, setLocalPilotStartedAtMs] = useState<number | null>(null);
  const [localPilotElapsedMs, setLocalPilotElapsedMs] = useState(0);
  const [autoAuditDraft, setAutoAuditDraft] = useState(
    initialUiState.autoAuditDraft ?? { name: "", website: "", city: "", province: "", rooms: "" }
  );
  const [autoAuditRunning, setAutoAuditRunning] = useState(false);
  const [autoAuditMessage, setAutoAuditMessage] = useState("");
  const [selectedRateCohort, setSelectedRateCohort] = useState("");
  const [assessmentMode, setAssessmentMode] = useState<AssessmentMode>("full");
  const [showQuickDeepDive, setShowQuickDeepDive] = useState(false);
  const [useCustomQuickSelection, setUseCustomQuickSelection] = useState(false);
  const [customQuickItemIds, setCustomQuickItemIds] = useState<string[]>(savedInterviewTemplate);
  const [customQuickDraftIds, setCustomQuickDraftIds] = useState<string[]>(savedInterviewTemplate);
  const [isCustomizingInterview, setIsCustomizingInterview] = useState(false);
  const [customizerSearch, setCustomizerSearch] = useState("");
  const [interviewTargetId, setInterviewTargetId] = useState("");
  const [guideEnabled, setGuideEnabled] = useState(false);
  const [activeMacroId, setActiveMacroId] = useState(initialUiState.activeMacroId || ASSESSMENT_DATA[0]?.id || "");
  const [showOnlyPriority, setShowOnlyPriority] = useState(false);
  const [searchTerm, setSearchTerm] = useState(initialUiState.searchTerm || "");
  const [auditSourceFilter, setAuditSourceFilter] = useState(initialUiState.auditSourceFilter || "Tutte le fonti");

  const isQuickHotelBb = assessmentMode === "quick-hotel-bb";
  const isWebAudit = assessmentMode === "web-audit";
  const activeStructure = structures.find((item) => item.id === activeStructureId);
  const interviewTarget = structures.find((item) => item.id === interviewTargetId);
  const activeAuditDataBase: AuditData = activeStructure?.auditData
    ?? knownAuditData(activeStructureId)
    ?? blankAuditDataForStructure({
      id: activeStructureId || "bozza-corrente",
      name: ownerInfo.propertyName || "Nuova struttura",
      city: ownerInfo.city,
      province: ownerInfo.province,
      rooms: ownerInfo.rooms,
      website: activeStructure?.website,
    });
  const activeAuditData = useMemo(() => {
    const data=JSON.parse(JSON.stringify(activeAuditDataBase)) as any;
    // IMPORTANT: the editable structure profile is the canonical identity
    // used by all agents. The archived audit template may contain an older
    // misspelling; never silently send that frozen name back to Minerva.
    if (ownerInfo.propertyName.trim()) data.name=ownerInfo.propertyName.trim();
    if (ownerInfo.city.trim()) data.city=ownerInfo.city.trim();
    if (ownerInfo.province.trim()) data.province=ownerInfo.province.trim();
    if (ownerInfo.rooms.trim() && Number.isFinite(Number.parseInt(ownerInfo.rooms,10)))
      data.rooms=Number.parseInt(ownerInfo.rooms,10);
    if (!Array.isArray(data.otaPresence)) data.otaPresence=[];
    if (!data.otaPresence.some((item:any)=>item?.id==="holidu")) {
      data.otaPresence.push({
        id:"holidu", platform:"Holidu", group:"Holidu",
        status:"unverified", finding:"Da verificare su fonte pubblica.", source:"sito",
      });
    }
    if (data.pricingAudit && Array.isArray(data.pricingAudit.policies) && !data.pricingAudit.policies.some((item:any)=>item?.otaId==="holidu")) {
      data.pricingAudit.policies.push({
        otaId:"holidu", plans:"Non verificato", promotions:"Non verificato",
        confidence:"Da verificare", source:"sito",
      });
    }
    return data as AuditData;
  }, [activeAuditDataBase,ownerInfo.propertyName,ownerInfo.city,ownerInfo.province,ownerInfo.rooms]);

  async function connectLocalAgent(silent = false): Promise<string> {
    try {
      const response = await fetch(localAgentUrl("/api/pilot/config"), { cache: "no-store", mode: "cors" });
      if (!response.ok) throw new Error("Agente locale non disponibile");
      const config = await response.json() as {
        token?: string;
        agentVersion?: string;
        leonardoBuild?: string;
        autoAudit?: boolean;
        catalog?: { loaded?: boolean; count?: number; websites?: number; emails?: number; fileName?: string; error?: string };
      };
      if (!config.token) throw new Error("Token locale mancante");
      setLocalPilotToken(config.token);
      const catalogLabel = config.catalog?.loaded
        ? ` · Database locale: ${config.catalog.count || 0} strutture`
        : config.catalog?.error
          ? " · Database locale non leggibile"
          : " · Database locale non caricato";
      const leonardoStatus=config.leonardoBuild===EXPECTED_LEONARDO_BUILD
        ? " · Leonardo aggiornato ("+config.leonardoBuild+")"
        : " · ATTENZIONE: motore Leonardo Windows non aggiornato ("+(config.leonardoBuild||"versione non dichiarata")+")";
      setLocalPilotMessage("Agente locale connesso" + (config.agentVersion ? " · " + config.agentVersion : "") + leonardoStatus + catalogLabel + ".");
      return config.token;
    } catch {
      setLocalPilotToken("");
      if (!silent) setLocalPilotMessage("Avvia l'agente Velora sul PC e consenti al browser l'accesso alla rete locale/loopback, poi riprova.");
      return "";
    }
  }

  // Protocollo Windows installato una sola volta da AGGIORNA_VELORA_COMPLETO.bat.
  // L'apertura è SEMPRE conseguenza del clic: un sito non può eseguire .bat
  // direttamente e Chrome può chiedere conferma all'utente.
  function startAndConnectLocalAgent() {
    if (localPilotToken) { void connectLocalAgent(false); return; }
    setLocalPilotMessage("Richiesta avvio agente Windows: se Chrome chiede conferma, scegli Apri. Velora cercherà automaticamente la connessione. Se il protocollo non è registrato, esegui AGGIORNA_VELORA_COMPLETO.bat una volta sul PC.");
    const link = document.createElement("a");
    link.href = "velora-agent://start";
    link.setAttribute("aria-hidden","true");
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Nessun reset dei dati: rileva solo la comparsa dell'agente locale.
    let attempts = 0;
    const check = async () => {
      const token = await connectLocalAgent(true);
      if (token) return;
      attempts++;
      if (attempts < 16) {
        window.setTimeout(() => void check(), 1800);
      } else {
        setLocalPilotMessage("Agente non ancora raggiungibile. Conferma l'apertura richiesta dal browser; se il protocollo non è disponibile, aggiorna una volta la cartella Velora con AGGIORNA_VELORA_COMPLETO.bat. In alternativa resta disponibile AVVIA_AGENTE_VELORA.bat.");
      }
    };
    window.setTimeout(() => void check(), 1800);
  }

  useEffect(() => {
    const receive=(event:MessageEvent)=>{
      if(event.source!==window || event.origin!==window.location.origin ||
         !event.data || event.data.source!=="velora-expedia-companion-v1") return;
      const type=event.data.type;
      if(type==="READY") {
        setCompanionInstalled(true);
        setCompanionVersion(String(event.data.payload?.version||"precedente").slice(0,24));
        setVrboSupported(Boolean(event.data.payload?.vrbo));
        setHoliduSupported(Boolean(event.data.payload?.holidu));
        setFamilyCompanionSupported(Boolean(
          event.data.payload?.hotels && event.data.payload?.travelocity &&
          String(event.data.payload?.version||"")>="0.4.5"
        ));
        setOtaTabLauncherSupported(Boolean(event.data.payload?.tabsLauncher));
      } else if(type==="PORTALS_OPENED") {
        const count=Number(event.data.payload?.count||0);
        setOtaWorkspaceMessage(count===5
          ? "Expedia, Vrbo, Holidu, Hotels.com e Travelocity aperti in cinque schede. Cerca la struttura e conferma date e ospiti prima di acquisire."
          : count===3
          ? "Expedia, Vrbo e Holidu sono stati aperti in tre schede Chrome indipendenti. Puoi cercare la struttura e impostare date e ospiti."
          : "Sono state aperte "+count+" schede. Controlla i siti e usa i link diretti per quelli mancanti.");
      } else if(type==="PORTALS_ERROR") {
        setOtaWorkspaceMessage("Apertura schede incompleta: "+
          String(event.data.payload?.message||"Chrome non ha aperto tutti e tre i siti.").slice(0,240)+
          " Usa i link Apri sito presenti nel pannello.");
      } else if(type==="ERROR") {
        const message=String(event.data.payload?.message||"Acquisizione non riuscita").slice(0,300);
        if(event.data.payload?.otaId==="vrbo")setVrboMessage(message);
        else if(event.data.payload?.otaId==="holidu")setHoliduMessage(message);
        else if(["hotels","travelocity"].includes(String(event.data.payload?.otaId||"")))
          setFamilyMessage(prev=>({...prev,[String(event.data.payload.otaId)]:message}));
        else setCompanionMessage(message);
      } else if(type==="RESULT") {
        const payload=event.data.payload;
        if(payload?.schema==="velora-hotels-visible-v1" || payload?.schema==="velora-travelocity-visible-v1"){
          const otaId:ExpediaFamilyOtaId=payload.schema==="velora-hotels-visible-v1"?"hotels":"travelocity";
          const label=FAMILY_COMPANION_LABELS[otaId];
          if(!familyCompanionHostMatches(otaId,String(payload.sourceUrl||""))){
            setFamilyMessage(prev=>({...prev,[otaId]:label+": URL del portale non valido o reindirizzato. Nessun dato utilizzato."}));
            return;
          }
          if(!Array.isArray(payload.rooms)||payload.rooms.length>40){
            setFamilyMessage(prev=>({...prev,[otaId]:"Risultato non valido: troppe camere o elenco prezzi mancante."}));
            return;
          }
          const rooms:ExpediaCompanionRoom[]=payload.rooms.filter((item:unknown):item is ExpediaCompanionRoom=>{
            if(!item||typeof item!=="object")return false;
            const room=item as ExpediaCompanionRoom;
            return typeof room.roomType==="string"&&room.roomType.trim().length>=6&&
              room.roomType.length<=180&&Number.isFinite(room.total)&&room.total>=1&&
              room.total<=200000&&room.confidence==="total-for-stay";
          }).map((room:ExpediaCompanionRoom)=>({
            roomType:room.roomType.trim(),total:room.total,currency:room.currency==="USD"?"USD":"EUR",confidence:"total-for-stay",
            board:String(room.board||"Non chiaro").slice(0,80),
            refund:String(room.refund||"Non chiaro").slice(0,80),
            taxes:String(room.taxes||"Non chiaro").slice(0,80)
          }));
          const capture:ExpediaFamilyCapture={
            schema:payload.schema,otaId,propertyId:activeAuditData.id,
            pageTitle:String(payload.pageTitle||"").slice(0,240),
            propertyName:String(payload.propertyName||"").slice(0,180),
            sourceUrl:String(payload.sourceUrl||"").slice(0,1600),
            checkin:String(payload.checkin||""),checkout:String(payload.checkout||""),
            nights:Number(payload.nights||0),guests:Number(payload.guests||0),
            rooms,capturedAt:new Date().toISOString(),
            warning:String(payload.warning||"").slice(0,400)
          };
          setFamilyCapture(prev=>({...prev,[otaId]:capture}));
          setFamilyIdentityConfirmed(prev=>({...prev,[otaId]:false}));
          void logFamilyCompanionActivity(
            otaId, rooms.length?"captured":"empty", rooms.length,
            rooms.some(room=>room.currency==="USD")
              ? (rooms.some(room=>room.currency==="EUR")?"MIXED":"USD")
              : (rooms.length?"EUR":"UNKNOWN")
          );
          setFamilyMessage(prev=>({...prev,[otaId]:rooms.length
            ? rooms.length+" totali camera visibili acquisiti da "+label+
              (rooms.some(room=>room.currency==="USD")?" in USD (dollari): nessuna conversione in euro, delta sospeso.":"")+
              ". Verifica identità, date e ospiti, poi premi Importa."
            : "Nessuna tariffa totale affidabile. "+capture.warning}));
          setOtaWorkspaceOpen(true);
          setOtaContentSnapshots(previous=>rooms.length?[
            ...previous.filter(item=>item.otaId!==otaId),
            {otaId,propertyName:capture.propertyName,sourceUrl:capture.sourceUrl,
              observedAt:capture.capturedAt,roomCount:rooms.length,
              visibleImageCount:null,photoAltSamples:[],visibleServices:[],
              descriptionExcerpt:"",evidenceScope:"visible-companion-observation-not-verified",
              identityVerified:false}
          ]:previous);
          return;
        }
        if(payload?.schema==="velora-vrbo-visible-v1"){
          let url:URL;
          try {url=new URL(String(payload.sourceUrl||""));}catch{setVrboMessage("Link Vrbo non valido.");return;}
          if(url.protocol!=="https:" || !/(^|\.)vrbo\.(com|co\.uk|de|fr|es|it)$/.test(url.hostname)){
            setVrboMessage("La pagina acquisita non appartiene a Vrbo.");return;
          }
          if(!Array.isArray(payload.rooms)||payload.rooms.length>1){
            setVrboMessage("Risultato Vrbo non valido: il lettore deve rilevare al massimo un alloggio.");return;
          }
          const safeRooms=payload.rooms.filter((room:unknown):room is ExpediaCompanionRoom=>{
            if(!room || typeof room!=="object")return false;
            const item=room as ExpediaCompanionRoom;
            return typeof item.roomType==="string"&&item.roomType.length>=6&&item.roomType.length<=180&&
              Number.isFinite(item.total)&&item.total>=1&&item.total<=200000&&item.confidence==="total-for-stay";
          });
          const capture:VrboCompanionCapture={
            schema:"velora-vrbo-visible-v1",
            pageTitle:String(payload.pageTitle||"").slice(0,240),
            propertyName:String(payload.propertyName||"").slice(0,180),
            sourceUrl:url.toString().slice(0,1600),
            checkin:String(payload.checkin||""),checkout:String(payload.checkout||""),
            nights:Number(payload.nights||0),guests:Number(payload.guests||0),
            rooms:safeRooms.map(room=>({
              roomType:room.roomType,total:room.total,confidence:room.confidence,
              board:String(room.board||"Non chiaro").slice(0,80),
              refund:String(room.refund||"Non chiaro").slice(0,80),
              taxes:String(room.taxes||"Non chiaro").slice(0,80)
            })),
            presentation:{
              visibleImageCount:typeof payload.presentation?.visibleImageCount==="number"&&Number.isFinite(payload.presentation.visibleImageCount)
                ? Math.max(0,Math.min(500,payload.presentation.visibleImageCount)):null,
              photoAltSamples:Array.isArray(payload.presentation?.photoAltSamples)
                ? payload.presentation.photoAltSamples.filter((item:unknown)=>typeof item==="string").slice(0,15).map((item:string)=>item.slice(0,140)):[],
              visibleServices:Array.isArray(payload.presentation?.visibleServices)
                ? payload.presentation.visibleServices.filter((item:unknown)=>typeof item==="string").slice(0,18).map((item:string)=>item.slice(0,60)):[],
              descriptionExcerpt:String(payload.presentation?.descriptionExcerpt||"").slice(0,450),
              roomCount:safeRooms.length,evidenceScope:"sample-of-visible-loaded-images-and-page-text"
            },
            capturedAt:new Date().toISOString(),warning:String(payload.warning||"").slice(0,400),
            propertyId:activeAuditData.id
          };
          setVrboCapture(capture);
          setVrboIdentityConfirmed(false);
          setVrboReviewOpen(true);
          setVrboMessage(capture.rooms.length
            ? "Un totale soggiorno Vrbo letto. Controlla nome struttura, date e ospiti; il confronto con Booking resta da verificare."
            : capture.warning);
          setOtaContentSnapshots(previous=>[
            ...previous.filter(item=>item.otaId!=="vrbo"),
            {otaId:"vrbo",propertyName:capture.propertyName,sourceUrl:capture.sourceUrl,
              observedAt:capture.capturedAt,roomCount:capture.rooms.length,
              visibleImageCount:capture.presentation?.visibleImageCount??null,
              photoAltSamples:capture.presentation?.photoAltSamples||[],
              visibleServices:capture.presentation?.visibleServices||[],
              descriptionExcerpt:capture.presentation?.descriptionExcerpt||"",
              evidenceScope:"sample-of-visible-loaded-images-and-page-text",identityVerified:false}
          ]);
          return;
        }
        if(payload?.schema==="velora-holidu-visible-v1"){
          let url:URL;
          try {url=new URL(String(payload.sourceUrl||""));}catch{setHoliduMessage("Link Holidu non valido.");return;}
          if(url.protocol!=="https:" || !/(^|\.)holidu\.(com|it|de|fr|es)$/.test(url.hostname)){
            setHoliduMessage("La pagina acquisita non appartiene a Holidu.");return;
          }
          if(!Array.isArray(payload.rooms)||payload.rooms.length>1){
            setHoliduMessage("Risultato Holidu non valido: il lettore deve rilevare al massimo un alloggio.");return;
          }
          const safeRooms=payload.rooms.filter((room:unknown):room is ExpediaCompanionRoom=>{
            if(!room || typeof room!=="object")return false;
            const item=room as ExpediaCompanionRoom;
            return typeof item.roomType==="string"&&item.roomType.length>=6&&item.roomType.length<=180&&
              Number.isFinite(item.total)&&item.total>=1&&item.total<=200000&&item.confidence==="total-for-stay";
          });
          const capture:HoliduCompanionCapture={
            schema:"velora-holidu-visible-v1",
            pageTitle:String(payload.pageTitle||"").slice(0,240),
            propertyName:String(payload.propertyName||"").slice(0,180),
            sourceUrl:url.toString().slice(0,1600),
            checkin:String(payload.checkin||""),checkout:String(payload.checkout||""),
            nights:Number(payload.nights||0),guests:Number(payload.guests||0),
            rooms:safeRooms.map(room=>({
              roomType:room.roomType,total:room.total,confidence:room.confidence,
              board:String(room.board||"Non chiaro").slice(0,80),
              refund:String(room.refund||"Non chiaro").slice(0,80),
              taxes:String(room.taxes||"Non chiaro").slice(0,80)
            })),
            presentation:{
              visibleImageCount:typeof payload.presentation?.visibleImageCount==="number"&&Number.isFinite(payload.presentation.visibleImageCount)
                ? Math.max(0,Math.min(500,payload.presentation.visibleImageCount)):null,
              photoAltSamples:Array.isArray(payload.presentation?.photoAltSamples)
                ? payload.presentation.photoAltSamples.filter((item:unknown)=>typeof item==="string").slice(0,15).map((item:string)=>item.slice(0,140)):[],
              visibleServices:Array.isArray(payload.presentation?.visibleServices)
                ? payload.presentation.visibleServices.filter((item:unknown)=>typeof item==="string").slice(0,18).map((item:string)=>item.slice(0,60)):[],
              descriptionExcerpt:String(payload.presentation?.descriptionExcerpt||"").slice(0,450),
              roomCount:safeRooms.length,evidenceScope:"sample-of-visible-loaded-images-and-page-text"
            },
            capturedAt:new Date().toISOString(),warning:String(payload.warning||"").slice(0,400),
            propertyId:activeAuditData.id
          };
          setHoliduCapture(capture);
          setOtaWorkspaceOpen(true);
          setHoliduIdentityConfirmed(false);
          setHoliduReviewOpen(true);
          setHoliduMessage(capture.rooms.length
            ? "Un totale soggiorno Holidu letto. Controlla nome struttura, date e ospiti; il confronto con Booking resta da verificare."
            : capture.warning);
          setOtaContentSnapshots(previous=>[
            ...previous.filter(item=>item.otaId!=="holidu"),
            {otaId:"holidu",propertyName:capture.propertyName,sourceUrl:capture.sourceUrl,
              observedAt:capture.capturedAt,roomCount:capture.rooms.length,
              visibleImageCount:capture.presentation?.visibleImageCount??null,
              photoAltSamples:capture.presentation?.photoAltSamples||[],
              visibleServices:capture.presentation?.visibleServices||[],
              descriptionExcerpt:capture.presentation?.descriptionExcerpt||"",
              evidenceScope:"sample-of-visible-loaded-images-and-page-text",identityVerified:false}
          ]);
          return;
        }
        if(payload?.schema!=="velora-expedia-visible-v1" || !Array.isArray(payload.rooms) || payload.rooms.length>40) {
          setCompanionMessage("Risultato estensione non valido. Nessuna tariffa importata.");
          return;
        }
        try {
          const url=new URL(String(payload.sourceUrl||""));
          if(url.protocol!=="https:"||!/(^|\.)expedia\.(it|com|de|fr|es|co\.uk)$/.test(url.hostname)){
            setCompanionMessage("La pagina acquisita non appartiene a Expedia.");return;
          }
        }catch {setCompanionMessage("URL Expedia non valido.");return;}
        const safeRooms=payload.rooms.filter((room:unknown):room is ExpediaCompanionRoom=>{
          if(!room || typeof room!=="object") return false;
          const item=room as ExpediaCompanionRoom;
          return typeof item.roomType==="string" && item.roomType.trim().length>=6 &&
            item.roomType.length<=180 && Number.isFinite(item.total) &&
            item.total>=1 && item.total<=200000 &&
            item.confidence==="total-for-stay";
        });
        const capture:ExpediaCompanionCapture={
          schema:"velora-expedia-visible-v1",
          pageTitle:String(payload.pageTitle||"").slice(0,240),
          propertyName:String(payload.propertyName||"").slice(0,180),
          sourceUrl:String(payload.sourceUrl||"").slice(0,1600),
          checkin:String(payload.checkin||""),checkout:String(payload.checkout||""),
          nights:Number(payload.nights||0),guests:Number(payload.guests||0),
          rooms:safeRooms.slice(0,40).map(item=>({
            roomType:item.roomType.trim(),total:item.total,
            board:String(item.board||"Non chiaro").slice(0,80),
            refund:String(item.refund||"Non chiaro").slice(0,80),
            taxes:String(item.taxes||"Non chiaro").slice(0,80),
            confidence:item.confidence
          })),
          capturedAt:new Date().toISOString(),warning:String(payload.warning||"").slice(0,320),
          presentation:{
            visibleImageCount:typeof payload.presentation?.visibleImageCount==="number"&&Number.isFinite(payload.presentation.visibleImageCount)
              ? Math.max(0,Math.min(500,payload.presentation.visibleImageCount)) : null,
            photoAltSamples:Array.isArray(payload.presentation?.photoAltSamples)
              ? payload.presentation.photoAltSamples.filter((x:unknown)=>typeof x==="string").slice(0,15).map((x:string)=>x.slice(0,140)):[],
            visibleServices:Array.isArray(payload.presentation?.visibleServices)
              ? payload.presentation.visibleServices.filter((x:unknown)=>typeof x==="string").slice(0,18).map((x:string)=>x.slice(0,60)):[],
            descriptionExcerpt:String(payload.presentation?.descriptionExcerpt||"").slice(0,450),
            roomCount:safeRooms.length,
            evidenceScope:"sample-of-visible-loaded-images-and-page-text"
          },
          propertyId:activeAuditData.id,
        };
        setCompanionCapture(capture);
        setOtaContentSnapshots(previous=>[
          ...previous.filter(item=>item.otaId!=="expedia"),
          {
            otaId:"expedia",propertyName:capture.propertyName,
            sourceUrl:capture.sourceUrl,observedAt:capture.capturedAt,
            roomCount:capture.rooms.length,
            visibleImageCount:capture.presentation?.visibleImageCount??null,
            photoAltSamples:capture.presentation?.photoAltSamples||[],
            visibleServices:capture.presentation?.visibleServices||[],
            descriptionExcerpt:capture.presentation?.descriptionExcerpt||"",
            evidenceScope:"sample-of-visible-loaded-images-and-page-text",
            identityVerified:false
          }
        ]);
        setExpediaReviewOpen(true);
        setCompanionIdentityConfirmed(false);
        setCompanionStay({
          checkin:capture.checkin,checkout:capture.checkout,
          guests:capture.guests>0?capture.guests:2
        });
        setCompanionMessage(
          capture.rooms.length>0
            ? capture.rooms.length+" camere lette dal Chrome normale. "+
              "Controlla struttura e date, poi importa le tariffe in un unico passaggio. "+capture.warning
            : "Nessuna camera importabile: "+capture.warning
        );
      }
    };
    window.addEventListener("message",receive);
    window.postMessage({source:"velora-online-v1",type:"COMPANION_PING"},window.location.origin);
    return ()=>window.removeEventListener("message",receive);
  },[activeAuditData.id]);
  // A verified exact-name capture with full dates is imported directly.
  // When the listing name differs (e.g. Specolizzi/Speculizzi), one explicit
  // identity confirmation is required; no rates enter the audit before it.
  useEffect(() => {
    const captured=companionCapture;
    if(!captured || captured.propertyId!==activeAuditData.id || !captured.rooms.length) return;
    const identityConfirmed=matchingExpediaProperty(
      captured.propertyName+" "+captured.pageTitle,activeAuditData.name,activeAuditData.city
    ) || companionIdentityConfirmed;
    if(!identityConfirmed)return;
    if(!captured.checkin||!captured.checkout||captured.guests<1)return;
    if(companionStay.checkin!==captured.checkin||
       companionStay.checkout!==captured.checkout||
       companionStay.guests!==captured.guests)return;
    importCompanionExpediaRates();
  },[companionCapture,companionIdentityConfirmed,companionStay,activeAuditData.id]);

  useEffect(()=>{
    if(!vrboCapture || vrboCapture.propertyId!==activeAuditData.id || !vrboCapture.rooms.length)return;
    if(!matchingExpediaProperty(vrboCapture.propertyName+" "+vrboCapture.pageTitle,
      activeAuditData.name,activeAuditData.city) && !vrboIdentityConfirmed)return;
    importVrboCompanionRates();
  },[vrboCapture,vrboIdentityConfirmed,activeAuditData.id]);

  useEffect(()=>{
    if(!holiduCapture || holiduCapture.propertyId!==activeAuditData.id || !holiduCapture.rooms.length)return;
    if(!matchingExpediaProperty(holiduCapture.propertyName+" "+holiduCapture.pageTitle,
      activeAuditData.name,activeAuditData.city) && !holiduIdentityConfirmed)return;
    importHoliduCompanionRates();
  },[holiduCapture,holiduIdentityConfirmed,activeAuditData.id]);

  useEffect(() => {
    void connectLocalAgent(true);
  }, []);

  useEffect(()=>{
    // Presence checks are started by the three-OTA workspace as well as the
    // specialist panel. Keep the result observable in the asymmetry matrix
    // even when the specialist panel is closed or the page is reloaded.
    if(!localPilotToken||!activeAuditData.id)return;
    const propertyId=activeAuditData.id;
    let cancelled=false;
    const read=async()=>{
      try{
        const response=await fetch(localAgentUrl("/api/vrbo-presence/status?propertyId="+
          encodeURIComponent(propertyId)),{mode:"cors",cache:"no-store"});
        if(!response.ok||cancelled)return;
        const state=await response.json() as VrboPresenceState;
        if(!cancelled&&propertyId===state.propertyId)
          setVrboPresence(state);
      }catch{/* Older agent may not yet implement presence discovery. */}
    };
    void read();
    const interval=window.setInterval(()=>void read(),3500);
    return ()=>{cancelled=true;window.clearInterval(interval);};
  },[localPilotToken,activeAuditData.id]);

  useEffect(() => {
    if (!specialistExpanded || !localPilotToken) return;
    const propertyId=activeAuditData.id;
    let disposed=false;
    const update=async()=>{
      try {
        const response=await fetch(localAgentUrl("/api/agents/status?propertyId="+encodeURIComponent(propertyId)),{mode:"cors",cache:"no-store"});
        if (!response.ok || disposed) return;
        const data=await response.json() as {agents?:Record<string,SpecialistAgentState>};
        if (!disposed) setSpecialistStatuses(data.agents||{});
      } catch { /* service offline: detailed error shown when user presses Aggiorna stati */ }
    };
    void update();
    const timer=window.setInterval(()=>void update(),6000);
    return ()=>{disposed=true;window.clearInterval(timer);};
  }, [specialistExpanded, localPilotToken, activeAuditData.id]);

  useEffect(() => {
    if (!specialistExpanded || !localPilotToken) return;
    void refreshSavedPortalAccounts(localPilotToken);
  },[specialistExpanded,localPilotToken]);

  useEffect(() => {
    if (!specialistExpanded || !localPilotToken) return;
    let disposed=false;
    const update=async()=>{
      try {
        const response=await fetch(localAgentUrl("/api/portal-session/status"),{mode:"cors",cache:"no-store"});
        if(!response.ok || disposed) return;
        const data=await response.json() as {sessions?:Record<string,PortalSessionState>;firefoxTest?:{state:string;result?:string;message:string}};
        if(!disposed) {
          setPortalSessions(data.sessions||{});
          setFirefoxTest(data.firefoxTest||null);
        }
      }catch { /* login module may not yet be installed on the Windows agent */ }
    };
    void update();
    const timer=window.setInterval(()=>void update(),6000);
    return ()=>{disposed=true;window.clearInterval(timer);};
  },[specialistExpanded,localPilotToken]);

  useEffect(() => {
    if (!localPilotRunning || localPilotStartedAtMs === null) return;
    setLocalPilotElapsedMs(Date.now() - localPilotStartedAtMs);
    const timer = window.setInterval(() => {
      setLocalPilotElapsedMs(Date.now() - localPilotStartedAtMs);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [localPilotRunning, localPilotStartedAtMs]);

  useEffect(() => {
    const saveUiState = () => {
      const payload: PersistedUiState = {
        activeMacroId,
        searchTerm,
        auditSourceFilter,
        autoAuditDraft,
      };
      window.sessionStorage.setItem(UI_STATE_KEY, JSON.stringify(payload));
    };

    saveUiState();
    window.addEventListener("pagehide", saveUiState);
    window.addEventListener("beforeunload", saveUiState);
    return () => {
      saveUiState();
      window.removeEventListener("pagehide", saveUiState);
      window.removeEventListener("beforeunload", saveUiState);
    };
  }, [activeMacroId, searchTerm, auditSourceFilter, autoAuditDraft]);

  useEffect(() => {
    if (!hydrated || !showStructures) return;
    window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "auto" }));
  }, [hydrated, showStructures]);

  useEffect(() => {
    if (!localPilotToken) return;
    let cancelled = false;

    async function recoverAutomaticAudit() {
      try {
        const response = await fetch(localAgentUrl("/api/audit/status"), { cache: "no-store", mode: "cors" });
        if (!response.ok || cancelled) return;
        let status = await response.json() as { running?: boolean; error?: string; message?: string; auditData?: unknown };

        if (status.running) {
          setAutoAuditRunning(true);
          setAutoAuditMessage(status.message || "Audit automatico in corso sul PC...");
          for (let attempt = 0; attempt < 300 && !cancelled; attempt += 1) {
            await new Promise((resolve) => window.setTimeout(resolve, 2000));
            const nextResponse = await fetch(localAgentUrl("/api/audit/status"), { cache: "no-store", mode: "cors" });
            if (!nextResponse.ok || cancelled) return;
            status = await nextResponse.json() as { running?: boolean; error?: string; message?: string; auditData?: unknown };
            if (cancelled) return;
            setAutoAuditMessage(status.message || (status.running ? "Analisi in corso..." : "Elaborazione completata."));
            if (!status.running) break;
          }
        }

        if (cancelled) return;
        setAutoAuditRunning(Boolean(status.running));
        if (status.error) {
          setAutoAuditMessage(status.error);
          return;
        }
        if (!status.running && isAuditData(status.auditData)) {
          const auditId = status.auditData.id;
          if (!isStructureDeleted(auditId) && !structures.some((item) => item.id === auditId)) {
            installAuditData(status.auditData);
            setAutoAuditMessage("Audit completato mentre eri fuori da Velora: risultato recuperato automaticamente.");
          }
        }
      } catch {
        // Se l'agente è spento, mantieni comunque pagina e dati correnti.
      }
    }

    void recoverAutomaticAudit();
    return () => {
      cancelled = true;
    };
  }, [localPilotToken]);

  useEffect(() => {
    if (!activeStructureId) {
      setBrowserPilotResult(null);
      return;
    }
    try {
      const saved = window.localStorage.getItem(`velora-browser-pilot:${activeStructureId}`);
      const parsed = saved ? JSON.parse(saved) as BrowserPilotResult : null;
      setBrowserPilotResult(parsed?.schema === "velora-browser-audit-pilot-v1" && parsed.propertyId === activeStructureId ? parsed : null);
    } catch {
      setBrowserPilotResult(null);
    }
  }, [activeStructureId]);

  function installAuditData(parsed: AuditData) {
    unmarkStructureDeleted(parsed.id);
    const seeded = auditSeedStructure(parsed);
    setStructures((previous) => {
      const index = previous.findIndex((item) => item.id === seeded.id);
      if (index < 0) return [...previous, seeded];
      const next = [...previous];
      next[index] = seeded;
      return next;
    });
    setActiveStructureId(seeded.id);
    window.localStorage.setItem(ACTIVE_STRUCTURE_KEY, seeded.id);
    setOwnerInfo(seeded.ownerInfo);
    setAnswers(seeded.answers);
    setRateQuotes([]);
    setOtaContentSnapshots([]);
    setAvailabilityProbes([]);
    setSelectedRateCohort("");
    setAssessmentMode("web-audit");
    setActiveMacroId(EXTERNAL_WEB_AUDIT_DATA[0]?.id ?? "");
    setSearchTerm("");
    setAuditSourceFilter("Tutte le fonti");
    setShowStructures(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
    return seeded;
  }

  async function startAutomaticAudit() {
    if (autoAuditRunning) return;
    const website = autoAuditDraft.website.trim();
    if (!website) {
      window.alert("Inserisci il sito ufficiale della struttura.");
      return;
    }
    const token = await connectLocalAgent(false);
    if (!token) {
      setAutoAuditMessage("L'agente locale non e' attivo. Avvialo sul PC e premi di nuovo Analizza struttura.");
      return;
    }
    setAutoAuditRunning(true);
    setAutoAuditMessage("Avvio audit: sto leggendo il sito ufficiale e preparando la scheda Velora...");
    try {
      const response = await fetch(localAgentUrl("/api/audit/start"), {
        method: "POST",
        mode: "cors",
        headers: { "Content-Type": "application/json", "X-Velora-Local-Token": token },
        body: JSON.stringify(autoAuditDraft),
      });
      if (!response.ok) {
        const body = await response.json() as { error?: string };
        throw new Error(body.error || "Avvio audit non riuscito");
      }
      for (let attempt = 0; attempt < 300; attempt += 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 2000));
        const statusResponse = await fetch(localAgentUrl("/api/audit/status"), { cache: "no-store", mode: "cors" });
        if (!statusResponse.ok) throw new Error("Impossibile leggere lo stato dell'audit automatico.");
        const status = await statusResponse.json() as { running?: boolean; error?: string; message?: string; auditData?: unknown };
        setAutoAuditMessage(status.message || (status.running ? "Analisi in corso..." : "Elaborazione completata."));
        if (!status.running) {
          if (status.error) throw new Error(status.error);
          if (!isAuditData(status.auditData)) throw new Error("L'agente non ha restituito un audit Velora valido.");
          const seeded = installAuditData(status.auditData);
          if (consultantName.trim()) {
            try {
              window.localStorage.setItem("velora-scraping-operator:" + seeded.id,
                JSON.stringify({name:consultantName.trim(), recordedAt:new Date().toISOString()}));
            } catch { /* Nessun impatto sull'audit. */ }
          }
          setAutoAuditDraft({ name: "", website: "", city: "", province: "", rooms: "" });
          setAutoAuditMessage("Audit iniziale creato per " + seeded.name + ". Completa OTA, recensioni e prezzi futuri prima del report definitivo.");
          return;
        }
      }
      throw new Error("Tempo massimo dell'audit automatico superato.");
    } catch (error) {
      setAutoAuditMessage(error instanceof Error ? error.message : "Errore durante l'audit automatico.");
    } finally {
      setAutoAuditRunning(false);
    }
  }

  async function importAuditDataset(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 10_000_000) {
      window.alert("Il file audit e' troppo grande (massimo 10 MB).");
      return;
    }
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      if (!isAuditData(parsed)) throw new Error("JSON audit Velora non valido.");
      const seeded = installAuditData(parsed);
      window.alert("Audit importato: " + seeded.name + ". La struttura e' ora disponibile nell'archivio di questo browser.");
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Impossibile importare il JSON audit.");
    }
  }

  async function importBrowserPilotResult(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 5_000_000) {
      window.alert("Il file del pilota è troppo grande (massimo 5 MB).");
      return;
    }
    try {
      const parsed = JSON.parse(await file.text()) as BrowserPilotResult;
      if (parsed.schema !== "velora-browser-audit-pilot-v1" || parsed.propertyId !== activeAuditData.id || !Array.isArray(parsed.observations)) {
        throw new Error("File non valido o appartenente a un'altra struttura.");
      }
      const cleaned: BrowserPilotResult = {
        schema: parsed.schema, propertyId: parsed.propertyId, createdAt: String(parsed.createdAt || ""),
        bookingEngine: parsed.bookingEngine && typeof parsed.bookingEngine === "object" ? {
          status: String(parsed.bookingEngine.status || "unverified"), provider: String(parsed.bookingEngine.provider || ""),
          url: String(parsed.bookingEngine.url || ""), mode: String(parsed.bookingEngine.mode || ""),
          evidence: String(parsed.bookingEngine.evidence || ""),
        } : undefined,
        discoveredSources: parsed.discoveredSources && typeof parsed.discoveredSources === "object"
          ? parsed.discoveredSources
          : undefined,
        otaProfiles: parsed.otaProfiles && typeof parsed.otaProfiles === "object"
          ? parsed.otaProfiles
          : undefined,
        reputation: parsed.reputation && typeof parsed.reputation === "object" ? parsed.reputation : undefined,
        bookingReputation: parsed.bookingReputation,
        photoAudit: parsed.photoAudit && typeof parsed.photoAudit === "object" ? parsed.photoAudit : undefined,
        roomReferences: Array.isArray(parsed.roomReferences) ? parsed.roomReferences.slice(0, 60) : undefined,
        observations: parsed.observations
          .filter((item) => item && typeof item.otaId === "string" && typeof item.month === "string" && typeof item.status === "string")
          .slice(0, 500)
          .map((item) => ({
            ...item,
            quotes: Array.isArray(item.quotes)
              ? item.quotes.filter((quote) => quote && typeof quote.roomType === "string" && Number.isFinite(Number(quote.total))).slice(0, 20)
              : [],
          })),
      };
      const merged = mergeBrowserPilotResults(browserPilotResult, cleaned);
      setBrowserPilotResult(merged);
      window.localStorage.setItem(`velora-browser-pilot:${cleaned.propertyId}`, JSON.stringify(merged));
      applyPilotEvidence(cleaned);
      const detectedPilotRates = pilotDetectedRateQuotes(cleaned);
      const verifiedPilotRates = detectedPilotRates.filter((quote) => quote.pilotVerified !== false).length;
      window.alert(`${cleaned.observations.length} verifiche importate · ${detectedPilotRates.length} prezzi/tariffe rilevati · ${verifiedPilotRates} validati.`);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Impossibile leggere il file del pilota.");
    }
  }

  function applyPilotEvidence(result: BrowserPilotResult) {
    // Leonardo: importa automaticamente la verifica del booking engine
    // nella stessa sezione che prima richiedeva "Usa questo riscontro".
    if (result.bookingEngine && (result.agentId==="official_site" ||
        (result.bookingEngine.status!=="skipped_pricing_test" && !!result.bookingEngine.url))) {
      const engine = result.bookingEngine;
      const resolved = engine.url ? providerFromBookingUrl(engine.url) : null;
      const provider = engine.provider || resolved?.provider || "";
      const status = engine.status==="ota_redirect" ? "missing" :
        provider ? "present" :
        engine.status === "provider_unknown" || engine.status === "request_only" ? "partial" : "unverified";
      updateAnswer("audit-booking-engine", { auditStatus: status });
      updateAnswer("audit-booking-engine-provider", { note: provider });
      updateAnswer("audit-booking-engine-url", { note: engine.url || "" });
      updateAnswer("audit-booking-engine-mode", { note: engine.mode || "" });
      updateAnswer("audit-booking-engine-evidence", { note: engine.evidence || "Percorso non verificato." });
    }
    const automaticPilotQuotes = pilotDetectedRateQuotes(result);
    // Replace previous automatic quotes for retested OTA/date even when all newly
    // observed quotes were rejected due to a different property identity.
    const retested=new Set((result.observations||[]).map(obs=>obs.otaId+"|"+obs.checkin));
    if(retested.size) {
      setRateQuotes(previous=>mergePilotRateQuotes(
        previous.filter(row=>row.origin!=="pilot" || !retested.has(row.otaId+"|"+row.stayDate)),
        automaticPilotQuotes
      ));
    }
    if(automaticPilotQuotes.length) {
      setSelectedRateCohort(current=>current || rateCohortKey(automaticPilotQuotes[0]));
    }
    const automaticBookingCount = automaticPilotQuotes.filter((quote) => quote.otaId === "booking").length;
    const automaticCounts = Object.fromEntries(PILOT_TARIFF_OTA_IDS.filter((otaId)=>otaId!=="booking").map((otaId) => [otaId, automaticPilotQuotes.filter((quote) => quote.otaId === otaId).length]));

    const otaLabels: Record<string,string> = PILOT_OTA_LABELS;

    Object.entries(result.discoveredSources || {}).forEach(([otaId, discovery]) => {
      if (!otaLabels[otaId] || !discovery) return;
      const answerId = `audit-ota-${otaId}`;
      const rejected=(result.observations||[]).filter(obs=>obs.otaId===otaId)
        .map(obs=>pilotWrongListingReason(result,obs)).filter(Boolean);
      const hasMatchingObservation=(result.observations||[]).some(obs=>obs.otaId===otaId &&
        !pilotWrongListingReason(result,obs) &&
        (obs.quotes||[]).some(q=>q.verified));
      if(rejected.length&&!hasMatchingObservation){
        updateAnswer(answerId,{
          auditStatus:"unverified",
          note:"ANNUNCIO ESTRANEO SCARTATO · non appartiene a "+result.propertyName+"\n"+
            rejected.slice(0,3).join("\n")+"\n"+
            "Prezzi e identità esclusi dal confronto. La presenza reale della struttura su "+otaLabels[otaId]+" resta da verificare."
        });
        return;
      }
      if ((discovery.presenceDetected || discovery.candidateUrl || discovery.status === "existing_unverified") && !(discovery.status === "found" && discovery.url)) {
        updateAnswer(answerId, {
          auditStatus: "partial",
          note:
            "Esito: PAGINA OTA RILEVATA · identità da confermare\n" +
            "Riscontro osservato: Velora ha trovato una pagina/scheda " + otaLabels[otaId] + " e ne conserva l'URL.\n" +
            "La presenza non viene più trasformata in assenza solo perché il portale limita la verifica automatica.\n" +
            "Fonte candidata: " + (discovery.candidateUrl || discovery.url || "URL non disponibile") + "\n" +
            "Limite: gli eventuali prezzi letti restano visibili come da verificare e non entrano nel delta.\n" +
            "Dettaglio tecnico: " + (discovery.evidence || discovery.status),
        });
        return;
      }
      if (discovery.status === "found" && discovery.url) {
        updateAnswer(answerId, {
          auditStatus: "present",
          note:
            "Esito: Presente\n" +
            `Riscontro osservato: Velora ha individuato una scheda ${otaLabels[otaId]} attribuibile alla struttura.\n` +
            "Motivo dell'esito: la ricerca master e/o la ricerca mirata hanno prodotto un candidato verificato sulla pagina reale.\n" +
            "Scheda rilevata: " + (discovery.title || "titolo non disponibile") + "\n" +
            "Fonte: " + discovery.url + "\n" +
            "Dettaglio tecnico: " + (discovery.evidence || "nessun dettaglio aggiuntivo"),
        });
      } else if (discovery.status !== "existing") {
        updateAnswer(answerId, {
          auditStatus: "unverified",
          note:
            "Esito: Da verificare\n" +
            `Riscontro osservato: la ricerca automatica ${otaLabels[otaId]} non ha prodotto una scheda attribuibile con sufficiente certezza.\n` +
            "Motivo dell'esito: " + (discovery.evidence || discovery.status) + "\n" +
            `Questo non prova che la struttura sia assente da ${otaLabels[otaId]}.`,
        });
      }
    });

    Object.entries(result.otaProfiles || {}).forEach(([otaId, profile]) => {
      if (!otaLabels[otaId] || !profile || profile.status !== "sampled") return;
      const observations=(result.observations||[]).filter(obs=>obs.otaId===otaId);
      if(observations.some(obs=>pilotWrongListingReason(result,obs)) &&
         !observations.some(obs=>!pilotWrongListingReason(result,obs) &&
           (obs.quotes||[]).some(quote=>quote.verified)))return;
      const rating = Number.isFinite(profile.rating) && Number.isFinite(profile.ratingScale)
        ? `${Number(profile.rating).toFixed(1)}/${Number(profile.ratingScale).toFixed(0)}`
        : "n.d.";
      const reviewCount = profile.reviewCount ? String(profile.reviewCount) : "n.d.";
      const recommendation = Number.isFinite(profile.recommendationRate)
        ? `${Number(profile.recommendationRate).toFixed(1)}%`
        : "n.d.";
      const priceText = (profile.visiblePrices || []).length
        ? (profile.visiblePrices || []).slice(0, 4).map((item) => `€${Number(item.amount).toFixed(2)}`).join(", ")
        : "nessun prezzo EUR leggibile con certezza";
      const commercialHosts = (profile.commercialHosts || []).length
        ? (profile.commercialHosts || []).slice(0, 8).join(", ")
        : "nessun partner commerciale riconosciuto nel campione";
      updateAnswer(`audit-ota-${otaId}`, {
        auditStatus: "present",
        note:
          "Esito: Presente\n" +
          `Profilo pubblico ${otaLabels[otaId]} letto direttamente da Velora.\n` +
          "Scheda: " + (profile.title || "titolo non disponibile") + "\n" +
          "Rating: " + rating + " · recensioni: " + reviewCount + " · raccomandazione: " + recommendation + "\n" +
          "Prezzi visibili non attribuiti a camera/piano: " + priceText + "\n" +
          "Link commerciali rilevati: " + commercialHosts + "\n" +
          "Fonte: " + (profile.url || "n.d.") + "\n" +
          "Dettaglio tecnico: " + (profile.evidence || "nessun dettaglio aggiuntivo") +
          "\nLimite: questi dati descrivono la scheda/metasearch e non entrano nel delta tariffario finché camera, date e condizioni non sono comparabili.",
      });
    });

    const bookingObs = result.observations.filter((item) => item.otaId === "booking");
    if (bookingObs.length) {
      const withQuotes = bookingObs.filter((item) => Array.isArray(item.quotes) && item.quotes.length);
      const verifiedCandidates = withQuotes.flatMap((item) => (item.quotes || []).filter((quote) => quote.verified));
      const noRate = bookingObs.filter((item) => item.status === "no_public_rate").length;
      const evidence =
        "Campionamento futuro Booking.com: " + bookingObs.length + " date/mese controllati. " +
        "Righe camera/prezzo rilevate in " + withQuotes.length + " controlli; candidati con riferimento esplicito a totale/soggiorno: " +
        verifiedCandidates.length + "; date con nessuna tariffa pubblica esplicitamente rilevata: " + noRate + ".";
      updateAnswer("audit-policy-booking", {
        note:
          evidence +
          "\nTariffe Booking validate importate automaticamente nella tabella economica: " + automaticBookingCount + ". " +
          "Il delta con altre OTA resta separato finché tasse, condizioni e identità della stessa unità fisica non sono confermate.",
      });
    }

    for (const otaId of ["agoda", "airbnb", "vrbo", "expedia", "hotels", "travelocity", "trip", "priceline"] as const) {
      const observations = result.observations.filter((item) => item.otaId === otaId);
      if (!observations.length) continue;
      const withQuotes = observations.filter((item) => Array.isArray(item.quotes) && item.quotes.length);
      const verifiedCandidates = withQuotes.flatMap((item) => (item.quotes || []).filter((quote) => quote.verified));
      const selectedCandidates = withQuotes.flatMap((item) => (item.quotes || []).filter((quote) => quote.comparisonSelected !== false));
      const diagnostics = observations.slice(-6).map((item) => {
        const quotes = item.quotes || [];
        const selected = quotes.filter((quote) => quote.comparisonSelected !== false);
        const sameRoom = selected.filter((quote) => quote.roomMatchStatus === "same-room").length;
        const differentRoom = selected.filter((quote) => quote.roomMatchStatus === "different-room-fallback").length;
        const roomNote = sameRoom
          ? ` · stessa camera Booking: ${sameRoom} riga/e`
          : differentRoom
            ? " · ATTENZIONE: solo camera diversa dalla reference Booking"
            : "";
        return [
          `${item.checkin} → ${item.checkout}: ${pilotCoverageSummary(result, item.month, otaId) || item.status}${roomNote}`,
          item.evidence ? `Motivo: ${item.evidence}` : "",
          item.finalUrl ? `Pagina finale visitata: ${item.finalUrl}` : "",
        ].filter(Boolean).join("\n");
      }).join("\n\n");
      updateAnswer(`audit-policy-${otaId}`, {
        note:
          "Campionamento futuro " + otaLabels[otaId] + ": " + observations.length + " data/e controllate. " +
          "Controlli con almeno un prezzo letto: " + withQuotes.length + "; righe prezzo validate: " +
          verifiedCandidates.length + "; righe selezionate rispetto alla camera reference Booking: " + selectedCandidates.length + ".\n" +
          "Tariffe " + otaLabels[otaId] + " importate nella tabella economica: " + (automaticCounts[otaId] || 0) + ".\n\n" +
          diagnostics +
          "\n\nRegola confronto: Velora usa la stessa camera reference Booking quando disponibile. Una camera diversa viene riportata solo come alternativa segnalata e non produce delta.",
      });
    }

    const reputation = result.reputation;
    if (reputation?.status === "sampled") {
      const formatTheme = (entry: BrowserPilotReviewTheme, kind: "forza" | "criticita") => {
        const phrases = (entry.phrases || []).slice(0, 4).map((value) => "“" + value + "”").join(" · ");
        const examples = (entry.examples || []).slice(0, 2).map((value) => "“" + value + "”").join(" · ");
        const lead = entry.theme + " — " + entry.count + " recensioni" + (entry.weight ? " · ricorrenza " + entry.weight : "");
        return [
          lead,
          phrases ? "Espressioni rilevate: " + phrases : "",
          examples ? "Esempi dal campione: " + examples : "",
          kind === "criticita" && entry.action ? "Azione: " + entry.action : "",
        ].filter(Boolean).join("\n");
      };

      const recurringStrengths = (reputation.strengths || []).map((entry) => formatTheme(entry, "forza")).join("\n\n");
      const positiveSignals = (reputation.positiveSignals || []).map((entry) => {
        const examples=(entry.examples||[]).slice(0,1).map(value=>"“"+value+"”").join(" · ");
        return [
          entry.theme+" — riscontro positivo in 1 recensione (NON ricorrente)",
          examples?"Esempio nel campione: "+examples:"",
        ].filter(Boolean).join("\n");
      }).join("\n\n");
      const strengths = [
        recurringStrengths ? "PUNTI DI FORZA RICORRENTI:\n"+recurringStrengths : "",
        positiveSignals ? "SEGNALI POSITIVI ISOLATI (da verificare su campione più ampio):\n"+positiveSignals : "",
      ].filter(Boolean).join("\n\n");
      const weaknesses = (reputation.weaknesses || []).map((entry) => formatTheme(entry, "criticita")).join("\n\n");

      const isolated = (reputation.isolatedSignals || []).map((entry) => {
        const phrases = (entry.phrases || []).slice(0, 3).map((value) => "“" + value + "”").join(" · ");
        const examples = (entry.examples || []).slice(0, 1).map((value) => "“" + value + "”").join(" · ");
        return [
          entry.theme + " — 1 segnalazione isolata",
          phrases ? "Espressione: " + phrases : "",
          examples ? "Esempio: " + examples : "",
        ].filter(Boolean).join("\n");
      }).join("\n\n");

      const actions = (reputation.weaknesses || []).map((entry) =>
        entry.theme + ": " + (entry.action || "Approfondire il tema e definire un intervento misurabile.")
      ).join("\n");

      const recurringThemes = (reputation.recurringThemes || []).map((entry) => {
        const phrases = (entry.phrases || []).slice(0, 4).map((value) => "“" + value + "”").join(" · ");
        return [
          entry.theme + " — " + (entry.sentiment === "negativo" ? "NEGATIVO" : "POSITIVO") + " · " + entry.count + " recensioni",
          phrases ? "Espressioni: " + phrases : "",
        ].filter(Boolean).join("\n");
      }).join("\n\n");

      updateAnswer("audit-google-strengths", { note: strengths || "Nessun punto di forza classificabile nel campione effettivamente letto. Copertura: "+(reputation.sampleSize||0)+"/"+(reputation.reviewCount??"n.d.")+". Non significa assenza di recensioni positive." });
      updateAnswer("audit-google-weaknesses", { note: weaknesses || "Nessuna criticità ricorrente classificata nel campione disponibile." });
      updateAnswer("audit-google-isolated", { note: isolated || "Nessuna segnalazione isolata significativa nel campione disponibile." });
      updateAnswer("audit-google-keywords", { note: recurringThemes || "Nessun tema ripetuto in almeno due recensioni del campione." });
      updateAnswer("audit-google-actions", { note: actions || "Nessuna azione prioritaria derivata da criticità ricorrenti nel campione." });
    }

    if (reputation?.status && reputation.status !== "sampled" && reputation.status !== "skipped_pricing_test") {
      const reason = reputation.evidence || "La fonte non ha restituito un campione di recensioni verificabile.";
      const note = "Analisi recensioni non completata (" + reputation.status + "). Motivo: " + reason + " Nessun tema inventato.";
      for (const answerId of ["audit-google-strengths","audit-google-weaknesses","audit-google-isolated","audit-google-keywords","audit-google-actions"]) {
        updateAnswer(answerId,{note});
      }
    }

    const photo = result.photoAudit;
    if (photo?.status === "sampled") {
      const categories = Object.entries(photo.categoryCounts || {})
        .map(([name, count]) => name + ": " + count).join(" · ");
      const note = [
        photo.evidence || "",
        (photo.strengths || []).length ? "Punti di forza: " + (photo.strengths || []).join(" ") : "",
        (photo.gaps || []).length ? "Gap: " + (photo.gaps || []).join(" ") : "",
        categories ? "Copertura categorie: " + categories + "." : "",
        (photo.actions || []).length ? "Azioni: " + (photo.actions || []).join(" ") : "",
      ].filter(Boolean).join("\n");
      updateAnswer("audit-photo-score", {
        current: Number(photo.score || 0),
        note,
      });
    }
    if (photo?.status && photo.status !== "sampled" && photo.status !== "skipped_pricing_test") {
      updateAnswer("audit-photo-score",{
        note:"Audit fotografico non completato (" + photo.status + "). Motivo: " +
          (photo.evidence || "Nessun campione fotografico pubblico verificabile.") +
          " Nessun punteggio attribuito automaticamente.",
      });
    }
  }




  async function manageFirefoxTest(action:"start"|"finish") {
    if(firefoxTestBusy) return;
    setFirefoxTestBusy(true);
    try{
      const token=await connectLocalAgent(false);
      if(!token) throw new Error("Avvia prima l'agente Velora Windows.");
      const response=await fetch(localAgentUrl("/api/portal-firefox/"+action),{
        method:"POST",mode:"cors",
        headers:{"Content-Type":"application/json","X-Velora-Local-Token":token},
        body:JSON.stringify({})
      });
      const result=await response.json() as {error?:string;firefoxTest?:{state:string;result?:string;message:string}};
      if(!response.ok) throw new Error(result.error||"Impossibile eseguire il test Firefox.");
      setFirefoxTest(result.firefoxTest||null);
      setPortalSessionMessage(action==="start"
        ?"Firefox TEST avviato: si aprirà una finestra dedicata. Il test non esegue scraping e non modifica il profilo Chrome."
        :"Chiusura del test Firefox richiesta. Il risultato resta indicato nella scheda Ercole.");
    }catch(error){
      setPortalSessionMessage(error instanceof Error?error.message:"Errore durante il test Firefox.");
    }finally{
      setFirefoxTestBusy(false);
    }
  }

  async function startPortalAccountCheck(portalId:LoginPortalId) {
    if(portalSessionBusy) return;
    setPortalSessionBusy(portalId);
    try{
      const token=await connectLocalAgent(false);
      if(!token) throw new Error("Avvia prima l'agente Windows di Velora.");
      const response=await fetch(localAgentUrl("/api/portal-auth/start"),{
        method:"POST",mode:"cors",
        headers:{"Content-Type":"application/json","X-Velora-Local-Token":token},
        body:JSON.stringify({portalId})
      });
      const result=await response.json() as {error?:string;session?:PortalSessionState};
      if(!response.ok) throw new Error(result.error||"Impossibile verificare l'accesso.");
      setPortalSessions(old=>({...old,[portalId]:result.session||{}}));
      setPortalSessionMessage("Apro "+veloraAgentName(portalId)+" per verificare l'account, senza avviare lo scraping. Inserisci l'eventuale codice nel Chrome dedicato e poi premi «Riprendi».");
    }catch(error){
      setPortalSessionMessage(error instanceof Error?error.message:"Impossibile avviare la verifica del login.");
    }finally{setPortalSessionBusy(null);}
  }

  async function resumeAgentLogin(portalId: LoginPortalId) {
    if(portalSessionBusy) return;
    setPortalSessionBusy(portalId);
    try {
      const token=await connectLocalAgent(false);
      if(!token) throw new Error("Agente Velora Windows non collegato.");
      const response=await fetch(localAgentUrl("/api/portal-auth/resume"),{
        method:"POST",mode:"cors",
        headers:{"Content-Type":"application/json","X-Velora-Local-Token":token},
        body:JSON.stringify({portalId})
      });
      const result=await response.json() as {error?:string;session?:PortalSessionState};
      if(!response.ok) throw new Error(result.error||"Impossibile riprendere la scansione.");
      setPortalSessions(old=>({...old,[portalId]:result.session||{}}));
      setPortalSessionMessage(veloraAgentName(portalId)+": conferma ricevuta. Verifico il login nel browser, poi riprendo automaticamente la scansione.");
    }catch(error){
      setPortalSessionMessage(error instanceof Error?error.message:"Errore ripresa login.");
    }finally{setPortalSessionBusy(null);}
  }

  async function readPortalSavedAccount(portalId:LoginPortalId,token:string) {
    const response=await fetch(localAgentUrl("/api/portal-account/info"),{
      method:"POST",mode:"cors",cache:"no-store",
      headers:{"Content-Type":"application/json","X-Velora-Local-Token":token},
      body:JSON.stringify({portalId})
    });
    const result=await response.json() as {error?:string;status?:{credentialSaved:boolean;savedEmail:string}};
    if(!response.ok) throw new Error(result.error||"Verifica dell'email salvata non disponibile.");
    const status=result.status;
    if(!status || typeof status.credentialSaved!=="boolean" || typeof status.savedEmail!=="string")
      throw new Error("Risposta del Gestore credenziali incompleta: aggiorna l'agente Windows.");
    return {credentialSaved:status.credentialSaved,savedEmail:status.savedEmail};
  }

  async function refreshSavedPortalAccounts(token:string) {
    const rows=await Promise.all(LOGIN_PORTAL_IDS.map(async id=>{
      try {
        return {id,status:await readPortalSavedAccount(id,token)};
      } catch(error) {
        return {id,status:{credentialSaved:false,savedEmail:"",error:error instanceof Error?error.message:"Stato accessi non disponibile"}};
      }
    }));
    setPortalSavedAccounts(old=>{
      const next={...old};
      for(const {id,status} of rows) next[id]=status;
      return next;
    });
  }

  async function managePortalCredentials(portalId:LoginPortalId,action:"save"|"remove") {
    if(portalSessionBusy) return;
    const draft=portalCredentialDrafts[portalId]||{email:portalSavedAccounts[portalId]?.savedEmail||"",password:""};
    if(action==="save" && !draft.email.trim()){
      setPortalSessionMessage("Inserisci l’email dell’account "+veloraAgentName(portalId)+".");
      return;
    }
    setPortalSessionBusy(portalId);
    try{
      const token=await connectLocalAgent(false);
      if(!token) throw new Error("Prima collega l’agente Velora su Windows.");
      const response=await fetch(localAgentUrl("/api/portal-account/"+action),{
        method:"POST",mode:"cors",
        headers:{"Content-Type":"application/json","X-Velora-Local-Token":token},
        body:JSON.stringify({portalId,...(action==="save"?{email:draft.email.trim(),password:draft.password}:{})})
      });
      const result=await response.json() as {error?:string;status?:{credentialSaved:boolean;savedEmail?:string;profileSaved:boolean}};
      if(!response.ok) throw new Error(result.error||"Operazione Gestore credenziali Windows non riuscita.");
      // A 200 from /save is insufficient: verify the value can be read back
      // from Windows Credential Manager before showing any success state.
      const actual=await readPortalSavedAccount(portalId,token);
      if(action==="save" && (!actual.credentialSaved || actual.savedEmail!==draft.email.trim()))
        throw new Error("Email non confermata sul PC: premi Rileggi accessi e verifica il salvataggio.");
      if(action==="remove" && actual.credentialSaved)
        throw new Error("La rimozione non è stata confermata dal Gestore credenziali Windows.");
      setPortalSavedAccounts(old=>({...old,[portalId]:actual}));
      setPortalCredentialDrafts(old=>({...old,[portalId]:{email:actual.savedEmail,password:""}}));
      setPortalCredentialEditing(null);
      setPortalSessionMessage(action==="save"
        ?"Email verificata nel Gestore credenziali Windows per "+veloraAgentName(portalId)+". Ora premi «Accedi e verifica» prima di ▶ Account."
        :"Email rimossa dal PC per "+veloraAgentName(portalId)+". Eventuali profili Chrome separati restano conservati.");
      await refreshPortalSessions();
    }catch(error){
      setPortalSessionMessage(error instanceof Error?error.message:"Errore gestione credenziali.");
    }finally{setPortalSessionBusy(null);}
  }

  async function refreshPortalSessions() {
    try {
      const response=await fetch(localAgentUrl("/api/portal-session/status"), {mode:"cors",cache:"no-store"});
      if (!response.ok) throw new Error("Aggiorna l'agente Windows per abilitare le sessioni dedicate.");
      const data=await response.json() as {sessions?:Record<string,PortalSessionState>};
      setPortalSessions(data.sessions||{});
      if(localPilotToken) await refreshSavedPortalAccounts(localPilotToken);
    }catch(error){
      setPortalSessionMessage(error instanceof Error?error.message:"Stato sessioni non disponibile.");
    }
  }

  async function managePortalSession(portalId: LoginPortalId | "reviews", action: "start" | "finish") {
    if (portalSessionBusy) return;
    setPortalSessionBusy(portalId);
    try{
      const token=await connectLocalAgent(false);
      if(!token) throw new Error("Avvia l'agente Windows prima di aprire l'accesso.");
      const response=await fetch(localAgentUrl("/api/portal-session/"+action),{
        method:"POST",mode:"cors",
        headers:{"Content-Type":"application/json","X-Velora-Local-Token":token},
        body:JSON.stringify({portalId})
      });
      const result=await response.json() as {error?:string;session?:PortalSessionState};
      if(!response.ok) throw new Error(result.error||"Impossibile gestire la sessione.");
      setPortalSessions((old)=>({...old,[portalId]:result.session||{}}));
      setPortalSessionMessage(action==="start"
        ?"Si apre il Chrome dedicato a "+veloraAgentName(portalId)+". Accedi personalmente e naviga nel sito, poi premi «Chiudi e conserva». Nessuna password viene letta da Velora."
        :"Chiusura di "+veloraAgentName(portalId)+" richiesta. Il profilo Chrome rimane sul PC; l'accesso non è verificato automaticamente.");
      void refreshPortalSessions();
    }catch(error){
      setPortalSessionMessage(error instanceof Error?error.message:"Errore sessione OTA.");
    }finally{
      setPortalSessionBusy(null);
    }
  }

  async function openPortalListing(portalId: LoginPortalId) {
    const source=(activeAuditData.sources as unknown as Record<string,{url?:string}> | undefined)?.[portalId];
    const url=source?.url||"";
    if(!url){
      setPortalSessionMessage("Manca il link ufficiale verificato della scheda "+veloraAgentName(portalId)+". Cercala manualmente nel Chrome dedicato.");
      return;
    }
    setPortalSessionBusy(portalId);
    try{
      const token=await connectLocalAgent(false);
      if(!token) throw new Error("L'agente Windows non è collegato.");
      const response=await fetch(localAgentUrl("/api/portal-session/navigate"),{
        method:"POST",mode:"cors",
        headers:{"Content-Type":"application/json","X-Velora-Local-Token":token},
        body:JSON.stringify({portalId,url})
      });
      const body=await response.json() as {error?:string};
      if(!response.ok) throw new Error(body.error||"Impossibile aprire la scheda nel browser dedicato.");
      setPortalSessionMessage("Scheda richiesta a "+veloraAgentName(portalId)+". Verifica manualmente l'identità prima di utilizzare qualsiasi tariffa.");
    }catch(error){
      setPortalSessionMessage(error instanceof Error?error.message:"Apertura scheda non riuscita.");
    }finally{setPortalSessionBusy(null);}
  }

  async function requireSpecialistAccountProfiles(ids: SpecialistAgentId[]): Promise<void> {
    const required=ids.filter((id): id is LoginPortalId =>
      LOGIN_PORTAL_IDS.includes(id as LoginPortalId));
    if (!required.length) return;
    const response=await fetch(localAgentUrl("/api/portal-session/status"),{
      mode:"cors",cache:"no-store"
    });
    if (!response.ok) throw new Error(
      "Impossibile verificare gli accessi Expedia, Vrbo e Holidu. " +
      "Aggiorna e riavvia l'agente Windows."
    );
    const data=await response.json() as {sessions?:Record<string,PortalSessionState>};
    const sessions=data.sessions||{};
    setPortalSessions(sessions);
    const open=required.filter(id=>["open","queued","awaiting_user","authenticating"].includes(sessions[id]?.state||""));
    if (open.length) throw new Error(
      "Avvio non eseguito: chiudi e conserva prima il browser dedicato di " +
      open.map(veloraAgentName).join(", ")+"."
    );
    const missing=required.filter(id=>!sessions[id]?.profileSaved && !sessions[id]?.credentialSaved);
    if (missing.length) throw new Error(
      "Avvio non eseguito: account da configurare per " +
      missing.map(veloraAgentName).join(", ") +
      ". Salva l’email in «Configura credenziali» (password vuota per i codici), " +
      "poi premi «Accedi e verifica». Nessun timer avviato."
    );
    const unchecked=required.filter(id=>sessions[id]?.state!=="ready");
    if(unchecked.length) throw new Error(
      "Login non ancora verificato per "+unchecked.map(veloraAgentName).join(", ")+
      ". Premi «Accedi e verifica», completa l’eventuale codice sul sito e premi «Riprendi»."
    );
  }

  async function loadLeonardoTechnicalLog() {
    try {
      const token=await connectLocalAgent(false);
      if(!token) throw new Error("Collega l'agente Windows per leggere il log di Leonardo.");
      const response=await fetch(localAgentUrl("/api/agents/result?propertyId="+
        encodeURIComponent(activeAuditData.id)+"&agentId=official_site"),{mode:"cors",cache:"no-store"});
      const value=await response.json() as BrowserPilotResult & {error?:string};
      if(!response.ok) throw new Error(value.error||"Nessun risultato Leonardo salvato sul PC.");
      if(value.propertyId!==activeAuditData.id)throw new Error("La diagnostica appartiene a un'altra struttura.");
      setLeonardoDiagnostic(formatLeonardoTechnicalLog(value));
    }catch(error){
      setLeonardoDiagnostic(error instanceof Error?error.message:"Log Leonardo non disponibile.");
    }
  }

  async function checkVaneformAccount(){
    setVaneformChecking(true);
    try {
      const token=await connectLocalAgent(false);
      if(!token)throw new Error("Collega l'agente Windows per verificare Vaneform.");
      const response=await fetch(localAgentUrl("/api/traffic/account"),{mode:"cors",cache:"no-store"});
      const info=await response.json() as {status:string;note?:string;plan?:string;creditsRemaining?:number|null;error?:string};
      if(!response.ok)throw new Error(info.error||"Controllo Vaneform non riuscito.");
      setVaneformCheck(info);
    }catch(error){
      setVaneformCheck({status:"unavailable",note:error instanceof Error?error.message:"Impossibile verificare Vaneform."});
    }finally{setVaneformChecking(false);}
  }

  async function refreshOnlySiteTraffic(){
    setTrafficRefreshing(true);
    setTrafficRefreshSuccess(false);
    setTrafficRefreshMessage("Connessione all'agente Windows e richiesta dei dati Vaneform in corso...");
    try {
      const token=await connectLocalAgent(false);
      if(!token)throw new Error("Collega l'agente Windows per aggiornare le visite.");
      const response=await fetch(localAgentUrl("/api/traffic/refresh"),{
        method:"POST",mode:"cors",cache:"no-store",
        headers:{"Content-Type":"application/json","X-Velora-Local-Token":token},
        body:JSON.stringify({
          propertyId:activeAuditData.id,
          propertyData:{
            id:activeAuditData.id,
            name:activeAuditData.name,
            website:activeStructure?.website || activeAuditData.website || "",
          },
        }),
      });
      const payload=await response.json().catch(()=>({error:
        "Risposta locale non disponibile: aggiorna e riavvia l'agente Windows."})) as {
        propertyId?:string;siteTraffic?:BrowserPilotResult["siteTraffic"];error?:string;
      };
      if(!response.ok || payload.propertyId!==activeAuditData.id || !payload.siteTraffic)
        throw new Error(payload.error||"Risposta Vaneform non valida.");
      const siteTraffic=payload.siteTraffic;
      setTrafficLatest({propertyId:activeAuditData.id,siteTraffic});
      setBrowserPilotResult(previous=>{
        if(!previous||previous.propertyId!==activeAuditData.id)return previous;
        return {...previous,siteTraffic};
      });
      const count=siteTraffic.monthlyVisits?.length||0;
      const countSources=Object.keys(siteTraffic.sourcesPct||{}).length;
      const label=siteTraffic.status==="estimated"
        ? "Dati aggiornati per "+(siteTraffic.domain||"il dominio")+
          ": "+count+" mesi disponibili, "+countSources+" sorgenti di traffico. "+
          (count<12?"Totale annuale NON calcolabile se mancano mesi. ":"")+
          (siteTraffic.note||"")
        : "Verifica conclusa: "+(siteTraffic.note||"il provider non ha restituito visite.");
      setTrafficRefreshSuccess(true);
      setTrafficRefreshMessage(label);
    }catch(error){
      setTrafficRefreshSuccess(false);
      setTrafficRefreshMessage("Aggiornamento non eseguito: "+
        (error instanceof Error?error.message:"impossibile comunicare con Vaneform.")+
        " · Non serve ripetere Leonardo.");
    }finally{setTrafficRefreshing(false);}
  }

  async function refreshSpecialistStatuses() {
    try {
      const response = await fetch(localAgentUrl("/api/agents/status?propertyId=" + encodeURIComponent(activeAuditData.id)), { mode:"cors", cache:"no-store" });
      if (!response.ok) throw new Error("Rete agenti non disponibile: aggiorna l'agente Windows alla v125.");
      const data = await response.json() as {agents?: Record<string,SpecialistAgentState>};
      setSpecialistStatuses(data.agents || {});
    } catch (error) {
      setSpecialistMessage(error instanceof Error ? error.message : "Impossibile leggere lo stato degli agenti.");
    }
  }

  async function startSpecialistAgent(agentId: SpecialistAgentId, trackProgress = true, sessionMode: "public" | "account" = "public", onAccepted?: () => void) {
    let selectedSessionMode: "public" | "account" = ["expedia","vrbo","holidu"].includes(agentId) ? "account" : sessionMode;
    if (specialistBusy[agentId]) return;
    const propertyId = activeAuditData.id;
    setSpecialistBusy((old) => ({...old,[agentId]:true}));
    setSpecialistChecks(null);
    setSpecialistMessage("Verifica servizio Windows per "+veloraAgentName(agentId)+".");
    let accepted = false;
    try {
      const token = await connectLocalAgent(false);
      if (!token) throw new Error("Avvia prima l'agente Velora sul PC.");
      if(agentId==="official_site"){
        const engineResponse=await fetch(localAgentUrl("/api/pilot/config"),{
          mode:"cors",cache:"no-store"
        });
        if(!engineResponse.ok) throw new Error("Impossibile leggere la versione reale di Leonardo Windows.");
        const actual=await engineResponse.json() as {leonardoBuild?:string};
        if(actual.leonardoBuild!==EXPECTED_LEONARDO_BUILD) {
          throw new Error("Leonardo Windows non aggiornato: codice in esecuzione "+
            (actual.leonardoBuild||"sconosciuto")+
            ", richiesto "+EXPECTED_LEONARDO_BUILD+
            ". Chiudi tutte le finestre dell'agente, esegui AGGIORNA_VELORA_COMPLETO.bat nella cartella avviata e riapri AVVIA_AGENTE_VELORA.bat.");
        }
      }
      await requireSpecialistAccountProfiles([agentId]);
      if(agentId==="reviews"){
        const response=await fetch(localAgentUrl("/api/portal-session/status"),{mode:"cors",cache:"no-store"});
        if(!response.ok) throw new Error("Impossibile verificare il profilo Google di Ipazia.");
        const data=await response.json() as {sessions?:Record<string,PortalSessionState>};
        const sessions=data.sessions||{};
        setPortalSessions(sessions);
        const google=sessions.reviews;
        if(["queued","open","authenticating","awaiting_user"].includes(google?.state||"")){
          throw new Error("Chiudi e conserva il Chrome di Ipazia prima della scansione.");
        }
        if(google?.profileSaved) selectedSessionMode="account";
      }
      const readiness = await fetch(localAgentUrl("/api/agents/config"),{mode:"cors",cache:"no-store"});
      if (!readiness.ok) {
        const detail = await readiness.json().catch(()=>({})) as {error?:string};
        throw new Error(detail.error || "Rete dei 12 agenti non disponibile. Aggiorna e riavvia l'agente Windows.");
      }
      const network = await readiness.json() as {agents?:Record<string,unknown>;reviewer?:{name?:string}};
      if (Object.keys(network.agents||{}).length!==12 || network.reviewer?.name!=="Giove") {
        throw new Error("Rete incompleta: attesi 12 agenti e Giove. Aggiorna l'agente Windows.");
      }
      setSpecialistMessage("Avvio "+veloraAgentName(agentId)+" · "+(selectedSessionMode==="account"?"profilo Chrome registrato (login da verificare)":"navigazione pubblica")+" · cartella risultati indipendente.");
      const started = await fetch(localAgentUrl("/api/agents/start"), {
        method:"POST",mode:"cors",
        headers:{"Content-Type":"application/json","X-Velora-Local-Token":token},
        body:JSON.stringify({
          agentId,propertyId,months:localPilotPeriod==="custom"?1:localPilotPeriod,
          customPeriod:localPilotPeriod==="custom"?{
            start:customPilotStart,end:customPilotEnd,nights:customPilotNights,
            adults:customPilotAdults,frequency:customPilotFrequency
          }:undefined,
          ghost:localPilotGhost,assisted:false,sessionMode:selectedSessionMode,
          propertyData:{
            id:activeAuditData.id,name:activeAuditData.name,city:activeAuditData.city,
            province:activeAuditData.province,rooms:activeAuditData.rooms,
            website:activeAuditData.website,sources:activeAuditData.sources
          }
        })
      });
      if (!started.ok) {
        const detail=await started.json() as {error?:string};
        throw new Error(detail.error || "Impossibile avviare lo specialista.");
      }
      accepted = true;
      // Registra il consulente autenticato SOLO dopo l'accettazione reale
      // dell'avvio dello scraping. Il lettore successivo non sostituisce
      // automaticamente il responsabile della scansione.
      if (consultantName.trim()) {
        try {
          window.localStorage.setItem("velora-scraping-operator:" + propertyId,
            JSON.stringify({name:consultantName.trim(), recordedAt:new Date().toISOString()}));
        } catch { /* Non impedire lo scraping se il browser blocca lo storage. */ }
      }
      setSpecialistLaunchErrors(previous=>{
        const next={...previous};
        delete next[agentId];
        return next;
      });
      onAccepted?.();
      setSpecialistStatuses((old)=>({...old,[agentId]:{state:"running"}}));
      if (trackProgress) {
        const startedAt=Date.now();
        setAgentRunIds([agentId]);
        setAgentRunStartedAt(startedAt);
        setAgentRunFinishedAt(null);
        setAgentRunClock(startedAt);
      }
      for(let attempt=0;attempt<2400;attempt++){
        await new Promise((resolve)=>window.setTimeout(resolve,3000));
        const response=await fetch(localAgentUrl("/api/agents/status?propertyId="+encodeURIComponent(propertyId)),{mode:"cors",cache:"no-store"});
        if(!response.ok) throw new Error("Stato degli agenti non disponibile.");
        const status=await response.json() as {agents?:Record<string,SpecialistAgentState>};
        setSpecialistStatuses(status.agents||{});
        const entry=status.agents?.[agentId];
        if(entry?.state==="failed") throw new Error(entry.error || "Agente interrotto.");
        if(entry?.state==="completed"){
          setSpecialistMessage(veloraAgentName(agentId)+" ha terminato la navigazione. Verifico se la ricerca commerciale è stata realmente eseguita.");
          if(SPECIALIST_AGENTS.some((item)=>item.id===agentId)){
            const resultResponse=await fetch(localAgentUrl("/api/agents/result?propertyId="+encodeURIComponent(propertyId)+"&agentId="+agentId),{mode:"cors",cache:"no-store"});
            if(resultResponse.ok && window.localStorage.getItem(ACTIVE_STRUCTURE_KEY)===propertyId){
              const partial=await resultResponse.json() as BrowserPilotResult;
              if(agentId==="reviews" || agentId==="official_site"){
                const specialistPartial:BrowserPilotResult={
                  ...partial,propertyId,schema:"velora-browser-audit-pilot-v1",
                  observations:[],
                };
                setBrowserPilotResult(previous=>{
                  const sameProperty=previous?.propertyId===propertyId;
                  const combined:BrowserPilotResult={
                    ...(sameProperty?previous:specialistPartial),
                    propertyId,schema:"velora-browser-audit-pilot-v1",
                    propertyName:sameProperty?previous.propertyName:(specialistPartial.propertyName||activeAuditData.name),
                    createdAt:sameProperty?previous.createdAt:(specialistPartial.createdAt||new Date().toISOString()),
                    observations:sameProperty?previous.observations:[],
                    reputation:agentId==="reviews"?(specialistPartial.reputation||{}):(sameProperty?previous.reputation:undefined),
                    bookingReputation:specialistPartial.bookingReputation||(sameProperty?previous.bookingReputation:undefined),
                    otaProfiles:{...(sameProperty?previous.otaProfiles:{}),...(specialistPartial.otaProfiles||{})},
                    photoAudit:agentId==="official_site"?(specialistPartial.photoAudit||{}):(sameProperty?previous.photoAudit:undefined),
                    bookingEngine:agentId==="official_site"?(specialistPartial.bookingEngine):(sameProperty?previous.bookingEngine:undefined),
                    directBookingVerification:agentId==="official_site"?(specialistPartial.directBookingVerification):(sameProperty?previous.directBookingVerification:undefined),
                    directCommercialAudit:agentId==="official_site"?(specialistPartial.directCommercialAudit):(sameProperty?previous.directCommercialAudit:undefined),
                    siteTraffic:agentId==="official_site"?(specialistPartial.siteTraffic):(sameProperty?previous.siteTraffic:undefined),
                    navigationAudit:agentId==="official_site"?(specialistPartial.navigationAudit):(sameProperty?previous.navigationAudit:undefined),
                  };
                  window.localStorage.setItem("velora-browser-pilot:"+propertyId,JSON.stringify(combined));
                  return combined;
                });
                applyPilotEvidence(specialistPartial);
                if(agentId==="official_site"){
                  setLeonardoDiagnostic(formatLeonardoTechnicalLog(specialistPartial));
                  const commercial=specialistPartial.directCommercialAudit;
                  setSpecialistMessage((commercial?.searchedTotal||0)>0
                    ? (commercial?.observedRoomPrices?.length
                      ? "Leonardo: " + commercial.observedRoomPrices.length +
                        " prezzi delle camere letti dopo la ricerca. Apri Audit commerciale per il dettaglio."
                      : commercial?.verifiedQuotes?.length
                        ? "Leonardo: preventivi diretti verificati. Ora è possibile confrontare le OTA."
                        : "Leonardo: ricerca inviata, ma nessun prezzo camera acquisito. Controlla il motivo.")
                    : "ATTENZIONE Leonardo: booking engine esaminato, ma nessuna ricerca date e tariffe eseguita. Apri Audit commerciale per il motivo; non considerarlo completato."); 
                }
              } else {
                setBrowserPilotResult((previous)=>{
                  const combined: BrowserPilotResult={
                    ...(previous?.propertyId===propertyId?previous:partial),
                    propertyId, schema:"velora-browser-audit-pilot-v1",
                    createdAt:previous?.propertyId===propertyId?previous.createdAt:partial.createdAt,
                    observations:[
                      ...(previous?.propertyId===propertyId?previous.observations:[]).filter((observation)=>observation.otaId!==agentId),
                      ...(partial.observations||[])
                    ],
                    discoveredSources:{...(previous?.propertyId===propertyId?previous.discoveredSources:{}),...(partial.discoveredSources||{})},
                    otaProfiles:{...(previous?.propertyId===propertyId?previous.otaProfiles:{}),...(partial.otaProfiles||{})},
                    reputation:previous?.propertyId===propertyId?previous.reputation:partial.reputation,
                    bookingReputation:agentId==="booking"?partial.bookingReputation:(previous?.propertyId===propertyId?previous.bookingReputation:partial.bookingReputation),
                    photoAudit:previous?.propertyId===propertyId?previous.photoAudit:partial.photoAudit,
                    bookingReferenceStays:agentId==="booking"?(partial.bookingReferenceStays||[]):
                      (previous?.propertyId===propertyId?previous.bookingReferenceStays:[])
                  };
                  window.localStorage.setItem("velora-browser-pilot:"+propertyId,JSON.stringify(combined));
                  return combined;
                });
                applyPilotEvidence(partial);
              }
            }
          }
          return;
        }
      }
      setSpecialistMessage("L'agente è ancora in esecuzione. Usa Aggiorna stati per controllare l'esito senza rilanciare.");
    }catch(error){
      const message=error instanceof Error?error.message:"Errore nell'avvio dell'agente";
      if (trackProgress && !accepted) {
        setAgentRunIds([]);
        setAgentRunStartedAt(null);
        setAgentRunFinishedAt(null);
      }
      if (!accepted) {
        setSpecialistLaunchErrors(previous=>({...previous,[agentId]:message}));
        setSpecialistStatuses(old=>({...old,[agentId]:{
          state:"failed",error:message,phase:"Avvio rifiutato",
          progressDetail:"Nessuna navigazione avviata."
        }}));
      }
      setSpecialistMessage(message);
    }finally{
      setSpecialistBusy((old)=>({...old,[agentId]:false}));
    }
  }

  useEffect(() => {
    if (!agentRunStartedAt || agentRunFinishedAt!==null) return;
    const interval = window.setInterval(() => setAgentRunClock(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [agentRunStartedAt, agentRunFinishedAt]);

  useEffect(() => {
    if (!agentRunStartedAt || !agentRunIds.length || agentRunFinishedAt!==null) return;
    if (agentRunIds.every(id=>specialistStatuses[id]?.state==="completed" || specialistStatuses[id]?.state==="failed")) {
      const finishedAt=Date.now();
      setAgentRunFinishedAt(finishedAt);
      setAgentRunClock(finishedAt);
    }
  }, [agentRunStartedAt, agentRunIds, agentRunFinishedAt, specialistStatuses]);

  async function launchAgentBatch(ids: SpecialistAgentId[]) {
    if (!ids.length || launchingBatch || localPilotRunning) return;
    setLaunchingBatch(true);
    try {
      const token=await connectLocalAgent(false);
      if (!token) throw new Error("Avvia l'agente locale Windows aggiornato prima di avviare la rete.");
      const check=await fetch(localAgentUrl("/api/agents/status?propertyId="+encodeURIComponent(activeAuditData.id)),{mode:"cors",cache:"no-store"});
      if (!check.ok) {
        const details=await check.json().catch(()=>({})) as {error?:string};
        throw new Error(details.error||"Modulo specialisti non disponibile sul PC. Esegui AGGIORNA_VELORA_COMPLETO.bat e riavvia l'agente Windows.");
      }
      // Leonardo is always first. Do not require Expedia/Vrbo/Holidu login
      // before the public site and Booking audits: account readiness is checked
      // individually by startSpecialistAgent immediately before each OTA starts.
      // One missing account must not stop the master site scan.
      const acceptedIds:SpecialistAgentId[]=[];
      setSpecialistMessage("Avvio Leonardo prima delle OTA; eventuali profili account saranno verificati solo nella loro fase.");
      // The timer starts only after Windows confirms acceptance of an agent.
      const onAccepted=(id:SpecialistAgentId)=>{
        acceptedIds.push(id);
        setAgentRunIds([...acceptedIds]);
        if(acceptedIds.length===1){
          const startedAt=Date.now();
          setAgentRunStartedAt(startedAt);
          setAgentRunFinishedAt(null);
          setAgentRunClock(startedAt);
        }
      };
      // Leonardo starts first as direct commercial master. Booking then
      // validates the same stay windows and remains the date lock authority
      // for the remaining OTAs. Reviews remain independent.
      const needsBooking=ids.some(id=>id!=="booking" && id!=="reviews" && id!=="official_site");
      const needsLeonardo=needsBooking || ids.includes("booking") || ids.includes("official_site");
      if(needsLeonardo){
        // Reuse a completed, correctly identified, priced direct master.
        // Selecting only Minerva must NEVER repeat Leonardo's calendar scan.
        let reuseDirectMaster=false;
        if(!ids.includes("official_site")){
          const existing=await fetch(
            localAgentUrl("/api/agents/result?propertyId="+encodeURIComponent(activeAuditData.id)+"&agentId=official_site"),
            {mode:"cors",cache:"no-store"}
          );
          if(existing.ok){
            const prior=await existing.json() as {
              propertyId?:string;propertyName?:string;
              directCommercialAudit?:{masterStay?:{
                checkin?:string;checkout?:string;status?:string;nights?:number;adults?:number
              }}
            };
            const lock=prior.directCommercialAudit?.masterStay;
            reuseDirectMaster=prior.propertyId===activeAuditData.id
              &&prior.propertyName===activeAuditData.name
              &&lock?.status==="direct_price_observed"
              &&Boolean(lock.checkin&&lock.checkout&&lock.nights&&lock.adults);
          }
        }
        if(reuseDirectMaster){
          setSpecialistMessage("Leonardo MASTER già acquisito: riutilizzo le date e i prezzi senza ripetere lo scraping. Minerva richiede il riferimento nella chat.");
        } else {
          setSpecialistMessage("Fase 1/3: Leonardo verifica il sito diretto e il booking engine.");
          await startSpecialistAgent("official_site",false,"public",()=>onAccepted("official_site"));
        }
        const siteStatusResponse=await fetch(
          localAgentUrl("/api/agents/status?propertyId="+encodeURIComponent(activeAuditData.id)),
          {mode:"cors",cache:"no-store"}
        );
        const siteStatus=siteStatusResponse.ok
          ? await siteStatusResponse.json() as {agents?:Record<string,SpecialistAgentState>}
          : {agents:{}} as {agents?:Record<string,SpecialistAgentState>};
        if(siteStatus.agents?.official_site?.state==="completed"){
          const siteCheck=await fetch(
            localAgentUrl("/api/agents/result?propertyId="+encodeURIComponent(activeAuditData.id)+"&agentId=official_site"),
            {mode:"cors",cache:"no-store"}
          );
          if(siteCheck.ok){
            const siteReport=await siteCheck.json() as {
              propertyId?:string;bookingEngine?:{status?:string;otaName?:string};
              directCommercialAudit?:{status?:string;searchedTotal?:number;verifiedQuotes?:unknown[];masterStay?:{checkin?:string;checkout?:string;adults?:number};
                evidence?:string[];samples?:Array<{status?:string;
                navigation?:{openingMethod?:string;httpStatus?:number|null;siteHttpStatus?:number|null;reason?:string};
                controls?:{reason?:string};searchAction?:{reason?:string};
                dateAttempts?:Array<{dates?:{reason?:string};error?:string}>;evidence?:string[]}>}
            };
            if(siteReport.propertyId!==activeAuditData.id)throw new Error("L'audit diretto ricevuto appartiene a un'altra struttura.");
            const noEngine=siteReport.bookingEngine?.status==="not_found_in_page" ||
              siteReport.bookingEngine?.status==="request_only" ||
              siteReport.bookingEngine?.status==="ota_redirect";
            if(!noEngine && !(siteReport.directCommercialAudit?.searchedTotal||0)){
              const commercial=siteReport.directCommercialAudit;
              const sample=commercial?.samples?.[0];
              const diagnostics=[
                sample?.navigation?.httpStatus!=null?"Motore HTTP "+sample.navigation.httpStatus:"",
                sample?.navigation?.siteHttpStatus!=null?"Sito HTTP "+sample.navigation.siteHttpStatus:"",
                sample?.navigation?.reason,
                sample?.controls?.reason,
                sample?.searchAction?.reason,
                ...(sample?.dateAttempts||[]).map(item=>item.dates?.reason||item.error||""),
                ...(sample?.evidence||[]),
                ...(commercial?.evidence||[])
              ].filter(Boolean).slice(0,3).join(" · ").slice(0,520);
              // Una data non selezionabile sul diretto NON deve bloccare l'intera
              // rete: Booking può eseguire autonomamente la finestra RICHIESTA
              // dal piano, ma solo le date davvero confermate da Minerva
              // saranno condivise con le altre OTA. Nessun MASTER diretto fittizio.
              setSpecialistMessage("Leonardo: sito diretto non verificato. "+
                "Stato="+(commercial?.status||"non disponibile")+
                (diagnostics?" · Motivo: "+diagnostics:" · Apri il log tecnico Leonardo per i dettagli")+
                (needsBooking||ids.includes("booking")
                  ? ". Minerva potrà verificare Booking; il confronto diretto resta sospeso."
                  : ". Test del solo sito diretto concluso, nessun'altra OTA avviata."));
            } else if (!noEngine && !siteReport.directCommercialAudit?.masterStay?.checkin) {
              setSpecialistMessage("Leonardo non ha confermato una tariffa prenotabile sul sito diretto. "+
                "Procedo con Minerva per cercare date effettivamente confermate da Booking; "+
                "il sito diretto rimane non verificato e non produce delta.");
            } else {
              setSpecialistMessage(noEngine
                ? siteReport.bookingEngine?.status==="ota_redirect"
                  ? "Leonardo: non rilevato un booking engine diretto. Il pulsante Prenota ora rimanda alla OTA "+
                    (siteReport.bookingEngine?.otaName||"non identificata")+
                    ". Procedo con Minerva; non esistono tariffe dirette da confrontare."
                  : "Leonardo: booking engine non individuato o soltanto richiesta. Procedo con Booking; confronto diretto impossibile."
                : siteReport.directCommercialAudit?.verifiedQuotes?.length
                  ? "Leonardo: ricerche e preventivi diretti verificati. Ora confronto con Booking."
                  : "Leonardo: ricerca date effettuata, prezzi o condizioni ancora da verificare. Ora confronto con Booking.");
            }
          }
        }else{
          setSpecialistMessage("Leonardo non ha concluso l'audit. Il sito diretto resta non verificato; Booking prosegue per le altre OTA.");
        }
      }
      // When both specialists are selected, Ipazia must consume THIS run's
      // Minerva result, not a stale outcome from the previous audit.
      // Reviews alone remain independent of pricing/date locks.
      const reviewsAfterBooking=ids.includes("reviews")&&(needsBooking||ids.includes("booking"));
      if(ids.includes("reviews")) {
        if(!reviewsAfterBooking){
          setSpecialistMessage("Ipazia: verifico le recensioni indipendentemente dalla disponibilità delle tariffe.");
          await startSpecialistAgent("reviews",false,"public",()=>onAccepted("reviews"));
        }
      }
      if(needsBooking || ids.includes("booking")){
        // Un singolo specialista come Galileo deve riutilizzare il lavoro
        // completato da Minerva, senza rifare una scansione Booking.
        let reuseMinerva=false;
        if(!ids.includes("booking")){
          const [savedResponse,directResponse]=await Promise.all([
            fetch(localAgentUrl("/api/agents/result?propertyId="+encodeURIComponent(activeAuditData.id)+"&agentId=booking"),{mode:"cors",cache:"no-store"}),
            fetch(localAgentUrl("/api/agents/result?propertyId="+encodeURIComponent(activeAuditData.id)+"&agentId=official_site"),{mode:"cors",cache:"no-store"})
          ]);
          if(savedResponse.ok && directResponse.ok){
            const saved=await savedResponse.json() as {
              propertyId?:string;propertyName?:string;
              bookingReferenceStays?:Array<{requestedCheckin?:string;requestedCheckout?:string;checkin?:string;checkout?:string;adults?:number;status?:string}>;
            };
            const direct=await directResponse.json() as {
              propertyId?:string;propertyName?:string;
              directCommercialAudit?:{masterStay?:{checkin?:string;checkout?:string;adults?:number;status?:string}}
            };
            const master=direct.directCommercialAudit?.masterStay;
            const locks=saved.bookingReferenceStays||[];
            reuseMinerva=saved.propertyId===activeAuditData.id
              &&saved.propertyName===activeAuditData.name
              &&direct.propertyId===activeAuditData.id
              &&direct.propertyName===activeAuditData.name
              &&master?.status==="direct_price_observed"
              &&locks.length===1
              &&["direct_master_checked","initial_dates_available","shifted_to_available_booking_dates","reused_minerva_lock"].includes(locks[0].status||"")
              &&locks[0].checkin===master.checkin
              &&locks[0].checkout===master.checkout
              &&Number(locks[0].adults)===Number(master.adults);
          }
        }
        if(reuseMinerva){
          setSpecialistMessage("Minerva ha già verificato le date MASTER. Galileo e gli altri specialisti riutilizzano il risultato salvato, senza ripetere Booking.");
        } else {
          // Se è stato chiesto soltanto Galileo (o altra OTA), ma manca
          // un lock Booking verificato, avviamo prima Minerva. Senza un
          // MASTER diretto validato Minerva parte dal piano RICHIESTO,
          // non da prezzi o date dedotti dal calendario non compilato.
          setSpecialistMessage(ids.includes("booking")
            ? "Fase 2/3: Booking confronta le date e guida gli altri canali."
            : "Minerva necessaria: nessun riferimento Booking confermato; eseguo la ricerca prima delle altre OTA.");
          await startSpecialistAgent("booking",false,"public",()=>onAccepted("booking"));
        }
        // Ipazia still runs if Booking returned no confirmed dates: only the
        // commercial OTA comparison is gated by a successful date lock.
        if(reviewsAfterBooking){
          setSpecialistMessage("Ipazia: analizzo Google e integro l'esito appena ricevuto da Minerva.");
          await startSpecialistAgent("reviews",false,"public",()=>onAccepted("reviews"));
        }
        // Dopo un riavvio Windows, AGENT_RUNS è vuoto anche se il file
        // result.json di Minerva esiste: non usare uno stato volatile
        // per rifiutare un lock persistente già verificato.
        if(!reuseMinerva){
          const bookingCheck=await fetch(
            localAgentUrl("/api/agents/status?propertyId="+encodeURIComponent(activeAuditData.id)),
            {mode:"cors",cache:"no-store"}
          );
          if(!bookingCheck.ok) throw new Error("Impossibile verificare la conclusione di Booking.");
          const bookingState=await bookingCheck.json() as {agents?:Record<string,SpecialistAgentState>};
          if(bookingState.agents?.booking?.state!=="completed"){
            throw new Error("Booking non ha concluso la ricerca: le altre OTA non possono partire con date diverse.");
          }
        }
        if(needsBooking){
          const datesResponse=await fetch(
            localAgentUrl("/api/agents/result?propertyId="+encodeURIComponent(activeAuditData.id)+"&agentId=booking"),
            {mode:"cors",cache:"no-store"}
          );
          if(!datesResponse.ok) throw new Error("Impossibile leggere le date Booking confermate.");
          const bookingDates=await datesResponse.json() as {
            bookingReferenceStays?:Array<{status?:string;checkin?:string;checkout?:string}>
          };
          const locks=bookingDates.bookingReferenceStays||[];
          if(!locks.length || locks.some(lock=>
            !["initial_dates_available","shifted_to_available_booking_dates","reused_minerva_lock","direct_master_checked"].includes(lock.status||"")
            || !lock.checkin || !lock.checkout
          )){
            throw new Error("Booking non ha confermato tutte le finestre di soggiorno: ricerca OTA sospesa per evitare date asimmetriche.");
          }
        }
      }
      const remaining=ids.filter(id=>id!=="booking" && id!=="official_site" && id!=="reviews");
      if(remaining.length){
        setSpecialistMessage("Fase 3/3: agenti OTA e recensioni sulle date Booking confermate.");
        await Promise.all(remaining.map(id=>startSpecialistAgent(id,false,"public",()=>onAccepted(id))));
      }
      if (acceptedIds.length===0) {
        setAgentRunIds([]);
        setAgentRunStartedAt(null);
        setAgentRunFinishedAt(null);
      }
    } catch(error) {
      setAgentRunIds([]);
      setAgentRunStartedAt(null);
      setAgentRunFinishedAt(null);
      setSpecialistMessage(error instanceof Error?error.message:"Avvio agenti non riuscito.");
    } finally {
      setLaunchingBatch(false);
    }
  }

  async function loadAgentChat() {
    setAgentChatOpen(true);
    setAgentChatLoading(true);
    setAgentChatError("");
    try {
      const token=await connectLocalAgent(false);
      if(!token) throw new Error("Avvia l'agente locale Velora per vedere i messaggi.");
      const response=await fetch(
        localAgentUrl("/api/agents/chat?propertyId="+encodeURIComponent(activeAuditData.id)),
        {mode:"cors",cache:"no-store"}
      );
      const data=await response.json() as {
        events?:typeof agentChatEvents;error?:string;propertyId?:string
      };
      if(!response.ok)throw new Error(data.error||"Mailbox agenti non disponibile");
      if(data.propertyId!==activeAuditData.id)throw new Error("La chat appartiene a un'altra struttura");
      setAgentChatEvents(data.events||[]);
    } catch(error) {
      setAgentChatError(error instanceof Error?error.message:"Errore lettura della chat");
    } finally {
      setAgentChatLoading(false);
    }
  }

  // While the chat is open, display the actual newest mailbox events,
  // including the Minerva -> Ipazia handoff written at completion.
  useEffect(()=>{
    if(!agentChatOpen)return;
    const propertyId=activeAuditData.id;
    let cancelled=false;
    let inFlight=false;
    setAgentChatEvents([]);
    const sync=async()=>{
      if(inFlight||cancelled)return;
      inFlight=true;
      try{
        const response=await fetch(localAgentUrl("/api/agents/chat?propertyId="+encodeURIComponent(propertyId)),{mode:"cors",cache:"no-store"});
        if(!response.ok)return;
        const data=await response.json() as {propertyId?:string;events?:typeof agentChatEvents};
        if(!cancelled&&data.propertyId===propertyId){
          setAgentChatEvents(data.events||[]);
          setAgentChatError("");
        }
      }catch{ /* manual refresh remains available; no fabricated events */ }
      finally{inFlight=false;}
    };
    void sync();
    const timer=window.setInterval(()=>void sync(),2500);
    return ()=>{cancelled=true;window.clearInterval(timer);};
  },[agentChatOpen,activeAuditData.id]);

  async function validateSpecialistNetwork() {
    setSpecialistCheckRunning(true);
    setSpecialistChecks(null);
    try{
      const token=await connectLocalAgent(false);
      if(!token) throw new Error("Collega l'agente locale.");
      const response=await fetch(localAgentUrl("/api/agents/validate"),{
        method:"POST",mode:"cors",
        headers:{"Content-Type":"application/json","X-Velora-Local-Token":token},
        body:JSON.stringify({propertyId:activeAuditData.id})
      });
      const value=await response.json() as {error?:string;checks?:AgentCheck[];passed?:number;total?:number;frontendComparisons?:Array<{
        leftAgent:string;rightAgent:string;photoCountLeft:number;photoCountRight:number;
        differentServiceMentions:string[];status:string;note:string;
      }>};
      if(!response.ok) throw new Error(value.error||"Check non disponibile");
      setSpecialistChecks(value.checks||[]);
      setFrontendComparisons(value.frontendComparisons||[]);
      setSpecialistMessage("Giove ha completato il check: "+(value.passed||0)+"/"+(value.total||0)+" controlli validati. I restanti richiedono intervento.");
    }catch(error){
      setSpecialistMessage(error instanceof Error?error.message:"Check non riuscito");
    }finally{setSpecialistCheckRunning(false);}
  }

  async function resetCurrentStructureScraping() {
    const propertyId=activeAuditData.id;
    const propertyName=activeAuditData.name;
    if (resetScrapingRunning) return;
    if (localPilotRunning || autoAuditRunning || launchingBatch ||
        Object.values(specialistStatuses).some(item=>item?.state==="running" || item?.state==="queued")) {
      setResetScrapingMessage("Attendi che tutte le scansioni della struttura siano terminate.");
      return;
    }
    if (!window.confirm(
      "RESET SCRAPING - " + propertyName + "\n\n" +
      "Cancella tutte le rilevazioni OTA e del sito diretto, prezzi, " +
      "pagine individuate, recensioni, fotografie, risultati dei 12 agenti " +
      "e verifiche di Giove per questa struttura.\n\n" +
      "La scheda della struttura, l'intervista e i profili Chrome di accesso " +
      "a Expedia, Vrbo e Holidu resteranno conservati.\n\n" +
      "L'operazione è irreversibile. Vuoi proseguire?"
    )) return;
    setResetScrapingRunning(true);
    setResetScrapingMessage("Cancellazione dei risultati locali in corso...");
    try {
      const token=await connectLocalAgent(false);
      if (!token) throw new Error("Avvia l'agente locale Windows prima del reset.");
      const response=await fetch(localAgentUrl("/api/scraping/reset"),{
        method:"POST",mode:"cors",
        headers:{"Content-Type":"application/json","X-Velora-Local-Token":token},
        body:JSON.stringify({
          propertyId, name:propertyName, website:activeAuditData.website,
          city:activeAuditData.city,
        }),
      });
      const payload=await response.json().catch(()=>({})) as {error?:string;sharedCachePreserved?:boolean};
      if (!response.ok) throw new Error(payload.error || "Reset sul PC non riuscito.");
      if (activeAuditData.id !== propertyId) throw new Error("Struttura cambiata durante il reset: ricarica la pagina.");
      // Keep the property's identity and consulting interview. Clear only audit evidence.
      const keepOtherAnswers=(answers:Record<string,Answer>)=>Object.fromEntries(
        Object.entries(answers||{}).filter(([key])=>!key.startsWith("audit-"))
      ) as Record<string,Answer>;
      setStructures(previous=>previous.map(item=>{
        if (item.id!==propertyId) return item;
        return {
          ...item, website:item.website || item.auditData?.website || "",
          reportPath:undefined, auditedAt:undefined,
          auditData:blankAuditDataForStructure({
            id:item.id, name:item.name,city:item.city,province:item.province,
            rooms:item.rooms,website:item.website || item.auditData?.website || "",
          }),
          answers:keepOtherAnswers(item.answers),
          rateQuotes:[],otaContentSnapshots:[],availabilityProbes:[],
          updatedAt:new Date().toISOString(),
        };
      }));
      setAnswers(previous=>keepOtherAnswers(previous));
      setRateQuotes([]);
      setOtaContentSnapshots([]);
      setCompanionCapture(null);
      setExpediaReviewOpen(false);
      setCompanionMessage("");
      setVrboCapture(null);
      setVrboReviewOpen(false);
      setVrboMessage("");
      setVrboIdentityConfirmed(false);
      setHoliduCapture(null);
      setHoliduMessage("");
      setHoliduReviewOpen(false);
      setHoliduIdentityConfirmed(false);
      setOtaWorkspaceOpen(false);
      setVrboPresence({state:"not_started"});
      setVrboPresenceMessage("");
      setAvailabilityProbes([]);
      setSelectedRateCohort("");
      setBrowserPilotResult(null);
      window.localStorage.removeItem("velora-browser-pilot:"+propertyId);
      setSpecialistStatuses({});
      setSpecialistLaunchErrors({});
      setSpecialistChecks(null);
      setFrontendComparisons([]);
      setAgentRunIds([]);
      setAgentRunStartedAt(null);
      setAgentRunFinishedAt(null);
      setSpecialistMessage("");
      setAutoAuditMessage("");
      setLocalPilotMessage("");
      setLocalPilotProgress(0);
      setLocalPilotIntervention(null);
      setLocalPilotSelectedChannels([]);
      setSelectedSupportAgents([]);
      window.localStorage.setItem("velora-pilot-selected-channels","[]");
      window.localStorage.setItem("velora-pilot-selected-support-agents","[]");
      setResetScrapingMessage(
        "Reset completato per " + propertyName +
        ". Nessun risultato precedente verrà utilizzato nei prossimi test." +
        (payload.sharedCachePreserved ? " Una cache condivisa con altre strutture è stata preservata." : "")
      );
    } catch(error) {
      setResetScrapingMessage(
        "Reset NON completato: " + (error instanceof Error?error.message:"Errore sconosciuto") +
        ". I risultati esistenti restano visibili."
      );
    } finally {
      setResetScrapingRunning(false);
    }
  }

  async function startLocalPilot(months: LocalPilotPeriod, channelIds: string[]) {
    if (localPilotRunning) return;
    if (!channelIds.length) {
      setLocalPilotMessage("Seleziona almeno una OTA prima di avviare l'analisi.");
      return;
    }
    const token = await connectLocalAgent(false);
    if (!token) {
      setLocalPilotMessage("L'agente locale non e' attivo. Avvialo sul PC e riprova.");
      return;
    }
    setLocalPilotRunning(true);
    setLocalPilotProgress(1);
    setLocalPilotPhase("Avvio scraping");
    const pilotStartedAt = Date.now();
    setLocalPilotStartedAtMs(pilotStartedAt);
    setLocalPilotElapsedMs(0);
    setLocalPilotMessage("Rilevazione in corso · 00:00 trascorsi. Lascia aperto il servizio locale; il JSON viene salvato progressivamente.");
    try {
      const started = await fetch(localAgentUrl("/api/pilot/start"), {
        method: "POST",
        mode: "cors",
        headers: { "Content-Type": "application/json", "X-Velora-Local-Token": token },
        body: JSON.stringify({
          propertyId: activeAuditData.id,
          months: months === "custom" ? 1 : months,
          customPeriod: months === "custom" ? { start:customPilotStart,end:customPilotEnd,nights:customPilotNights,adults:customPilotAdults,frequency:customPilotFrequency } : undefined,
          channels: channelIds,
          ghost: localPilotGhost,
          assisted: localPilotAssisted,
          pricingOnly: false, // La scansione OTA completa comprende sempre anche reputazione e foto.
          propertyData: {
            id: activeAuditData.id,
            name: activeAuditData.name,
            city: activeAuditData.city,
            province: activeAuditData.province,
            sources: activeAuditData.sources,
          },
        }),
      });
      if (!started.ok) {
        const body = await started.json() as { error?: string };
        throw new Error(body.error || "Avvio non riuscito");
      }
      for (;;) {
        await new Promise((resolve) => window.setTimeout(resolve, 3000));
        const response = await fetch(localAgentUrl("/api/pilot/status"), { cache: "no-store", mode: "cors" });
        if (!response.ok) throw new Error("Impossibile leggere lo stato del servizio locale.");
        const status = await response.json() as {
          running: boolean; error?: string; result?: BrowserPilotResult;
          intervention?: null | {
            id?: string; type?: string; otaId?: string; label?: string; reason?: string; instructions?: string;
            propertyName?: string; city?: string; url?: string; stay?: { checkin?: string; checkout?: string; adults?: number };
          };
        };
        setLocalPilotIntervention(status.intervention || null);
        const count = status.result?.observations?.length || 0;
        const observedRows = status.result?.observations?.reduce((sum, item) => sum + (item.quotes?.length || 0), 0) || 0;
        const verifiedPilotRates = status.result ? pilotDetectedRateQuotes(status.result).length : 0;
        const discovery = status.result?.discoveryProgress;
        const discoveryActive = status.running && discovery && Number(discovery.total || 0) > 0 && Number(discovery.completed || 0) < Number(discovery.total || 0);
        const elapsed = formatPilotElapsed(Date.now() - pilotStartedAt);
        const progressUpdatedAt = discovery?.updatedAt ? Date.parse(discovery.updatedAt) : NaN;
        const progressAgeSeconds = Number.isFinite(progressUpdatedAt) ? Math.max(0, Math.round((Date.now() - progressUpdatedAt) / 1000)) : 0;
        const discoveryText = discoveryActive
          ? `Discovery OTA ${Number(discovery.completed || 0)}/${Number(discovery.total || 0)}${discovery.label ? ` · ${discovery.label}` : ""} · ${elapsed} trascorsi${progressAgeSeconds > 45 ? ` · watchdog: ultimo avanzamento ${progressAgeSeconds}s fa` : ""}. `
          : status.running
            ? `Elaborazione tariffe · ${elapsed} trascorsi. `
            : "";
        const expectedChannels = Math.max(1, channelIds.length);
        const expectedMonths = Math.max(1, status.result?.plan?.length || (months === 12 ? 13 : months));
        const expectedChecks = expectedChannels * expectedMonths;
        if (status.intervention) {
          setLocalPilotProgress(Math.max(40, localPilotProgress));
          setLocalPilotPhase(`Intervento richiesto · ${status.intervention.label || status.intervention.otaId || "OTA"}`);
        } else if (discoveryActive) {
          const fraction = Math.min(1, Number(discovery.completed || 0) / Math.max(1, Number(discovery.total || 1)));
          setLocalPilotProgress(Math.max(2, Math.round(5 + fraction * 35)));
          setLocalPilotPhase(`Discovery OTA ${Number(discovery.completed || 0)}/${Number(discovery.total || 0)}`);
        } else if (status.running) {
          const fraction = Math.min(1, count / expectedChecks);
          setLocalPilotProgress(Math.max(40, Math.round(40 + fraction * 55)));
          setLocalPilotPhase(`Verifica prezzi OTA · ${count}/${expectedChecks}`);
        } else {
          setLocalPilotProgress(status.error ? Math.min(99, localPilotProgress) : 100);
          setLocalPilotPhase(status.error ? "Scraping interrotto" : "Scraping completato");
        }
        setLocalPilotMessage(
          status.running
            ? status.intervention
              ? `Scraping in pausa su ${status.intervention.label || status.intervention.otaId || "OTA"}: completa l\'azione richiesta nella finestra Chrome e poi premi «Ho completato · riprendi».`
              : `${discoveryText}${count} controlli tariffari completati · ${observedRows} righe prezzo osservate · ${verifiedPilotRates} validate.`
            : status.error
              ? `Interrotto dopo ${elapsed} · ${count} controlli tariffari · ${observedRows} righe prezzo osservate. Errore: ${status.error}`
              : `Completato in ${elapsed} · ${count} controlli tariffari · ${observedRows} righe prezzo osservate · ${verifiedPilotRates} validate e importate. Esiti pronti per il PDF.`
        );
        if (!status.running) {
          if (status.result?.schema === "velora-browser-audit-pilot-v1" && status.result.propertyId === activeAuditData.id) {
            const mergedResult = mergeBrowserPilotResults(browserPilotResult, status.result);
            setBrowserPilotResult(mergedResult);
            window.localStorage.setItem(`velora-browser-pilot:${activeAuditData.id}`, JSON.stringify(mergedResult));
            applyPilotEvidence(status.result);
          }
          setLocalPilotIntervention(null);
          break;
        }
      }
    } catch (error) {
      const elapsed = formatPilotElapsed(Date.now() - pilotStartedAt);
      setLocalPilotMessage(`Interrotto dopo ${elapsed} · ${error instanceof Error ? error.message : "Errore della rilevazione locale."}`);
    } finally {
      setLocalPilotElapsedMs(Date.now() - pilotStartedAt);
      setLocalPilotRunning(false);
      setLocalPilotIntervention(null);
    }
  }

  async function respondLocalPilotIntervention(action: "continue" | "skip") {
    if (!localPilotToken || !localPilotIntervention) return;
    try {
      const response = await fetch(localAgentUrl("/api/pilot/intervention"), {
        method: "POST",
        mode: "cors",
        headers: { "Content-Type": "application/json", "X-Velora-Local-Token": localPilotToken },
        body: JSON.stringify({ action }),
      });
      if (!response.ok) {
        const body = await response.json() as { error?: string };
        throw new Error(body.error || "Impossibile inviare la risposta all\'agente.");
      }
      setLocalPilotMessage(action === "continue" ? "Intervento confermato. Velora riprende lo scraping..." : "OTA saltata su richiesta. Velora prosegue con il canale successivo...");
      setLocalPilotIntervention(null);
    } catch (error) {
      setLocalPilotMessage(error instanceof Error ? error.message : "Errore durante la ripresa dello scraping.");
    }
  }
  const customQuickData = useMemo(
    () => selectAssessmentItems(new Set(customQuickItemIds)),
    [customQuickItemIds]
  );
  const quickTemplateData = useCustomQuickSelection
    ? customQuickData
    : QUICK_HOTEL_BB_ALL_DATA;
  const assessmentData = isWebAudit
    ? EXTERNAL_WEB_AUDIT_DATA
    : isQuickHotelBb
      ? useCustomQuickSelection
        ? customQuickData
        : showQuickDeepDive
          ? QUICK_HOTEL_BB_ALL_DATA
          : QUICK_HOTEL_BB_CORE_DATA
      : ASSESSMENT_DATA;

  const allRows = useMemo(() => flattenItems(assessmentData), [assessmentData]);

  const answeredCount = useMemo(
    () =>
      allRows.filter(({ item }) => {
        const answer = answers[item.id];
        return answer && (
          answer.importance ||
          answer.current ||
          answer.fit ||
          answer.note ||
          answer.auditStatus
        );
      }).length,
    [allRows, answers]
  );

  const globalScore = useMemo(() => {
    const scores = allRows.map((row) => getItemScore(answers[row.item.id]));
    return scoreAverage(scores);
  }, [allRows, answers]);

  const macroScores = useMemo(() => {
    return assessmentData.map((macro) => {
      const macroItems = macro.categories.flatMap((category) => category.items);
      const scores = macroItems.map((item) => getItemScore(answers[item.id]));
      return {
        id: macro.id,
        title: macro.title,
        score: scoreAverage(scores),
        totalItems: macroItems.length,
        answeredItems: macroItems.filter((item) => {
          const answer = answers[item.id];
          return answer && (
            answer.importance ||
            answer.current ||
            answer.fit ||
            answer.note ||
            answer.auditStatus
          );
        }).length,
      };
    });
  }, [answers, assessmentData]);

  const topOpportunities = useMemo(() => {
    return allRows
      .map((row) => ({
        ...row,
        score: getItemScore(answers[row.item.id]),
        answer: answers[row.item.id],
      }))
      .filter((row) => row.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 12);
  }, [allRows, answers]);

  useEffect(() => {
    const selectedId = window.localStorage.getItem(ACTIVE_STRUCTURE_KEY);
    const selected = structures.find((item) => item.id === selectedId);
    if (selected) {
      setActiveStructureId(selected.id);
      setOwnerInfo({ ...EMPTY_OWNER_INFO, ...selected.ownerInfo });
      setAnswers(selected.answers);
      setRateQuotes(Array.isArray(selected.rateQuotes) ? selected.rateQuotes : []);
      setOtaContentSnapshots(Array.isArray(selected.otaContentSnapshots) ? selected.otaContentSnapshots : []);
      setAvailabilityProbes(Array.isArray(selected.availabilityProbes) ? selected.availabilityProbes : []);
      setAssessmentMode(selected.assessmentMode);
      const ids = selected.customQuickItemIds?.length ? selected.customQuickItemIds : savedInterviewTemplate();
      setCustomQuickItemIds(ids);
      setCustomQuickDraftIds(ids);
      setUseCustomQuickSelection(Boolean(selected.useCustomQuickSelection));
      setActiveMacroId(EXTERNAL_WEB_AUDIT_DATA[0]?.id ?? "");
      setHydrated(true);
      return;
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      setHydrated(true);
      return;
    }

    try {
      const parsed = JSON.parse(raw);
      if (parsed.ownerInfo) setOwnerInfo({ ...EMPTY_OWNER_INFO, ...parsed.ownerInfo });
      if (parsed.answers) setAnswers(parsed.answers);
      if (Array.isArray(parsed.rateQuotes)) setRateQuotes(parsed.rateQuotes);
      if (Array.isArray(parsed.otaContentSnapshots)) setOtaContentSnapshots(parsed.otaContentSnapshots);
      if (Array.isArray(parsed.availabilityProbes)) setAvailabilityProbes(parsed.availabilityProbes);
      if (
        parsed.assessmentMode === "full" ||
        parsed.assessmentMode === "quick-hotel-bb" ||
        parsed.assessmentMode === "web-audit"
      ) {
        setAssessmentMode(parsed.assessmentMode);
      }
      if (Array.isArray(parsed.customQuickItemIds) && parsed.customQuickItemIds.length) {
        setCustomQuickItemIds(parsed.customQuickItemIds);
        setCustomQuickDraftIds(parsed.customQuickItemIds);
      }
      if (typeof parsed.useCustomQuickSelection === "boolean") {
        setUseCustomQuickSelection(parsed.useCustomQuickSelection);
      }
      if (typeof parsed.guideEnabled === "boolean") {
        setGuideEnabled(parsed.guideEnabled);
      }
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        ownerInfo,
        answers,
        rateQuotes,
        otaContentSnapshots,
        availabilityProbes,
        assessmentMode,
        customQuickItemIds,
        useCustomQuickSelection,
        guideEnabled,
      })
    );
  }, [hydrated, ownerInfo, answers, rateQuotes, otaContentSnapshots, availabilityProbes, assessmentMode, customQuickItemIds, useCustomQuickSelection, guideEnabled]);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(STRUCTURES_KEY, JSON.stringify(structures));
  }, [hydrated, structures]);

  useEffect(() => {
    if (!hydrated || !activeStructureId) return;
    setStructures((previous) => previous.map((item) => item.id === activeStructureId ? {
      ...item,
      name: ownerInfo.propertyName || item.name,
      city: ownerInfo.city || item.city,
      province: ownerInfo.province || item.province,
      rooms: ownerInfo.rooms || item.rooms,
      // Keep the stored audit metadata aligned without altering its
      // stable property ID, sources, observations, quotes or results.
      auditData:item.auditData?{
        ...item.auditData,
        name:ownerInfo.propertyName.trim()||item.auditData.name,
        city:ownerInfo.city.trim()||item.auditData.city,
        province:ownerInfo.province.trim()||item.auditData.province,
      }:item.auditData,
      ownerInfo,
      answers,
      rateQuotes,
      otaContentSnapshots,
      availabilityProbes,
      assessmentMode,
      customQuickItemIds,
      useCustomQuickSelection,
      updatedAt: new Date().toISOString(),
    } : item));
  }, [hydrated, activeStructureId, ownerInfo, answers, rateQuotes, otaContentSnapshots, availabilityProbes, assessmentMode, customQuickItemIds, useCustomQuickSelection]);

  const ratingChannels=verifiedRatingChannels(
    browserPilotResult?.propertyId===activeAuditData.id?browserPilotResult:null);
  const reputationResult=browserPilotResult?.propertyId===activeAuditData.id?browserPilotResult:null;
  const reviewPlatforms=[
    {id:"google",label:"Google",review:reputationResult?.reputation},
    {id:"booking",label:"Booking.com",review:reputationResult?.bookingReputation},
  ];
  const reviewedRatings=ratingChannels.filter(p=>["google","booking"].includes(p.id));
  const allCountsKnown=reviewedRatings.length>0&&reviewedRatings.every(p=>p.reviewCount!=null&&p.reviewCount>0);
  const reviewTotal=allCountsKnown?reviewedRatings.reduce((s,p)=>s+(p.reviewCount||0),0):null;
  const averageRating=reviewTotal?reviewedRatings.reduce((sum,p)=>sum+p.normalized*2*(p.reviewCount||0),0)/reviewTotal:null;
  const reviewSampleTotal=reviewPlatforms.reduce((sum,p)=>sum+(p.review?.sampleSize||0),0);
  const consolidatedThemes=(kind:"strengths"|"weaknesses")=>{
    const groups=new Map<string,{theme:string;count:number;sources:string[];examples:string[];action?:string}>();
    reviewPlatforms.forEach(p=>(p.review?.[kind]||[]).forEach(item=>{
      const key=item.theme;
      const row=groups.get(key)||{theme:key,count:0,sources:[],examples:[],action:item.action};
      row.count+=item.count;
      row.sources.push(p.label+": "+item.count);
      row.examples.push(...(item.examples||[]).slice(0,4).map(example=>p.label+": "+example));
      groups.set(key,row);
    }));
    return [...groups.values()].sort((a,b)=>b.count-a.count);
  };
  const reputationStrengths=consolidatedThemes("strengths");
  const reputationWeaknesses=consolidatedThemes("weaknesses");

  const directCommercial=browserPilotResult?.propertyId===activeAuditData.id
    ?browserPilotResult.directCommercialAudit:undefined;
  const directPriceDeltas=(directCommercial?.verifiedQuotes||[]).flatMap(direct=>{
    // Same textual room name is not proof of the same physical unit.
    // A price delta requires a verified shared room reference from both sides.
    if(!direct.verified || !direct.referenceRoomKey)return [];
    const bookings=rateQuotes.filter(q=>q.otaId==="booking" && q.pilotVerified===true
      && q.total>0 && q.stayDate===direct.checkin
      && q.guests===direct.guests && q.nights===direct.nights
      && q.referenceRoomKey===direct.referenceRoomKey
      && normalizedRateToken(q.board)===normalizedRateToken(direct.board)
      && normalizedRateToken(q.refund)===normalizedRateToken(direct.refund)
      && normalizedRateToken(q.taxes)===normalizedRateToken(direct.taxes)
      && normalizedRateToken(q.audience)===normalizedRateToken(direct.audience));
    return bookings.slice(0,1).map(booking=>({
      checkin:direct.checkin,room:direct.roomType,
      direct:direct.total,booking:booking.total,
      delta:((direct.total-booking.total)/booking.total)*100
    }));
  });

  const activeMacro =
    assessmentData.find((macro) => macro.id === activeMacroId) ?? assessmentData[0];

  const activeMacroScore = macroScores.find((macro) => macro.id === activeMacro?.id);
  const globalLabel = getScoreLabel(globalScore);
  const progressPct = allRows.length ? Math.round((answeredCount / allRows.length) * 100) : 0;

  function updateOwnerInfo<K extends keyof OwnerInfo>(key: K, value: OwnerInfo[K]) {
    setOwnerInfo((prev) => ({ ...prev, [key]: value }));
  }

  function openStructuresHome() {
    setIsCustomizingInterview(false);
    setShowStructures(true);
    window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "auto" }));
  }

  function openStructure(structure: AnalyzedStructure) {
    if (!activeStructureId && (ownerInfo.propertyName || Object.keys(answers).length || rateQuotes.length || availabilityProbes.length)) {
      const draftId = `bozza-${Date.now()}`;
      setStructures((previous) => [...previous, {
        id: draftId,
        name: ownerInfo.propertyName || "Bozza precedente",
        city: ownerInfo.city,
        province: ownerInfo.province,
        rooms: ownerInfo.rooms,
        ownerInfo,
        answers,
        rateQuotes,
        otaContentSnapshots,
        availabilityProbes,
        assessmentMode,
        updatedAt: new Date().toISOString(),
      }]);
    }
    setActiveStructureId(structure.id);
    setWorkspaceSection("panoramica");
    setWorkspaceMacroId("");
    setFrontendComparisons([]);
    setSpecialistChecks(null);
    setCompanionCapture(null);
    setExpediaReviewOpen(false);
    setCompanionMessage("");
    setVrboCapture(null);
    setVrboReviewOpen(false);
    setVrboMessage("");
    setVrboIdentityConfirmed(false);
    setHoliduCapture(null);
    setHoliduMessage("");
    setHoliduReviewOpen(false);
    setHoliduIdentityConfirmed(false);
    setOtaWorkspaceOpen(false);
    setVrboPresence({state:"not_started"});
    setVrboPresenceMessage("");
    window.localStorage.setItem(ACTIVE_STRUCTURE_KEY, structure.id);
    setOwnerInfo({ ...EMPTY_OWNER_INFO, ...structure.ownerInfo });
    setAnswers(structure.answers);
    setRateQuotes(Array.isArray(structure.rateQuotes) ? structure.rateQuotes : []);
    setOtaContentSnapshots(Array.isArray(structure.otaContentSnapshots) ? structure.otaContentSnapshots : []);
    setAvailabilityProbes(Array.isArray(structure.availabilityProbes) ? structure.availabilityProbes : []);
    setSelectedRateCohort("");
    setAssessmentMode(structure.assessmentMode);
    const savedInterviewIds = structure.customQuickItemIds?.length ? structure.customQuickItemIds : savedInterviewTemplate();
    setCustomQuickItemIds(savedInterviewIds);
    setCustomQuickDraftIds(savedInterviewIds);
    setUseCustomQuickSelection(Boolean(structure.useCustomQuickSelection));
    setIsCustomizingInterview(false);
    setActiveMacroId(
      (structure.assessmentMode === "web-audit" ? EXTERNAL_WEB_AUDIT_DATA : ASSESSMENT_DATA)[0]?.id ?? ""
    );
    setSearchTerm("");
    setAuditSourceFilter("Tutte le fonti");
    setShowStructures(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteStructure(structure: AnalyzedStructure) {
    const confirmed = window.confirm(
      `Eliminare “${structure.name}” da Strutture analizzate?\n\nVerranno rimossi anche scraping, risultati pilota e cache OTA locali, così una nuova analisi ripartirà davvero da zero.`
    );
    if (!confirmed) return;

    // Prova prima la pulizia dell'agente locale. Se l'agente è spento,
    // non fingiamo che il reset sia completo: l'utente può riaccenderlo e riprovare.
    let token = localPilotToken;
    if (!token) token = await connectLocalAgent(true);
    if (!token) {
      window.alert("Per una cancellazione completa avvia prima l'agente Velora locale, poi riprova.");
      return;
    }

    try {
      const response = await fetch(localAgentUrl("/api/pilot/reset"), {
        method: "POST",
        mode: "cors",
        headers: {
          "Content-Type": "application/json",
          "X-Velora-Local-Token": token,
        },
        body: JSON.stringify({
          propertyId: structure.id,
          name: structure.name,
          website: structure.website || structure.auditData?.website || "",
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(body.error || "Reset locale non riuscito.");
      }
    } catch (error) {
      window.alert(
        "Non ho cancellato la scheda perché il reset locale non è riuscito. " +
        (error instanceof Error ? error.message : "Riprova con l'agente Velora acceso.")
      );
      return;
    }

    markStructureDeleted(structure.id);
    setStructures((previous) => previous.filter((item) => item.id !== structure.id));
    window.localStorage.removeItem(`velora-browser-pilot:${structure.id}`);

    if (activeStructureId === structure.id) {
      setActiveStructureId(null);
      window.localStorage.removeItem(ACTIVE_STRUCTURE_KEY);
      setOwnerInfo(EMPTY_OWNER_INFO);
      setAnswers({});
      setRateQuotes([]);
      setAvailabilityProbes([]);
      setBrowserPilotResult(null);
      setAssessmentMode("full");
    }
  }

  function openStoredReport(structure: AnalyzedStructure) {
    if (!structure.reportPath) return;
    const url = structure.id === santantonioAudit.id
      ? santantonioReportUrl
      : structure.id === perlaAudit.id
        ? perlaReportUrl
      : structure.id === braAudit.id
        ? braReportUrl
      : `${import.meta.env.BASE_URL}${structure.reportPath}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function restoreOriginalAudit() {
    if (!window.confirm("Ripristinare i 50 riscontri originali del Sant'Antonio? Le modifiche locali a questa scheda saranno sostituite.")) return;
    const original = santantonioStructure();
    setStructures((previous) => previous.map((item) => item.id === original.id ? original : item));
    if (activeStructureId === original.id) {
      setOwnerInfo(original.ownerInfo);
      setAnswers(original.answers);
      setRateQuotes([]);
      setAvailabilityProbes([]);
      setAssessmentMode(original.assessmentMode);
    }
  }

  function updateAnswer(itemId: string, patch: Partial<Answer>) {
    setAnswers((prev) => ({
      ...prev,
      [itemId]: { ...(prev[itemId] ?? emptyAnswer()), ...patch },
    }));
  }

  function showAssistedRateForm() {
    const details=document.getElementById("velora-pricing-details");
    if(details instanceof HTMLDetailsElement) details.open=true;
    // The form lives inside a collapsed <details>; expand it before scrolling.
    window.requestAnimationFrame(()=>{
      document.getElementById("velora-manual-rate-form")
        ?.scrollIntoView({behavior:"smooth",block:"start"});
    });
  }

  function prepareBlockedOtaManualQuote(observation: BrowserPilotObservation) {
    setAssistedRateConfirmation("");
    const start = Date.parse(observation.checkin + "T00:00:00Z");
    const finish = Date.parse(observation.checkout + "T00:00:00Z");
    const nights = Number.isFinite(start) && Number.isFinite(finish)
      ? Math.max(1, Math.round((finish - start) / 86400000))
      : Math.max(1, Number(observation.nights || 1));
    const guests = Math.max(1, Number(observation.adults || 2));
    // Never automatically copy a URL from a blocked or misidentified listing:
    // the user must supply the real page observed in their normal browser.
    setManualRateSource({
      otaId: observation.otaId, checkin: observation.checkin,
      checkout: observation.checkout, nights, guests, url:"",
      locked:true, listingName:"", identityConfirmed:false,
    });
    setRateDraft({
      ...EMPTY_RATE_DRAFT,
      otaId: observation.otaId, stayDate: observation.checkin, nights, guests,
      roomType:"", unitId:"", board:"Altro / non chiaro", refund:"Non chiaro",
      taxes:"Non chiaro", audience:observation.status==="login_required"?"Altro":"Pubblico senza login", sourceUrl:"",
    });
    navigateVelora("tariffe");
    showAssistedRateForm();
  }

  type ManualOtaId="expedia"|"vrbo"|"holidu"|"trip"|"priceline"|"hotels"|"travelocity";
  async function changeManualOtaPresence(otaId:ManualOtaId,action:"not_found"|"clear") {
    if(manualOtaBusy)return;
    const propertyId=activeAuditData.id,propertyName=activeAuditData.name;
    const label={expedia:"Expedia",vrbo:"Vrbo",holidu:"Holidu",trip:"Trip.com",priceline:"Priceline",hotels:"Hotels.com",travelocity:"Travelocity"}[otaId];
    if(action==="not_found"){
      if(rateQuotes.some(q=>q.otaId===otaId&&q.total>0) ||
         otaContentSnapshots.some(item=>item.otaId===otaId&&item.identityVerified)){
        setManualOtaMessage(old=>({...old,[otaId]:"Su questa OTA risultano già presenti tariffe o una scheda verificata. Controlla i risultati prima di segnalarla non rilevata."}));
        return;
      }
      if(!window.confirm(
        "Hai cercato manualmente "+propertyName+" su "+label+" e non hai trovato una scheda pertinente?\n\n"+
        "Registreremo una ricerca SENZA scheda rilevata, non un'assenza confermata. "+
        "La matrice delle asimmetrie e la chat di Giove riporteranno la segnalazione."
      ))return;
    }
    setManualOtaBusy(otaId);
    setManualOtaMessage(old=>({...old,[otaId]:"Registro la ricerca manuale…"}));
    try{
      const token=await connectLocalAgent(false);
      if(!token)throw new Error("Avvia l'agente Windows per registrare la ricerca nella rete.");
      const response=await fetch(localAgentUrl("/api/ota-presence/manual"),{
        method:"POST",mode:"cors",
        headers:{"Content-Type":"application/json","X-Velora-Local-Token":token},
        body:JSON.stringify({propertyId,propertyName,otaId,action})
      });
      const result=await response.json().catch(()=>({})) as {
        ok?:boolean;propertyId?:string;error?:string;
        observation?:{reportedAt?:string}
      };
      if(!response.ok||!result.ok||result.propertyId!==propertyId)
        throw new Error(response.status===404
          ? "Aggiorna l'agente Windows: la funzione di segnalazione manuale non è installata."
          : result.error||"Registrazione non confermata dal servizio Windows.");
      if(window.localStorage.getItem(ACTIVE_STRUCTURE_KEY)!==propertyId)
        throw new Error("Struttura cambiata durante la registrazione: torna alla struttura iniziale.");
      const key="audit-ota-"+otaId;
      if(action==="not_found"){
        const existing=answers[key];
        updateAnswer(key,{
          auditStatus:"missing",
          manualPresence:{
            status:"not_found_by_operator",
            reportedAt:result.observation?.reportedAt||new Date().toISOString(),
            previousAuditStatus:existing?.manualPresence?.previousAuditStatus||
              (existing?.auditStatus==="missing"?"unverified":existing?.auditStatus||"unverified")
          }
        });
        setManualOtaMessage(old=>({...old,[otaId]:
          "Segnalazione registrata: presenza rossa, altri confronti non disponibili. Messaggio inviato a Giove."}));
      }else{
        updateAnswer(key,{
          auditStatus:answers[key]?.manualPresence?.previousAuditStatus||"unverified",
          manualPresence:undefined
        });
        setManualOtaMessage(old=>({...old,[otaId]:
          "Segnalazione ritirata: il riferimento manuale non risulta più attivo."}));
      }
      if(agentChatOpen)void loadAgentChat();
    }catch(error){
      setManualOtaMessage(old=>({...old,[otaId]:
        error instanceof Error?error.message:"Impossibile registrare la ricerca."}));
    }finally{setManualOtaBusy(null);}
  }

  function manualOtaPresenceButton(otaId:ManualOtaId){
    // Tariffe assistite correnti per la struttura rendono obsoleta la segnalazione di assenza.
    // Non cancelliamo lo storico: la UI evidenzia l'evidenza più recente da verificare.
    const imported=rateQuotes.filter(q=>q.otaId===otaId&&q.origin==="browser-assisted").length;
    if(imported>0)return <div role="status" className="mt-2 rounded-lg border border-emerald-500/60 bg-[#164A45] px-3 py-2.5 text-[12px] font-medium text-[#DAFFF0]">
      Scheda con {imported} tariffe Chrome acquisite · identità e condizioni da verificare
    </div>;
    const reported=answers["audit-ota-"+otaId]?.manualPresence?.status==="not_found_by_operator";
    const busy=manualOtaBusy===otaId;
    return <div className="mt-2 space-y-1">
      <button type="button" data-velora-presence-button data-reported={reported?"yes":"no"} disabled={manualOtaBusy!==null}
        onClick={()=>void changeManualOtaPresence(otaId,reported?"clear":"not_found")}
        className={"w-full rounded-lg border px-3 py-2.5 text-[12px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 "+
          (reported?"border-[#D5A866] bg-[#463823] text-[#FFE6B7] hover:bg-[#54442B]":"border-[#9D6973] bg-[#49303B] text-[#FFE5E8] hover:bg-[#593943]")}>
        {busy?"Registrazione…":reported?"Ritira segnalazione":"Scheda non rilevata"}
      </button>
      {reported&&<p role="status" className="text-[12px] font-normal text-[#FFD5D8]">Ricerca manuale senza scheda pertinente · da verificare</p>}
      {manualOtaMessage[otaId]&&<p role="status" className="text-[12px] leading-5 text-[#C9D8E9]">{manualOtaMessage[otaId]}</p>}
    </div>;
  }

  async function startVrboPresenceCheck() {
    if(vrboPresenceBusy||vrboPresence.state==="queued"||vrboPresence.state==="running")return;
    const propertyId=activeAuditData.id;
    setVrboPresenceBusy(true);
    setVrboPresenceMessage("Atlante avvia una ricerca indipendente sulle fonti pubbliche, senza account Vrbo.");
    try{
      const token=await connectLocalAgent(false);
      if(!token)throw new Error("Collega prima l'agente Windows.");
      const response=await fetch(localAgentUrl("/api/vrbo-presence/start"),{
        method:"POST",mode:"cors",
        headers:{"Content-Type":"application/json","X-Velora-Local-Token":token},
        body:JSON.stringify({
          propertyId,propertyData:{
            id:propertyId,name:activeAuditData.name,city:activeAuditData.city,
            province:activeAuditData.province,website:activeAuditData.website
          }
        })
      });
      const body=await response.json().catch(()=>({})) as {error?:string;state?:string};
      if(!response.ok)throw new Error(response.status===404
        ? "Aggiorna l'agente Windows con AGGIORNA_VELORA_COMPLETO.bat: manca la verifica presenza Vrbo."
        : body.error||"Ricerca Vrbo non avviata.");
      setVrboPresence({propertyId,state:"queued",message:"Verifica presenza Vrbo avviata"});
      setVrboPresenceMessage("Ricerca attiva: Atlante controlla le fonti pubbliche e restituirà un esito documentato.");
    }catch(error){
      setVrboPresenceMessage(error instanceof Error?error.message:"Impossibile avviare la verifica Vrbo.");
    }finally{setVrboPresenceBusy(false);}
  }

  async function logFamilyCompanionActivity(
    otaId:ExpediaFamilyOtaId,
    action:"captured"|"imported"|"empty",
    count:number,
    currency:"EUR"|"USD"|"MIXED"|"UNKNOWN"
  ):Promise<void> {
    try {
      const token=await connectLocalAgent(false);
      if(!token)throw new Error("Agente Windows non connesso.");
      const response=await fetch(localAgentUrl("/api/companion/observation"),{
        method:"POST",mode:"cors",
        headers:{"Content-Type":"application/json","X-Velora-Local-Token":token},
        body:JSON.stringify({propertyId:activeAuditData.id,otaId,action,count,currency})
      });
      const result=await response.json() as {ok?:boolean;error?:string};
      if(!response.ok||!result.ok)throw new Error(result.error||"Evento non salvato nella mailbox.");
      setFamilyLogMessage(prev=>({...prev,[otaId]:"Evento inviato a Giove · "+(action==="imported"?"tariffe importate":action==="empty"?"nessun totale leggibile":"totali letti")+". Prezzi da verificare."}));
      if(agentChatOpen)void loadAgentChat();
    }catch(error){
      // Do not discard visible prices because the Windows mailbox is offline.
      setFamilyLogMessage(prev=>({...prev,[otaId]:
        "Tariffe conservate nella scheda della struttura; log Giove non aggiornato ("+
        (error instanceof Error?error.message:"errore locale")+
        "). Aggiorna e riavvia l'agente Windows."}));
    }
  }

  function openFiveOtaPortals() {
    setOtaWorkspaceSelection("all");
    setOtaWorkspaceOpen(true);
    if(familyCompanionSupported && otaTabLauncherSupported){
      setOtaWorkspaceMessage("Apertura assistita delle cinque OTA su schede Chrome separate...");
      window.postMessage({source:"velora-online-v1",type:"OPEN_FIVE_OTA_TABS"},window.location.origin);
    } else {
      setOtaWorkspaceMessage("Per aprire cinque schede insieme installa Chrome Companion 0.4.5. In alternativa apri Hotels.com e Travelocity dai link nel pannello.");
    }
  }

  function openSingleAssistedOta(otaId:"expedia"|"vrbo"|"holidu"|"hotels"|"travelocity") {
    setOtaWorkspaceSelection(otaId);
    setOtaWorkspaceMessage("Verifica la scheda, imposta le stesse date e gli ospiti di Booking, poi acquisisci le tariffe.");
    setOtaWorkspaceOpen(true);
    const home=otaId==="expedia"?"https://www.expedia.it/":
      otaId==="vrbo"?"https://www.vrbo.com/it-it/":
      otaId==="holidu"?"https://www.holidu.it/":FAMILY_COMPANION_HOMES[otaId];
    window.open(home,"_blank","noopener,noreferrer");
  }

  function captureFamilyFromChrome(otaId:ExpediaFamilyOtaId) {
    setOtaWorkspaceOpen(true);
    setFamilyCapture(prev=>({...prev,[otaId]:undefined}));
    setFamilyIdentityConfirmed(prev=>({...prev,[otaId]:false}));
    setFamilyMessage(prev=>({...prev,[otaId]:"Richiedo la lettura della pagina "+FAMILY_COMPANION_LABELS[otaId]+" già visibile in Chrome..."}));
    if(!familyCompanionSupported){
      setFamilyMessage(prev=>({...prev,[otaId]:"Per acquisire "+FAMILY_COMPANION_LABELS[otaId]+" installa o ricarica Chrome Companion 0.4.5. L'agente automatico resta indipendente."}));
      return;
    }
    window.postMessage({
      source:"velora-online-v1",
      type:otaId==="hotels"?"CAPTURE_HOTELS":"CAPTURE_TRAVELOCITY"
    },window.location.origin);
  }

  function importFamilyCompanionRates(otaId:ExpediaFamilyOtaId) {
    const captured=familyCapture[otaId];
    const label=FAMILY_COMPANION_LABELS[otaId];
    const fail=(reason:string)=>setFamilyMessage(prev=>({...prev,[otaId]:reason}));
    if(!captured||captured.propertyId!==activeAuditData.id){
      fail(label+": rilevazione non appartenente alla struttura attiva. Acquisisci nuovamente.");
      return;
    }
    if(!familyCompanionHostMatches(otaId,captured.sourceUrl)){
      fail(label+": link non riconducibile al portale, nessuna tariffa importata.");
      return;
    }
    if(!matchingExpediaProperty(captured.propertyName+" "+captured.pageTitle,activeAuditData.name,activeAuditData.city)
      && !familyIdentityConfirmed[otaId]){
      fail(label+": prima verifica nome, località e fotografie e conferma esplicitamente l'identità.");
      return;
    }
    const dateFormat=/^20\d{2}-\d{2}-\d{2}$/;
    const start=Date.parse(captured.checkin+"T00:00:00Z"),end=Date.parse(captured.checkout+"T00:00:00Z");
    const nights=Number.isFinite(start)&&Number.isFinite(end)?Math.round((end-start)/86400000):0;
    if(!dateFormat.test(captured.checkin)||!dateFormat.test(captured.checkout)||
      captured.checkin<todayLocalIso()||nights<1||nights>60||nights!==captured.nights||
      !Number.isInteger(captured.guests)||captured.guests<1||captured.guests>12){
      fail(label+": non sono confermati insieme check-in, check-out e ospiti. Controlla i campi sul portale e ripeti l'acquisizione.");
      return;
    }
    const bookingLocks=browserPilotResult?.propertyId===activeAuditData.id
      ? browserPilotResult.bookingReferenceStays||[]:[];
    if(bookingLocks.length && !bookingLocks.some(lock=>
      lock.checkin===captured.checkin&&lock.checkout===captured.checkout&&
      Number(lock.adults||2)===captured.guests)){
      fail(label+": il periodo o gli ospiti non coincidono con le date MASTER verificate da Minerva. Nessun prezzo importato.");
      return;
    }
    const existing=new Set(rateQuotes.filter(q=>q.otaId===otaId).map(q=>
      [q.stayDate,q.nights,q.guests,q.roomType.toLowerCase(),q.total,q.currency||"EUR"].join("|")));
    const fresh:RateQuote[]=captured.rooms.filter(room=>room.confidence==="total-for-stay"&&
      !existing.has([captured.checkin,nights,captured.guests,room.roomType.toLowerCase(),room.total,room.currency||"EUR"].join("|"))
    ).map((room,index)=>({
      ...EMPTY_RATE_DRAFT,
      id:globalThis.crypto?.randomUUID?.()??otaId+"-companion-"+Date.now()+"-"+index,
      otaId,origin:"browser-assisted",observedAt:new Date().toISOString(),
      stayDate:captured.checkin,nights,guests:captured.guests,
      roomType:room.roomType,total:room.total,currency:room.currency||"EUR",sourceUrl:captured.sourceUrl,
      board:room.board,refund:room.refund,taxes:room.taxes,
      audience:"Non verificato",promotion:"",
      manualListingTitle:captured.propertyName,
      manualIdentityConfirmed:Boolean(familyIdentityConfirmed[otaId]),
      pilotVerified:false,roomMatchStatus:"da verificare",
      comparisonWarning:"Prezzo totale letto su "+label+" dal Chrome personale su richiesta, senza bypass o login automatici. "+
        (room.currency==="USD"?"Prezzo originale in USD: NON confrontabile con euro, senza conversione documentata. ":"")+
        "Identità, camera e piano Booking da verificare; nessun delta validato."
    }));
    if(!fresh.length){
      fail(captured.rooms.length?"Rilevazione già presente, nessun duplicato importato.":"Nessun prezzo totale camera affidabile rilevato. Usa eventualmente la registrazione manuale.");
      return;
    }
    setRateQuotes(previous=>[...previous,...fresh]);
    setOtaContentSnapshots(previous=>previous.map(snapshot=>
      snapshot.otaId===otaId&&snapshot.sourceUrl===captured.sourceUrl
        ? {...snapshot,identityVerified:true}:snapshot));
    fail(label+": "+fresh.length+" tariffe assistite importate in valuta originale"+
      (fresh.some(q=>q.currency==="USD")?" (USD non confrontabile con euro)":"")+
      ". Le vedrai nell'Audit OTA, con unità e condizioni da verificare.");
    void logFamilyCompanionActivity(otaId,"imported",fresh.length,fresh.some(q=>q.currency==="USD")?"USD":"EUR");
    // L'operatore resta nella dashboard dei cinque agenti: nessuna navigazione automatica.
    setOtaWorkspaceOpen(true);
  }

  function openThreeOtaPortals() {
    setOtaWorkspaceOpen(true);
    // Chrome only permits some popup openings per click. Use the user-installed
    // Companion's tab permission instead of creating three webpage popups.
    if(otaTabLauncherSupported) {
      setOtaWorkspaceMessage("Richiesta apertura delle tre schede Chrome in corso...");
      window.postMessage({source:"velora-online-v1",type:"OPEN_THREE_OTA_TABS"},window.location.origin);
    } else {
      setOtaWorkspaceMessage("Per aprire tre schede con un solo clic, aggiorna Chrome Companion alla versione 0.4.3 e premi Ctrl+F5. In alternativa usa i tre link Apri sito nel pannello.");
    }
    // Independent public Vrbo discovery does not depend on the Chrome tab launcher.
    if(vrboPresence.state!=="running"&&vrboPresence.state!=="queued")void startVrboPresenceCheck();
  }

  function captureHoliduFromChrome() {
    setOtaWorkspaceOpen(true);
    setHoliduReviewOpen(true);
    setHoliduCapture(null);
    setHoliduIdentityConfirmed(false);
    setHoliduMessage("Richiedo le informazioni già visibili nella scheda Holidu del Chrome normale...");
    window.postMessage({source:"velora-online-v1",type:"CAPTURE_HOLIDU"},window.location.origin);
    if(!holiduSupported)
      setHoliduMessage("Per Holidu serve Chrome Companion 0.4.3. Sostituisci la precedente estensione Expedia e premi Ctrl+F5.");
  }

  function importHoliduCompanionRates() {
    const captured=holiduCapture;
    if(!captured || captured.propertyId!==activeAuditData.id || !captured.rooms.length)return;
    const identityMatched=matchingExpediaProperty(
      captured.propertyName+" "+captured.pageTitle,activeAuditData.name,activeAuditData.city
    );
    if(!identityMatched&&!holiduIdentityConfirmed)return;
    const start=Date.parse(captured.checkin+"T00:00:00Z");
    const end=Date.parse(captured.checkout+"T00:00:00Z");
    const nights=Number.isFinite(start)&&Number.isFinite(end)
      ? Math.round((end-start)/86400000):0;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(captured.checkin) ||
       !/^\d{4}-\d{2}-\d{2}$/.test(captured.checkout) ||
       captured.checkin<todayLocalIso() || nights<1 || nights>60 ||
       nights!==captured.nights || !Number.isInteger(captured.guests) || captured.guests<1){
      setHoliduMessage("Date e ospiti non verificati sulla pagina Holidu. Imposta date e ospiti su Holidu e acquisisci nuovamente; non invento prezzi.");
      return;
    }
    const existing=new Set(rateQuotes.filter(q=>q.otaId==="holidu").map(q=>
      [q.stayDate,q.nights,q.guests,q.roomType.toLowerCase(),q.total].join("|")));
    const fresh:RateQuote[]=captured.rooms.filter(room=>!existing.has(
      [captured.checkin,nights,captured.guests,room.roomType.toLowerCase(),room.total].join("|")
    )).map((room,index)=>({
      ...EMPTY_RATE_DRAFT,
      id:globalThis.crypto?.randomUUID?.()??"holidu-companion-"+Date.now()+"-"+index,
      otaId:"holidu",origin:"browser-assisted",
      observedAt:new Date().toISOString(),stayDate:captured.checkin,nights,guests:captured.guests,
      roomType:room.roomType,total:room.total,sourceUrl:captured.sourceUrl,
      board:room.board,refund:room.refund,taxes:room.taxes,
      audience:"Non verificato",promotion:"",
      manualListingTitle:captured.propertyName,
      manualIdentityConfirmed:holiduIdentityConfirmed,
      pilotVerified:false,roomMatchStatus:"da verificare",
      comparisonWarning:"Totale soggiorno letto da una scheda Holidu visibile nel Chrome personale. "+
        "La struttura e l'unità Booking devono essere verificate; imposte, condizioni e delta OTA non validati."
    }));
    if(!fresh.length){
      setHoliduMessage("Rilevazione già registrata: nessun duplicato creato.");
      return;
    }
    setRateQuotes(previous=>[...previous,...fresh]);
    setOtaContentSnapshots(previous=>previous.map(item=>
      item.otaId==="holidu"&&item.sourceUrl===captured.sourceUrl
        ? {...item,identityVerified:true}:item));
    setHoliduMessage("Tariffa Holidu salvata nella sezione tariffaria dedicata. Il delta con Booking rimane da verificare.");
    setHoliduReviewOpen(false);
    // Conserva la posizione nell'area agenti; l'operatore decide quando consultare le tariffe.
    setOtaWorkspaceOpen(true);
  }

  function captureVrboFromChrome() {
    setVrboReviewOpen(true);
    setVrboCapture(null);
    setVrboIdentityConfirmed(false);
    setVrboMessage("Richiedo le informazioni già visibili nella scheda Vrbo del Chrome normale...");
    window.postMessage({source:"velora-online-v1",type:"CAPTURE_VRBO"},window.location.origin);
    if(!vrboSupported)
      setVrboMessage("Per Vrbo serve Chrome Companion 0.4.3. Sostituisci la precedente estensione Expedia e premi Ctrl+F5.");
  }

  function importVrboCompanionRates() {
    const captured=vrboCapture;
    if(!captured || captured.propertyId!==activeAuditData.id || !captured.rooms.length)return;
    const identityMatched=matchingExpediaProperty(
      captured.propertyName+" "+captured.pageTitle,activeAuditData.name,activeAuditData.city
    );
    if(!identityMatched&&!vrboIdentityConfirmed)return;
    const start=Date.parse(captured.checkin+"T00:00:00Z");
    const end=Date.parse(captured.checkout+"T00:00:00Z");
    const nights=Number.isFinite(start)&&Number.isFinite(end)
      ? Math.round((end-start)/86400000):0;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(captured.checkin) ||
       !/^\d{4}-\d{2}-\d{2}$/.test(captured.checkout) ||
       captured.checkin<todayLocalIso() || nights<1 || nights>60 ||
       nights!==captured.nights || !Number.isInteger(captured.guests) || captured.guests<1){
      setVrboMessage("Date e ospiti non verificati sulla pagina Vrbo. Imposta date e ospiti su Vrbo e acquisisci nuovamente; non invento prezzi.");
      return;
    }
    const existing=new Set(rateQuotes.filter(q=>q.otaId==="vrbo").map(q=>
      [q.stayDate,q.nights,q.guests,q.roomType.toLowerCase(),q.total].join("|")));
    const fresh:RateQuote[]=captured.rooms.filter(room=>!existing.has(
      [captured.checkin,nights,captured.guests,room.roomType.toLowerCase(),room.total].join("|")
    )).map((room,index)=>({
      ...EMPTY_RATE_DRAFT,
      id:globalThis.crypto?.randomUUID?.()??"vrbo-companion-"+Date.now()+"-"+index,
      otaId:"vrbo",origin:"browser-assisted",
      observedAt:new Date().toISOString(),stayDate:captured.checkin,nights,guests:captured.guests,
      roomType:room.roomType,total:room.total,sourceUrl:captured.sourceUrl,
      board:room.board,refund:room.refund,taxes:room.taxes,
      audience:"Non verificato",promotion:"",
      manualListingTitle:captured.propertyName,
      manualIdentityConfirmed:vrboIdentityConfirmed,
      pilotVerified:false,roomMatchStatus:"da verificare",
      comparisonWarning:"Totale soggiorno letto da una scheda Vrbo visibile nel Chrome personale. "+
        "La struttura e l'unità Booking devono essere verificate; imposte, condizioni e delta OTA non validati."
    }));
    if(!fresh.length){
      setVrboMessage("Rilevazione già registrata: nessun duplicato creato.");
      return;
    }
    setRateQuotes(previous=>[...previous,...fresh]);
    setOtaContentSnapshots(previous=>previous.map(item=>
      item.otaId==="vrbo"&&item.sourceUrl===captured.sourceUrl
        ? {...item,identityVerified:true}:item));
    setVrboMessage("Tariffa Vrbo salvata nella sezione tariffaria dedicata. Il delta con Booking rimane da verificare.");
    setVrboReviewOpen(false);
    // Conserva la posizione nell'area agenti; l'operatore decide quando consultare le tariffe.
    setOtaWorkspaceOpen(true);
  }

  function captureExpediaFromChrome() {
    setExpediaReviewOpen(true);
    setCompanionMessage("Richiedo al Chrome Companion di leggere le camere Expedia già visibili...");
    setCompanionCapture(null);
    setCompanionIdentityConfirmed(false);
    window.postMessage({source:"velora-online-v1",type:"CAPTURE_EXPEDIA"},window.location.origin);
    if(!companionInstalled)
      setCompanionMessage("Chrome Companion non rilevato. Installa l'estensione e aggiorna questa scheda Velora, poi premi di nuovo.");
  }

  function importCompanionExpediaRates() {
    const captured=companionCapture;
    if(!captured || captured.propertyId!==activeAuditData.id) {
      setCompanionMessage("La rilevazione appartiene a un'altra scheda struttura. Ripeti l'acquisizione.");
      return;
    }
    const pageIdentityMatched=matchingExpediaProperty(
      captured.propertyName+" "+captured.pageTitle,activeAuditData.name,activeAuditData.city
    );
    if(!pageIdentityMatched&&!companionIdentityConfirmed) {
      setCompanionMessage("Identità della struttura non leggibile o non coincidente. "+
        "Verifica la pagina Expedia e conferma esplicitamente sotto il nome prima di importare.");
      return;
    }
    const checkin=companionStay.checkin,checkout=companionStay.checkout;
    const start=Date.parse(checkin+"T00:00:00Z"),end=Date.parse(checkout+"T00:00:00Z");
    const nights=Number.isFinite(start)&&Number.isFinite(end)?Math.round((end-start)/86400000):0;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(checkin) ||
       !/^\d{4}-\d{2}-\d{2}$/.test(checkout) ||
       checkin<todayLocalIso()||nights<1||nights>60||
       !Number.isInteger(companionStay.guests)||companionStay.guests<1) {
      setCompanionMessage("Inserisci check-in e check-out validi e gli ospiti. Le date devono corrispondere a quelle VISIBILI su Expedia.");
      return;
    }
    if(captured.checkin && captured.checkin!==checkin ||
       captured.checkout && captured.checkout!==checkout ||
       captured.guests>0 && captured.guests!==companionStay.guests) {
      setCompanionMessage("Le date o gli ospiti differiscono dai parametri letti dal link Expedia. Allinea le date nel browser e acquisisci di nuovo.");
      return;
    }
    if(!captured.rooms.length) {
      setCompanionMessage("Nessuna camera con prezzo totale affidabile letta. Non importo importi presunti.");
      return;
    }
    const observedAt=new Date().toISOString();
    const imported:RateQuote[]=captured.rooms.map((room,i)=>({
      ...EMPTY_RATE_DRAFT,
      id:globalThis.crypto?.randomUUID?.()??"expedia-chrome-"+Date.now()+"-"+i,
      otaId:"expedia",origin:"browser-assisted",
      observedAt,stayDate:checkin,nights,guests:companionStay.guests,
      roomType:room.roomType,total:room.total,sourceUrl:captured.sourceUrl,
      board:room.board,refund:room.refund,taxes:room.taxes,
      audience:"Non verificato",promotion:"",
      manualListingTitle:captured.propertyName,manualIdentityConfirmed:companionIdentityConfirmed,
      pilotVerified:false,roomMatchStatus:"da verificare",
      comparisonWarning:"Prezzo letto dal contenuto visibile nel Chrome personale su comando dell'operatore. "+
        "Non è una scansione autenticata dell'agente. Identità della camera e condizioni Booking non confermate; delta non validato."
    }));
    const knownKeys=new Set(rateQuotes.filter(q=>q.otaId==="expedia").map(q=>
      [q.stayDate,q.nights,q.guests,q.roomType.toLowerCase(),q.total].join("|")
    ));
    const fresh=imported.filter(q=>!knownKeys.has([
      q.stayDate,q.nights,q.guests,q.roomType.toLowerCase(),q.total
    ].join("|")));
    if(!fresh.length) {
      setCompanionMessage("Queste camere e tariffe risultano già presenti nella scheda; nessun duplicato creato.");
      return;
    }
    setRateQuotes(previous=>[...previous,...fresh]);
    setOtaContentSnapshots(previous=>previous.map(item=>
      item.otaId==="expedia"&&item.sourceUrl===captured.sourceUrl
        ? {...item,identityVerified:true}:item));
    setExpediaReviewOpen(false);
    // Non spostare la vista sulle tariffe: conserva la dashboard agenti.
    setOtaWorkspaceOpen(true);
    setCompanionMessage(
      "Importate "+fresh.length+" camere Expedia con date e prezzi letti dal Chrome normale. "+
      "Il report è aggiornato; l'abbinamento fisico alle camere Booking resta non verificato."
    );
  }

  function prepareExpediaAssistedRate() {
    setAssistedRateConfirmation("");
    // Prefer the most recent Expedia stay already sampled for this structure.
    // If no past sample exists, the user can enter dates in the regular form.
    const reference=[...(browserPilotResult?.propertyId===activeAuditData.id?browserPilotResult.observations:[])].reverse().find((row)=>
      row.otaId==="expedia" &&
      /^\d{4}-\d{2}-\d{2}$/.test(row.checkin) &&
      row.checkin>=todayLocalIso() &&
      /^\d{4}-\d{2}-\d{2}$/.test(row.checkout) &&
      row.checkout>row.checkin
    );
    // Previous scan dates are suggestions only. The real browser's dates
    // always take precedence; no quote may be assigned to different dates.
    const checkin=reference?.checkin||"";
    const checkout=reference?.checkout||"";
    const nights=reference ? Math.round(
      (Date.parse(checkout+"T00:00:00Z")-Date.parse(checkin+"T00:00:00Z"))/86400000
    ) : 0;
    const guests=reference?Math.max(1,Number(reference.adults||2)):2;
    setManualRateSource({
      otaId:"expedia",checkin,checkout,nights,guests,url:"",
      locked:false,listingName:"",identityConfirmed:false,
      suggestedCheckin:checkin,suggestedCheckout:checkout,
    });
    setRateDraft({
      ...EMPTY_RATE_DRAFT,otaId:"expedia",stayDate:checkin,nights,guests,
      roomType:"",unitId:"",board:"Altro / non chiaro",refund:"Non chiaro",
      taxes:"Non chiaro",audience:"Pubblico senza login",sourceUrl:"",
    });
    showAssistedRateForm();
  }

  function updateAssistedStay(checkin:string,checkout:string) {
    if(!manualRateSource || manualRateSource.locked) return;
    setAssistedRateConfirmation("");
    const start=Date.parse(checkin+"T00:00:00Z");
    const end=Date.parse(checkout+"T00:00:00Z");
    const nights=/^\d{4}-\d{2}-\d{2}$/.test(checkin)&&/^\d{4}-\d{2}-\d{2}$/.test(checkout)&&Number.isFinite(start)&&Number.isFinite(end)
      ? Math.max(0,Math.round((end-start)/86400000)) : 0;
    setManualRateSource(previous=>previous?{
      ...previous,checkin,checkout,nights,identityConfirmed:false
    }:previous);
    // Evidence and totals for other dates must not be reused.
    setRateDraft(previous=>({
      ...previous,stayDate:checkin,nights,total:0,originalTotal:0,
      sourceUrl:"",promotion:"",roomType:"",
    }));
  }

  function updateAssistedGuests(guests:number) {
    setAssistedRateConfirmation("");
    const count=Math.max(1,Math.round(guests));
    setManualRateSource(previous=>previous?{
      ...previous,guests:count,identityConfirmed:false
    }:previous);
    setRateDraft(previous=>({
      ...previous,guests:count,total:0,originalTotal:0,sourceUrl:"",
    }));
  }

  function addRateQuote() {
    if (manualRateSource && rateDraft.otaId!==manualRateSource.otaId) {
      window.alert("La rilevazione assistita deve restare sul portale selezionato.");
      return;
    }
    if (manualRateSource && (
      rateDraft.stayDate!==manualRateSource.checkin ||
      rateDraft.nights!==manualRateSource.nights ||
      rateDraft.guests!==manualRateSource.guests ||
      !(manualRateSource.checkout>manualRateSource.checkin) ||
      manualRateSource.nights<1
    )) {
      window.alert("Date non coerenti: check-out dopo check-in, notti calcolate automaticamente. Allinea le date osservate sul portale selezionato prima di salvare.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rateDraft.stayDate) || rateDraft.stayDate < todayLocalIso() || !Number.isFinite(rateDraft.total) || rateDraft.total <= 0 || rateDraft.nights < 1 || rateDraft.guests < 1 || !rateDraft.roomType.trim() || !/^https?:\/\//i.test(rateDraft.sourceUrl.trim()) || (Number(rateDraft.originalTotal) > 0 && Number(rateDraft.originalTotal) <= rateDraft.total)) {
      window.alert("Inserisci una data futura, prezzo positivo, camera, ospiti e URL. Se indichi un prezzo barrato, deve superare quello finale.");
      return;
    }
    if (manualRateSource) {
      if (!manualRateSource.listingName?.trim() || !manualRateSource.identityConfirmed) {
        window.alert("Prima di salvare, indica il nome della struttura mostrato nel tuo browser e conferma di avere controllato identità, località e date. Non usare prezzi di schede bloccate o diverse.");
        return;
      }
      // A manual quote must come from the SAME OTA selected in the blocked
      // observation. A login/challenge URL does not prove any room price.
      const allowedHosts:Record<string,string[]>={
        expedia:["expedia.it","expedia.com","expedia.co.uk","expedia.de","expedia.fr","expedia.es"],
        hotels:["hotels.com"], travelocity:["travelocity.com"],
        trip:["trip.com"], priceline:["priceline.com"],
        booking:["booking.com"], airbnb:["airbnb.it","airbnb.com"],
        agoda:["agoda.com"],vrbo:["vrbo.com","vrbo.it"],
        holidu:["holidu.it","holidu.com"]
      };
      let authorizedUrl=false;
      try {
        const url=new URL(rateDraft.sourceUrl.trim());
        const host=url.hostname.toLowerCase();
        const path=url.pathname.toLowerCase();
        authorizedUrl=url.protocol==="https:"
          &&(allowedHosts[manualRateSource.otaId]||[]).some(domain=>host===domain||host.endsWith("."+domain))
          && !/\/(?:account|login|signin|sign-in|captcha|challenge)(?:\/|$)/i.test(path);
      } catch { /* invalid URL */ }
      if(!authorizedUrl){
        window.alert("Inserisci l'URL https:// della scheda o del preventivo realmente visibile sullo stesso portale selezionato. Sono esclusi link Google, login, CAPTCHA o domini di altre OTA.");
        return;
      }
    }
    const quote: RateQuote = {
      ...rateDraft,
      id: globalThis.crypto?.randomUUID?.() ?? `rate-${Date.now()}`,
      observedAt: new Date().toISOString(),
      roomType: rateDraft.roomType.trim(),
      sourceUrl: rateDraft.sourceUrl.trim(),
      origin: "manual",
      manualListingTitle: manualRateSource?.listingName?.trim()||undefined,
      manualIdentityConfirmed: Boolean(manualRateSource?.identityConfirmed),
      comparisonWarning: manualRateSource
        ? "Fonte: lettura manuale nel browser personale; identità dichiarata dall'operatore e non verificata dall'agente. Camera, pubblico e condizioni non sono automaticamente abbinati a Booking: delta solo con unità fisica confermata."
        : rateDraft.comparisonWarning,
    };
    setRateQuotes((previous) => [...previous, quote]);
    setSelectedRateCohort(rateCohortKey(quote));
    if (manualRateSource) {
      setAssistedRateConfirmation(
        "Salvata la camera «"+quote.roomType+"» a € "+quote.total.toFixed(2)+
        " per "+manualRateSource.checkin+" → "+manualRateSource.checkout+
        ". Puoi inserire un’altra camera per le stesse date oppure cambiare le date qui sopra."
      );
      // Preserve property, checked dates and listing URL, but never reuse the
      // previous room price, type or booking conditions.
      setRateDraft(previous=>({
        ...previous,total:0,roomType:"",unitId:"",referenceRoomKey:undefined,
        originalTotal:0,promotion:"",promotionKind:"Non verificata",
        eventTag:"",refund:"Non chiaro",board:"Altro / non chiaro",
        taxes:"Non chiaro",
      }));
    } else {
      setRateDraft(previous=>({...previous,stayDate:"",total:0,originalTotal:0,promotion:"",eventTag:"",sourceUrl:""}));
    }
  }

  function addAvailabilityProbe() {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(availabilityDraft.stayDate) || availabilityDraft.stayDate < todayLocalIso() || !availabilityDraft.roomType.trim() || availabilityDraft.guests < 1 || !/^https?:\/\//i.test(availabilityDraft.sourceUrl.trim())) {
      window.alert("Per registrare la verifica servono una data futura, camera, ospiti e URL della ricerca.");
      return;
    }
    const probe = { ...availabilityDraft, id: globalThis.crypto?.randomUUID?.() ?? `availability-${Date.now()}`, observedAt: new Date().toISOString(), roomType: availabilityDraft.roomType.trim(), sourceUrl: availabilityDraft.sourceUrl.trim() };
    setAvailabilityProbes((previous) => [...previous, probe]);
    setAvailabilityDraft((previous) => ({ ...previous, stayDate: "", sourceUrl: "", note: "" }));
  }

  function removeAvailabilityProbe(id: string) {
    if (!window.confirm("Eliminare questa verifica dal browser?")) return;
    setAvailabilityProbes((previous) => previous.filter((probe) => probe.id !== id));
  }

  function removeRateQuote(id: string) {
    if (!window.confirm("Eliminare questa rilevazione tariffaria dalla scheda locale?")) return;
    setRateQuotes((previous) => previous.filter((quote) => quote.id !== id));
  }

  function updateAuditStatus(itemId: string, status: Exclude<AuditStatus, "">) {
    const currentAnswer = answers[itemId] ?? emptyAnswer();

    if (currentAnswer.auditStatus === status) {
      updateAnswer(itemId, {
        auditStatus: "",
        importance: 0,
        current: 0,
        fit: 0,
      });
      return;
    }

    const option = AUDIT_STATUS_OPTIONS.find((entry) => entry.value === status);
    const isNotApplicable = status === "not-applicable" || status === "unverified";

    updateAnswer(itemId, {
      auditStatus: status,
      importance: isNotApplicable ? 0 : 3,
      current: option?.current ?? 0,
      fit: isNotApplicable ? 0 : 3,
    });
  }

  function switchAssessmentMode(mode: AssessmentMode) {
    const nextData =
      mode === "web-audit"
        ? EXTERNAL_WEB_AUDIT_DATA
        : mode === "quick-hotel-bb"
        ? useCustomQuickSelection
          ? customQuickData
          : QUICK_HOTEL_BB_CORE_DATA
        : ASSESSMENT_DATA;
    setAssessmentMode(mode);
    setWorkspaceSection(mode==="web-audit"?"audit":mode==="quick-hotel-bb"?"rapida":"intervista");
    setShowQuickDeepDive(false);
    setActiveMacroId(nextData[0]?.id ?? "");
    setShowOnlyPriority(false);
    setSearchTerm("");
    setAuditSourceFilter("Tutte le fonti");
  }

  function openInterviewCustomizer() {
    setInterviewTargetId(activeStructureId || structures[0]?.id || "");
    setCustomQuickDraftIds(savedInterviewTemplate());
    setCustomizerSearch("");
    setIsCustomizingInterview(true);
    setWorkspaceSection("personalizza");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function toggleCustomQuestion(itemId: string) {
    setCustomQuickDraftIds((current) =>
      current.includes(itemId)
        ? current.filter((id) => id !== itemId)
        : [...current, itemId]
    );
  }

  function toggleCustomMacro(macro: AssessmentMacro) {
    const macroIds = flattenItems([macro]).map((row) => row.item.id);
    const allSelected = macroIds.every((id) => customQuickDraftIds.includes(id));

    setCustomQuickDraftIds((current) => {
      if (allSelected) {
        return current.filter((id) => !macroIds.includes(id));
      }

      return Array.from(new Set([...current, ...macroIds]));
    });
  }

  function confirmCustomInterview() {
    if (!interviewTarget) { window.alert("Seleziona la struttura a cui associare il modulo."); return; }
    if (!customQuickDraftIds.length) {
      window.alert("Seleziona almeno una voce per creare l’intervista consulenziale.");
      return;
    }

    const selectedData = selectAssessmentItems(new Set(customQuickDraftIds));
    window.localStorage.setItem(INTERVIEW_TEMPLATE_KEY, JSON.stringify(customQuickDraftIds));
    const target = interviewTarget;
    setStructures((old) => old.map((item) => item.id === target.id ? { ...item, customQuickItemIds: [...customQuickDraftIds], useCustomQuickSelection: true, assessmentMode: "quick-hotel-bb", updatedAt: new Date().toISOString() } : item));
    setActiveStructureId(target.id);
    window.localStorage.setItem(ACTIVE_STRUCTURE_KEY, target.id);
    setOwnerInfo({ ...EMPTY_OWNER_INFO, ...target.ownerInfo });
    setAnswers(target.answers);
    setRateQuotes(target.rateQuotes || []);
    setAvailabilityProbes(target.availabilityProbes || []);
    setCustomQuickItemIds([...customQuickDraftIds]);
    setUseCustomQuickSelection(true);
    setAssessmentMode("quick-hotel-bb");
    setWorkspaceSection("rapida");
    setShowQuickDeepDive(false);
    setActiveMacroId(selectedData[0]?.id ?? "");
    setShowOnlyPriority(false);
    setSearchTerm("");
    setIsCustomizingInterview(false);
    setShowStructures(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function restorePresetQuickInterview() {
    setUseCustomQuickSelection(false);
    setAssessmentMode("quick-hotel-bb");
    setShowQuickDeepDive(false);
    setActiveMacroId(QUICK_HOTEL_BB_CORE_DATA[0]?.id ?? "");
    setShowOnlyPriority(false);
    setSearchTerm("");
  }


  function saveDiagnosis(showMessage = true) {
    const payload = {
      ownerInfo,
      answers,
      rateQuotes,
      otaContentSnapshots,
      availabilityProbes,
      assessmentMode,
      customQuickItemIds,
      useCustomQuickSelection,
      savedAt: new Date().toISOString(),
      globalScore,
      progressPct,
      answeredCount,
    };

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));

    if (showMessage) {
      window.alert("Diagnosi autovalutazione salvata correttamente.");
    }
  }

  function goToPath(path: string) {
    saveDiagnosis(false);
    window.alert(`Versione standalone: dati salvati localmente. In Velora Cloud questa azione aprirebbe: ${path}`);
  }

  function saveAndGoToSetup() {
    saveDiagnosis(false);
    goToPath("/setup");
  }

  function saveAndGoToPricing() {
    saveDiagnosis(false);
    goToPath("/pricing");
  }

  function resetAssessment() {
    const confirmed = window.confirm("Vuoi azzerare l’autovalutazione corrente?");
    if (!confirmed) return;

    setAnswers({});
    setRateQuotes([]);
    setOtaContentSnapshots([]);
    setAvailabilityProbes([]);
    window.localStorage.removeItem(STORAGE_KEY);
  }

  function exportJson() {
    const payload = {
      generatedAt: new Date().toISOString(),
      assessmentMode,
      assessmentFormat: isWebAudit
        ? "Audit Web & Frontend"
        : isQuickHotelBb
        ? useCustomQuickSelection
          ? "Intervista consulenziale personalizzata"
          : "Analisi rapida Hotel / B&B"
        : "Analisi completa",
      customQuickItemIds: useCustomQuickSelection ? customQuickItemIds : [],
      ownerInfo,
      globalScore,
      macroScores,
      topOpportunities: topOpportunities.map((row) => ({
        macro: row.macro.title,
        category: row.category.title,
        item: row.item.text,
        score: row.score,
        answer: row.answer,
      })),
      answers,
      rateQuotes,
      otaContentSnapshots,
      availabilityProbes,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `velora-autovalutazione-${sanitizeFilename(ownerInfo.propertyName)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportCsv() {
    if (isWebAudit) {
      const header = [
        "Macro-area",
        "Categoria",
        "Voce verificabile",
        "Dove verificare",
        "Esito",
        "Indice criticità",
        "Evidenza / URL / nota",
      ];

      const rows = allRows.map((row) => {
        const answer = answers[row.item.id] ?? emptyAnswer();

        return [
          row.macro.title,
          row.category.title,
          row.item.text,
          getExternalAuditSources(row.item.id).join(", "),
          getAuditStatusLabel(answer.auditStatus),
          String(getItemScore(answer)),
          answer.note,
        ];
      });

      const csv = [header, ...rows]
        .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(";"))
        .join("\n");
      const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `velora-audit-web-${sanitizeFilename(ownerInfo.propertyName)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }

    const header = [
      "Macro-area",
      "Categoria",
      "Voce",
      "Importanza",
      "Stato attuale",
      "Fit Velora",
      "Punteggio",
      "Note",
    ];

    const rows = allRows.map((row) => {
      const answer = answers[row.item.id] ?? emptyAnswer();

      return [
        row.macro.title,
        row.category.title,
        row.item.text,
        String(answer.importance),
        String(answer.current),
        String(answer.fit),
        String(getItemScore(answer)),
        answer.note,
      ];
    });

    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(";"))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `velora-autovalutazione-${sanitizeFilename(ownerInfo.propertyName)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportQuickTemplateCsv() {
    const header = [
      "Livello",
      "Macro-area",
      "Categoria",
      "Domanda",
      "Importanza (0-3)",
      "Stato attuale (0-3)",
      "Fit Velora (0-3)",
      "Note / evidenze",
    ];

    const buildRows = (data: AssessmentMacro[], level: string) =>
      flattenItems(data).map((row) => [
        level,
        row.macro.title,
        row.category.title,
        row.item.text,
        "",
        "",
        "",
        "",
      ]);

    const rows = useCustomQuickSelection
      ? buildRows(
          quickTemplateData,
          `Intervista personalizzata - ${flattenItems(quickTemplateData).length} domande`
        )
      : [
          ...buildRows(QUICK_HOTEL_BB_CORE_DATA, "Principale - 30 domande"),
          ...buildRows(QUICK_HOTEL_BB_DEEP_DIVE_DATA, "Approfondimento - 20 domande"),
        ];

    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(";"))
      .join("\n");

    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = useCustomQuickSelection
      ? "velora-intervista-consulenziale-personalizzata.csv"
      : "velora-modello-analisi-rapida-hotel-bb.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function savePdfHtml(
    html: string,
    suggestedName: string,
    successMessage: string,
    frameId: string
  ) {
    if (window.veloraDesktop?.savePdf) {
      try {
        const result = await window.veloraDesktop.savePdf(html, suggestedName);

        if (result.canceled) return;

        if (!result.ok) {
          window.alert(result.error || "Errore durante la generazione del PDF.");
          return;
        }

        window.alert(successMessage);
      } catch (error) {
        console.error(error);
        window.alert("Errore durante la generazione del PDF nel programma desktop.");
      }

      return;
    }

    const existingFrame = document.getElementById(frameId);
    if (existingFrame) existingFrame.remove();

    const frame = document.createElement("iframe");
    frame.id = frameId;
    frame.title = "Documento PDF Velora";
    frame.style.position = "fixed";
    frame.style.right = "0";
    frame.style.bottom = "0";
    frame.style.width = "1px";
    frame.style.height = "1px";
    frame.style.border = "0";
    frame.style.opacity = "0";
    frame.setAttribute("aria-hidden", "true");

    document.body.appendChild(frame);

    const frameDocument = frame.contentDocument || frame.contentWindow?.document;

    if (!frameDocument || !frame.contentWindow) {
      window.alert("Impossibile generare il documento. Riprova dopo aver riaperto il modulo.");
      frame.remove();
      return;
    }

    frameDocument.open();
    frameDocument.write(html);
    frameDocument.close();

    setTimeout(() => {
      try {
        frame.contentWindow?.focus();
        frame.contentWindow?.print();
      } catch (error) {
        console.error(error);
        window.alert("Errore durante l'apertura della finestra di stampa PDF.");
      } finally {
        setTimeout(() => frame.remove(), 1500);
      }
    }, 500);
  }

  async function generateQuickTemplatePdf() {
    const safe = (value: unknown) =>
      String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");

    const buildSectionsHtml = (
      data: AssessmentMacro[],
      levelTitle: string,
      startingNumber: number
    ) => {
      let questionNumber = startingNumber;
      const content = data
        .map((macro) => {
          const categoriesHtml = macro.categories
            .map((category) => {
              const rowsHtml = category.items
                .map((item) => {
                  questionNumber += 1;
                  return `
                    <tr>
                      <td class="number">${questionNumber}</td>
                      <td><strong>${safe(item.text)}</strong></td>
                      <td class="answer"></td>
                      <td class="answer"></td>
                      <td class="answer"></td>
                      <td class="notes"></td>
                    </tr>
                  `;
                })
                .join("");

              return `
                <h3>${safe(category.title)}</h3>
                <table>
                  <thead>
                    <tr>
                      <th class="number">#</th>
                      <th>Domanda / elemento da valutare</th>
                      <th>Importanza<br />0-3</th>
                      <th>Stato<br />0-3</th>
                      <th>Fit Velora<br />0-3</th>
                      <th>Note / evidenze</th>
                    </tr>
                  </thead>
                  <tbody>${rowsHtml}</tbody>
                </table>
              `;
            })
            .join("");

          return `
            <section>
              <h2>${safe(macro.title)}</h2>
              ${categoriesHtml}
            </section>
          `;
        })
        .join("");

      return `<div class="level-heading">${safe(levelTitle)}</div>${content}`;
    };

    const selectedQuestionCount = flattenItems(quickTemplateData).length;
    const sectionsHtml = useCustomQuickSelection
      ? buildSectionsHtml(
          quickTemplateData,
          `Intervista personalizzata · ${selectedQuestionCount} domande selezionate`,
          0
        )
      : [
          buildSectionsHtml(QUICK_HOTEL_BB_CORE_DATA, "Parte 1 · 30 domande principali", 0),
          buildSectionsHtml(
            QUICK_HOTEL_BB_DEEP_DIVE_DATA,
            "Parte 2 · 20 domande di approfondimento",
            30
          ),
        ].join("");

    const html = `
      <!doctype html>
      <html lang="it">
        <head>
          <meta charset="utf-8" />
          <title>${useCustomQuickSelection ? "Intervista consulenziale personalizzata" : "Modello Analisi rapida Hotel e B&amp;B"}</title>
          <style>
            @page { size: A4; margin: 13mm; }
            * { box-sizing: border-box; }
            body { margin: 0; color: #1f2937; font-family: Arial, Helvetica, sans-serif; font-size: 10px; line-height: 1.35; }
            header { border-bottom: 4px solid #C8A96B; padding-bottom: 14px; margin-bottom: 16px; }
            .eyebrow { color: #C8A96B; font-size: 10px; font-weight: 800; letter-spacing: .2em; text-transform: uppercase; }
            h1 { color: #23124A; font-size: 25px; margin: 6px 0; }
            .subtitle { color: #475569; font-size: 11px; margin: 0; }
            .identity { display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 10px; margin: 14px 0; }
            .identity div { border-bottom: 1px solid #94a3b8; min-height: 28px; padding-top: 12px; color: #64748b; }
            .instructions { border-left: 4px solid #C8A96B; background: #f8fafc; border-radius: 8px; padding: 10px 12px; margin-bottom: 16px; }
            .level-heading { color: #23124A; background: #fbf7ed; border: 1px solid #C8A96B; border-radius: 10px; padding: 10px 12px; margin: 18px 0 10px; font-size: 13px; font-weight: 800; break-after: avoid; }
            section { break-inside: auto; }
            h2 { color: #23124A; font-size: 15px; margin: 18px 0 7px; border-bottom: 1px solid #ded7e8; padding-bottom: 5px; }
            h3 { color: #475569; font-size: 11px; margin: 10px 0 4px; }
            table { width: 100%; border-collapse: collapse; table-layout: fixed; margin-bottom: 8px; }
            thead { display: table-header-group; }
            tr { break-inside: avoid; }
            th { background: #23124A; color: white; padding: 5px; font-size: 8px; text-transform: uppercase; }
            td { border: 1px solid #cbd5e1; padding: 6px; height: 31px; vertical-align: top; }
            .number { width: 6%; text-align: center; }
            .answer { width: 10%; text-align: center; }
            .notes { width: 25%; }
            footer { margin-top: 18px; border-top: 1px solid #e2e8f0; padding-top: 8px; color: #64748b; font-size: 8px; }
          </style>
        </head>
        <body>
          <header>
            <div class="eyebrow">Velora Consulting · Modello compilabile</div>
            <h1>${useCustomQuickSelection ? "Intervista consulenziale personalizzata" : "Analisi rapida Hotel / B&amp;B"}</h1>
            <p class="subtitle">${useCustomQuickSelection ? `${selectedQuestionCount} domande scelte dal consulente per questa specifica struttura.` : "30 domande principali e 20 opzionali per una diagnosi di posizionamento, vendita, revenue, gestione delegata e qualità del servizio."}</p>
          </header>

          <div class="identity">
            <div>Struttura</div>
            <div>Referente</div>
            <div>Data</div>
          </div>

          <div class="instructions">
            <strong>Scala di compilazione:</strong>
            Importanza 0-3 (da non rilevante a critica) · Stato attuale 0-3 (da non gestito a ben presidiato) · Fit Velora 0-3 (da non rilevante ad alto).
          </div>

          ${sectionsHtml}

          <footer>Modello generato da Velora RMS · ${useCustomQuickSelection ? `Intervista consulenziale personalizzata · ${selectedQuestionCount} domande.` : "Analisi rapida Hotel / B&amp;B · 30 domande principali + 20 di approfondimento."}</footer>
        </body>
      </html>
    `;

    const date = new Date().toISOString().slice(0, 10);
    await savePdfHtml(
      html,
      useCustomQuickSelection
        ? `velora-intervista-consulenziale-personalizzata-${date}.pdf`
        : `velora-modello-analisi-rapida-hotel-bb-${date}.pdf`,
      useCustomQuickSelection
        ? "Intervista personalizzata PDF salvata correttamente."
        : "Modello rapido PDF salvato correttamente.",
      "velora-quick-template-frame"
    );
  }

  async function generatePrintableReport() {
    const generatedAt = new Date();
    const generatedDate = generatedAt.toLocaleDateString("it-IT");
    const generatedTime = generatedAt.toLocaleTimeString("it-IT", {
      hour: "2-digit",
      minute: "2-digit",
    });

    const safe = (value: unknown) =>
      String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");

    const completedRows = allRows.filter((row) => {
      const answer = answers[row.item.id];
      return (
        answer &&
        (answer.importance > 0 ||
          answer.current > 0 ||
          answer.fit > 0 ||
          answer.note.trim())
      );
    });

    const scoredRows = completedRows.map((row) => {
      const answer = answers[row.item.id] ?? emptyAnswer();
      return { ...row, answer, score: getItemScore(answer) };
    });
    const reportScore = scoreAverage(scoredRows.map((row) => row.score));

    const sortedOpportunities = [...scoredRows]
      .filter((row) => row.score > 0)
      .sort((a, b) => b.score - a.score);
    const priorityRows = sortedOpportunities.slice(0, 5);

    const distribution = scoredRows.reduce(
      (counts, row) => {
        if (row.score >= 70) counts.critical += 1;
        else if (row.score >= 40) counts.attention += 1;
        else counts.controlled += 1;
        return counts;
      },
      { critical: 0, attention: 0, controlled: 0 }
    );

    const distributionTotal = scoredRows.length;
    const percentage = (value: number) =>
      distributionTotal ? Math.round((value / distributionTotal) * 100) : 0;
    const criticalPct = percentage(distribution.critical);
    const attentionPct = percentage(distribution.attention);
    const controlledPct = Math.max(0, 100 - criticalPct - attentionPct);
    const criticalEnd = criticalPct;
    const attentionEnd = criticalPct + attentionPct;

    const topAreas = macroScores
      .filter((macro) => macro.answeredItems > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
    const topAreaText = topAreas.length
      ? topAreas.map((macro) => `${macro.title} (${macro.score}/100)`).join(", ")
      : "nessuna macro-area ancora sufficientemente compilata";

    const coverageText = progressPct >= 80
      ? "La copertura delle risposte è ampia e consente una lettura attendibile del quadro complessivo."
      : progressPct >= 50
        ? "La copertura è sufficiente per una prima diagnosi, ma le conclusioni andranno consolidate completando le voci mancanti."
        : "La compilazione è ancora parziale: le evidenze sono utili per orientare il confronto, non ancora per una diagnosi definitiva.";

    const collaborationText = reportScore >= 70
      ? "L’indice evidenzia un potenziale di collaborazione ampio: è opportuno costruire un piano coordinato, con responsabilità, KPI e verifiche periodiche."
      : reportScore >= 40
        ? "Il potenziale di collaborazione è selettivo: conviene concentrare l’intervento sulle aree ad alto impatto, evitando un progetto troppo esteso nella prima fase."
        : sortedOpportunities.length
          ? "L’indice complessivo è contenuto, ma non equivale a assenza di utilità. Le criticità puntuali emerse giustificano una collaborazione mirata, circoscritta ai presidi con maggiore gap e migliore coerenza d’intervento."
          : "L’indice complessivo è contenuto e non emergono ancora gap quantificabili. Prima di escludere una collaborazione è consigliabile completare le valutazioni e verificare le aree più sensibili con evidenze operative.";

    function recommendedAction(row: (typeof scoredRows)[number]) {
      const context = `${row.macro.title} ${row.category.title} ${row.item.text}`.toLowerCase();
      if (/revenue|pricing|tariff|adr|revpar|forecast|pickup|stagional/.test(context)) {
        return "Impostare una regola di pricing misurabile, un calendario di revisione e KPI revenue condivisi.";
      }
      if (/brand|posizion|sito|direct|conversion|marketing|target|promessa/.test(context)) {
        return "Chiarire posizionamento e proposta di valore, quindi tradurli in contenuti e percorso di prenotazione diretta.";
      }
      if (/prenot|channel|ota|booking|calendario|disponibil/.test(context)) {
        return "Mappare il flusso prenotativo, eliminare i passaggi manuali critici e definire controlli su disponibilità e canali.";
      }
      if (/propriet|direzione|report|accord|commercial|responsabil|customer service/.test(context)) {
        return "Formalizzare responsabilità, SLA, frequenza dei report e criteri di escalation verso proprietà e direzione.";
      }
      if (/foto|qualità|qualita|pulizi|ispezion|standard|servizi/.test(context)) {
        return "Definire standard verificabili, checklist, responsabilità e una cadenza di controllo della qualità erogata.";
      }
      if (/crm|centralino|lead|risposta/.test(context)) {
        return "Centralizzare contatti e richieste, assegnare tempi di risposta e monitorare conversione e richieste perse.";
      }
      return "Definire uno standard minimo, un responsabile, una scadenza e un indicatore con cui verificare il miglioramento.";
    }

    const averageMetric = (metric: keyof Answer) => {
      if (!scoredRows.length) return "0,0";
      const total = scoredRows.reduce((sum, row) => {
        const value = row.answer[metric];
        return sum + (typeof value === "number" ? value : 0);
      }, 0);
      return (total / scoredRows.length).toLocaleString("it-IT", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      });
    };

    const strengths = scoredRows
      .filter((row) => row.answer.current >= 2 && row.answer.importance >= 2)
      .sort((a, b) => b.answer.current - a.answer.current || b.answer.importance - a.answer.importance)
      .slice(0, 5);
    const highFitGaps = scoredRows
      .filter((row) => row.answer.fit >= 2 && row.answer.current <= 1)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);

    const rowsForContext = (pattern: RegExp) => sortedOpportunities
      .filter((row) => pattern.test(`${row.macro.title} ${row.category.title} ${row.item.text}`.toLowerCase()))
      .slice(0, 4);
    const commercialGaps = rowsForContext(/marketing|brand|posizion|sito|direct|ota|revenue|pricing|tariff|adr|revpar|forecast|pickup/);
    const governanceGaps = rowsForContext(/propriet|direzione|report|accord|responsabil|qualità|qualita|standard|customer service/);

    const namesOf = (rows: typeof scoredRows, fallback: string) =>
      rows.length ? rows.map((row) => row.item.text).join(", ") : fallback;

    const strengthText = strengths.length
      ? `I presidi relativamente più solidi sono ${namesOf(strengths, "")}. Vanno mantenuti e trasformati in standard documentati, così da non dipendere da singole persone.`
      : "Non emergono ancora presidi sufficientemente consolidati. La prima attività dovrebbe essere la definizione di standard minimi e responsabilità chiare.";
    const gapText = highFitGaps.length
      ? `Le aree dove il supporto esterno può produrre il miglior rapporto tra sforzo e risultato sono ${namesOf(highFitGaps, "")}. Qui il gap operativo è alto e la coerenza con un intervento Velora è concreta.`
      : "Non emergono gap ad alta coerenza sufficientemente netti; conviene validare i dati con un breve approfondimento operativo.";
    const commercialText = commercialGaps.length
      ? `Sul piano economico-commerciale richiedono attenzione ${namesOf(commercialGaps, "")}. Il rischio è perdere margine, domanda diretta o capacità di reagire alla stagionalità.`
      : "Il perimetro economico-commerciale appare relativamente presidiato oppure non ancora valutato in modo sufficiente.";
    const governanceText = governanceGaps.length
      ? `Sul piano di governance e qualità emergono ${namesOf(governanceGaps, "")}. È consigliabile collegare ogni attività a un responsabile, una frequenza di controllo e un KPI.`
      : "Non emergono criticità marcate di governance e qualità; resta utile formalizzare responsabilità e indicatori per proteggere la continuità del servizio.";

    const planStages = [
      {
        horizon: "0-30 giorni",
        title: "Priorità e responsabilità",
        rows: priorityRows.slice(0, 2),
        fallback: "Completare le valutazioni mancanti e validare i dati con proprietà e direzione.",
      },
      {
        horizon: "31-60 giorni",
        title: "Implementazione dei presidi",
        rows: priorityRows.slice(2, 4),
        fallback: "Formalizzare procedure, SLA e strumenti di controllo sulle aree selezionate.",
      },
      {
        horizon: "61-90 giorni",
        title: "Misurazione e consolidamento",
        rows: priorityRows.slice(4, 5),
        fallback: "Misurare risultati, correggere le deviazioni e consolidare gli standard efficaci.",
      },
    ];

    const planHtml = planStages.map((stage) => `
      <article class="plan-card">
        <div class="plan-horizon">${stage.horizon}</div>
        <h3>${stage.title}</h3>
        ${stage.rows.length
          ? `<ul>${stage.rows.map((row) => `<li><b>${safe(row.item.text)}:</b> ${safe(recommendedAction(row))}</li>`).join("")}</ul>`
          : `<p>${stage.fallback}</p>`}
      </article>
    `).join("");

    const valueRowsHtml = scoredRows.length
      ? scoredRows
          .map((row) => {
            const label = getScoreLabel(row.score);
            return `
              <tr>
                <td>
                  <strong>${safe(row.item.text)}</strong>
                  <small>${safe(row.macro.title)} · ${safe(row.category.title)}</small>
                </td>
                <td class="center compact-values">${row.answer.importance}</td>
                <td class="center compact-values">${row.answer.current}</td>
                <td class="center compact-values">${row.answer.fit}</td>
                <td class="center score-cell">${row.score}</td>
                <td><span class="status status-${row.score >= 70 ? "critical" : row.score >= 40 ? "attention" : "controlled"}">${safe(label.shortLabel)}</span></td>
                <td>${safe(row.answer.note || "-")}</td>
              </tr>
            `;
          })
          .join("") + `
            <tr class="total-row">
              <td>Media complessiva</td>
              <td class="center">${averageMetric("importance")}</td>
              <td class="center">${averageMetric("current")}</td>
              <td class="center">${averageMetric("fit")}</td>
              <td class="center">${reportScore}</td>
              <td colspan="2">${distribution.critical} critiche · ${distribution.attention} medie · ${distribution.controlled} basse</td>
            </tr>
          `
      : `<tr><td colspan="7" class="empty">Nessuna voce compilata.</td></tr>`;

    const priorityHtml = priorityRows.length
      ? priorityRows
          .map((row, index) => `
            <article class="priority-card">
              <div class="priority-number">${index + 1}</div>
              <div>
                <div class="priority-heading">
                  <strong>${safe(row.item.text)}</strong>
                  <span>${row.score}/100</span>
                </div>
                <small>${safe(row.macro.title)} · ${safe(row.category.title)}</small>
                <p><b>Perché intervenire:</b> importanza ${row.answer.importance}/3, presidio attuale ${row.answer.current}/3, coerenza Velora ${row.answer.fit}/3.${row.answer.note ? ` Evidenza rilevata: ${safe(row.answer.note)}.` : ""}</p>
                <p><b>Prima azione:</b> ${safe(recommendedAction(row))}</p>
              </div>
            </article>
          `)
          .join("")
      : `<div class="empty-box">Non sono ancora disponibili priorità operative. Completare almeno le voci principali per ottenere una lettura consulenziale.</div>`;

    const reportCohorts = [...new Map(rateQuotes.map((quote) => [rateCohortKey(quote), rateCohortLabel(quote)])).entries()];
    const reportCohort = selectedRateCohort && reportCohorts.some(([key]) => key === selectedRateCohort) ? selectedRateCohort : reportCohorts[0]?.[0] ?? "";
    const reportQuotes = reportCohort ? latestRateQuotes(rateQuotes, reportCohort) : [];
    const reportToday = new Date();
    const reportMonths = futureMonthKeys(reportToday);
    const reportChannels = activeAuditData.otaPresence;
    const monthlyTable = (channels: typeof reportChannels) => `<table><thead><tr><th>Mese</th>${channels.map((channel) => `<th>${safe(channel.platform)}</th>`).join("")}</tr></thead><tbody>${reportMonths.map((month) => `<tr><td><b>${safe(new Date(`${month}-01T12:00:00Z`).toLocaleDateString("it-IT", { month: "short", year: "numeric", timeZone: "UTC" }))}</b></td>${channels.map((channel) => { const cell = monthlyRateCell(rateQuotes, month, channel.id); return `<td>${cell.average === null ? "n.d." : `<b>€ ${cell.average.toFixed(2)}</b><small>${cell.count} rilevazione/i · ${cell.verified} validate automaticamente${cell.deltaPct === null ? " · Δ n.d." : ` · Δ ${cell.deltaPct > 0 ? "+" : ""}${cell.deltaPct.toFixed(1)}% (${cell.matched})`}</small>`}</td>`; }).join("")}</tr>`).join("")}</tbody></table>`;
    const seededSamples = "monthlySamples" in activeAuditData.pricingAudit
      ? activeAuditData.pricingAudit.monthlySamples : [];
    const seededComparisons = "comparisonSamples" in activeAuditData.pricingAudit
      ? activeAuditData.pricingAudit.comparisonSamples : [];
    const manualComparisons = buildRateComparisonRows(rateQuotes, todayLocalIso());
    const otaDistributionAsymmetries = pilotDistributionAsymmetries(browserPilotResult);
    const otaDistributionHtml = otaDistributionAsymmetries.length ?
      "<h2>Asimmetrie distributive tra OTA</h2>" +
      "<p>Confronto effettuato sulle stesse date e soltanto su tipologie/unità con tariffa frontend validata. Le differenze sono fatti osservati; le possibili cause tecniche vanno verificate prima di attribuirle a channel manager o PMS.</p>" +
      "<table><thead><tr><th>Date</th><th>OTA</th><th>Tipologie visibili</th><th>Riferimento massimo</th><th>Riscontro / opportunità</th></tr></thead><tbody>" +
      otaDistributionAsymmetries.map((item)=>
        "<tr><td>"+safe(item.checkin)+" → "+safe(item.checkout)+"</td><td><b>"+safe(item.otaLabel)+"</b></td><td>"+String(item.unitCount)+
        (item.units.length ? "<small>"+safe(item.units.join(" · "))+"</small>" : "")+"</td><td>"+String(item.maxUnitCount)+
        "<small>"+safe(item.referenceChannels.join(", "))+"</small></td><td>"+safe(item.finding)+"</td></tr>"
      ).join("") + "</tbody></table>" : "";
    const numericPricingRows = [
      ...seededComparisons.map((sample) => `<tr><td>${safe(sample.stay)}</td><td><b>${safe(reportChannels.find((channel) => channel.id === sample.otaId)?.platform || (sample.otaId === "sito" ? "Sito diretto" : sample.otaId))}</b></td><td>${safe(sample.roomType)}</td><td class="center"><b>€ ${sample.nightly.toFixed(2)}</b></td><td class="center">—</td><td class="center">${safe(sample.delta)}</td><td>${safe(sample.conditions)}</td></tr>`),
      ...manualComparisons.map(({ quote, nightly, bookingNightly, deltaPct }) => `<tr><td>${safe(quote.stayDate)}</td><td><b>${safe(reportChannels.find((channel) => channel.id === quote.otaId)?.platform || quote.otaId)}</b></td><td>${safe(quote.roomType)}${quote.unitId ? `<small>Unità verificata: ${safe(quote.unitId)}</small>` : "<small>Unità non verificata</small>"}</td><td class="center"><b>${safe(observedRateLabel(nightly,quote.currency||"EUR"))}</b></td><td class="center">${bookingNightly === null ? "—" : safe(observedRateLabel(bookingNightly,"EUR"))}</td><td class="center">${quote.currency==="USD"?"USD, non confrontabile":deltaPct === null ? "n.d." : quote.otaId === "booking" ? "Base" : `${deltaPct > 0 ? "+" : ""}${deltaPct.toFixed(1)}%`}</td><td>${safe(`${quote.ratePlan ? quote.ratePlan + "; " : ""}${quote.refund}; ${quote.board}; ${quote.audience}; ${quote.taxes}`)}${quote.origin === "browser-assisted" ? `<small>Letta dal Chrome normale su comando · ${safe(quote.manualListingTitle || "identità da verificare")} · URL: ${safe(quote.sourceUrl)}</small>` : quote.origin === "manual" ? `<small>Rilevazione manuale · ${safe(quote.manualListingTitle || "identità dichiarata dall’operatore")} · URL: ${safe(quote.sourceUrl)}</small>` : ""}${quote.comparisonWarning ? `<small>${safe(quote.comparisonWarning)}</small>` : ""}</td></tr>`),
    ];
    const reportListing=otaContentSnapshots.find(item=>item.otaId==="expedia");
    const presentationReport=reportListing ? `<h2>Presentazione e contenuti OTA</h2>
      <p>Campione Expedia acquisito nel browser: i conteggi non coprono necessariamente tutta la galleria. Identità e corrispondenza con Booking non si presumono.</p>
      <table><thead><tr><th>Area</th><th>Rilevazione</th></tr></thead><tbody>
      <tr><td>Nome</td><td>${safe(activeAuditData.name)} / ${safe(reportListing.propertyName)} · ${reportListing.identityVerified?"identità dichiarata verificata":"verifica identità richiesta"}</td></tr>
      <tr><td>Camere</td><td>${reportListing.roomCount} tipologie Expedia nel campione; abbinamento alle unità Booking da validare</td></tr>
      <tr><td>Foto</td><td>${reportListing.visibleImageCount===null?"Non campionate":reportListing.visibleImageCount+" immagini caricate nella pagina"} · confronto integrale non disponibile</td></tr>
      <tr><td>Servizi</td><td>${safe(reportListing.visibleServices.join(" · ")||"Non rilevati nel campione")}</td></tr>
      <tr><td>Descrizione</td><td>${safe(reportListing.descriptionExcerpt||"Snippet non disponibile")}</td></tr>
      </tbody></table>` : "";
    const vrboReportListing=otaContentSnapshots.find(item=>item.otaId==="vrbo");
    const vrboPresentationReport=vrboReportListing
      ? `<h2>Presentazione Vrbo · campione osservato</h2>
        <p>Identità e contenuti osservati nella scheda Vrbo visibile nel browser, non confronto integrale con Booking.</p>
        <table><tbody>
          <tr><td>Nome Vrbo</td><td>${safe(vrboReportListing.propertyName)} · ${vrboReportListing.identityVerified?"identità dichiarata verificata":"identità da verificare"}</td></tr>
          <tr><td>Totale alloggio</td><td>${vrboReportListing.roomCount?"1 preventivo esplicito letto":"Nessun preventivo verificabile"}</td></tr>
          <tr><td>Fotografie</td><td>${vrboReportListing.visibleImageCount===null?"non campionate":vrboReportListing.visibleImageCount+" foto caricate nel campione"}</td></tr>
          <tr><td>Servizi</td><td>${safe(vrboReportListing.visibleServices.join(" · ")||"Non rilevati")}</td></tr>
          <tr><td>Descrizione</td><td>${safe(vrboReportListing.descriptionExcerpt||"Non rilevata")}</td></tr>
        </tbody></table>` : "";
    const holiduReportListing=otaContentSnapshots.find(item=>item.otaId==="holidu");
    const holiduPresentationReport=holiduReportListing
      ? `<h2>Presentazione Holidu · campione osservato</h2>
        <p>Risultati della pagina Holidu già visibile nel browser. Un redirect a un'altra OTA non è considerato tariffa Holidu.</p>
        <table><tbody>
          <tr><td>Nome Holidu</td><td>${safe(holiduReportListing.propertyName)} · ${holiduReportListing.identityVerified?"identità dichiarata verificata":"identità da verificare"}</td></tr>
          <tr><td>Totale alloggio</td><td>${holiduReportListing.roomCount?"1 preventivo esplicito letto":"Nessun preventivo verificabile"}</td></tr>
          <tr><td>Fotografie</td><td>${holiduReportListing.visibleImageCount===null?"non campionate":holiduReportListing.visibleImageCount+" foto caricate nel campione"}</td></tr>
          <tr><td>Servizi</td><td>${safe(holiduReportListing.visibleServices.join(" · ")||"Non rilevati")}</td></tr>
          <tr><td>Descrizione</td><td>${safe(holiduReportListing.descriptionExcerpt||"Non rilevata")}</td></tr>
        </tbody></table>` : "";
    const numericPricingHtml = otaDistributionHtml + presentationReport + vrboPresentationReport + holiduPresentationReport + `<h2>Tariffe puntuali e delta tra OTA</h2><p>Prezzi finali osservati per notte (totale / notti), non ADR realizzato. Δ = (altra OTA / Booking − 1) × 100. Il confronto richiede stessa unità fisica verificata, date, durata, ospiti, trattamento, cancellazione, pubblico, imposte e giorno di rilevazione. “n.d.” significa non confrontabile, non prezzo zero.</p><table><thead><tr><th>Data</th><th>Canale</th><th>Tipologia</th><th>€/notte</th><th>Booking base</th><th>Δ</th><th>Condizioni / limite</th></tr></thead><tbody>${numericPricingRows.join("") || `<tr><td colspan="7">Nessun preventivo datato registrato. La tabella descrittiva sotto resta disponibile.</td></tr>`}</tbody></table>`;
    const seededCell = (sample: { low?: number; high?: number; scope?: string; status?: string }) =>
      sample.low === undefined || sample.high === undefined ? safe(sample.status || "Non campionato")
        : `<b>€${sample.low.toFixed(2)}${sample.low === sample.high ? "" : `–€${sample.high.toFixed(2)}`}/notte</b><small>${safe(sample.scope || "")}</small>`;
    const seededPricingHtml = seededSamples.length ? `<h2>Range osservato per tipologia e mese</h2><p>Campioni pubblici con date e durata indicati in tabella. Gli estremi riguardano soltanto le tipologie e i piani effettivamente quotati; non sono ADR realizzato né media mensile. Una tariffa di calendario priva di preventivo confermato è soltanto indicativa.</p><table><thead><tr><th>Mese / date</th><th>Diretto</th><th>Booking</th><th>Altre OTA</th><th>Delta</th></tr></thead><tbody>${seededSamples.map((sample) => `<tr><td><b>${safe(sample.month)}</b><small>${safe(sample.stay)}</small></td><td>${seededCell(sample.direct)}</td><td>${seededCell(sample.booking)}</td><td>${safe(sample.other)}</td><td>${safe(sample.delta)}</td></tr>`).join("")}</tbody></table><p>Nessun delta numerico senza conferma della stessa unità fisica, date, cancellazione, trattamento, imposte e pubblico. L'assenza di un prezzo nel campione non prova la chiusura stagionale.</p>` : "";
    const manualPricingHtml = rateQuotes.length ? `<h2>Rilevazioni tariffarie registrate</h2><p><b>Non è ADR realizzato.</b> Comprende rilevazioni automatiche del browser pilot (validate oppure marcate da verificare) e inserimenti manuali; la tabella mostra la media dei preventivi per notte nel campione omogeneo. ${reportCohort ? `Condizioni confrontate: ${safe(reportCohorts.find(([key]) => key === reportCohort)?.[1] || "")}.` : "Nessuna quotazione omogenea inserita."} Il delta richiede anche un ID di unità fisica verificato e coincidente.</p>${monthlyTable(reportChannels.slice(0, 5))}${monthlyTable(reportChannels.slice(5))}<p>Una o poche date non rappresentano tutto il mese. I prezzi possono variare dopo la rilevazione.</p>` : "";
    const commercialReportHtml = isWebAudit ? `<section class="page-break"><h2>Politiche commerciali e tariffarie per OTA</h2><p>Rilevazione pubblica: i piani e gli sconti sono validi soltanto per date, camera e pubblico consultati. Una scheda presente non dimostra inventario vendibile su tutto il calendario. ${safe(activeAuditData.pricingAudit.method)}</p><table><thead><tr><th style="width:17%">Canale</th><th>Tariffe, promozioni e limiti del riscontro</th></tr></thead><tbody><tr><td><b>Sito diretto</b></td><td>${safe(answers["audit-policy-direct"]?.note || "Non verificato")}</td></tr>${reportChannels.map((channel) => `<tr><td><b>${safe(channel.platform)}</b></td><td>${safe(answers[`audit-policy-${channel.id}`]?.note || "Non verificato")}</td></tr>`).join("")}</tbody></table>${numericPricingHtml}${seededPricingHtml}${manualPricingHtml}</section>` : "";
    const reputation = browserPilotResult?.propertyId === activeAuditData.id ? browserPilotResult.reputation : undefined;
    const photoAudit = browserPilotResult?.propertyId === activeAuditData.id ? browserPilotResult.photoAudit : undefined;
    const reputationStrengthRows = (reputation?.strengths || []).map((entry) =>
      `<tr><td><b>${safe(entry.theme)}</b></td><td>${entry.count}</td><td>${safe((entry.phrases || []).slice(0, 3).join(" · ") || "—")}</td><td>${safe((entry.examples || []).slice(0, 2).join(" · ") || "Nessun esempio disponibile")}</td></tr>`
    ).join("");
    const reputationWeakRows = (reputation?.weaknesses || []).map((entry) =>
      `<tr><td><b>${safe(entry.theme)}</b></td><td>${entry.count}</td><td>${safe((entry.phrases || []).slice(0, 3).join(" · ") || "—")}</td><td>${safe((entry.examples || []).slice(0, 2).join(" · ") || "Nessun esempio disponibile")}</td><td>${safe(entry.action || "Approfondire il tema")}</td></tr>`
    ).join("");
    const reputationRecurringThemes = (reputation?.recurringThemes || []).map((entry) => {
      const phrases = (entry.phrases || []).slice(0, 3).join(" · ");
      return `${entry.theme} — ${entry.sentiment === "negativo" ? "negativo" : "positivo"} · ${entry.count} recensioni${phrases ? " · " + phrases : ""}`;
    }).join(" | ");
    const isolatedSignals = (reputation?.isolatedSignals || []).map((entry) => entry.theme + (entry.examples?.length ? ": " + entry.examples[0] : "")).join(" · ");
    const reputationReportHtml = isWebAudit ? `<section class="page-break"><h2>Reputazione online e qualità fotografica</h2>
      <p><b>Google:</b> ${reputation?.rating ? safe(String(reputation.rating) + "/5") : "rating non rilevato"}${reputation?.reviewCount ? " · " + safe(String(reputation.reviewCount)) + " recensioni visibili" : ""}. Campione qualitativo: ${safe(String(reputation?.sampleSize || 0))} recensioni. Le ricorrenze descrivono il campione pubblico analizzato, non l\'intero corpus.</p>
      ${reputationRecurringThemes ? `<p><b>Temi e aspetti ricorrenti:</b> ${safe(reputationRecurringThemes)}</p>` : ""}
      <h3>Punti di forza ricorrenti</h3>
      ${reputationStrengthRows ? `<table><thead><tr><th>Tema</th><th>Ricorrenze</th><th>Espressioni ricorrenti</th><th>Esempi dal campione</th></tr></thead><tbody>${reputationStrengthRows}</tbody></table>` : "<p>Nessun tema positivo ricorrente classificato automaticamente.</p>"}
      <h3>Criticità ricorrenti</h3>
      ${reputationWeakRows ? `<table><thead><tr><th>Tema</th><th>Ricorrenze</th><th>Espressioni ricorrenti</th><th>Esempi dal campione</th><th>Azione operativa</th></tr></thead><tbody>${reputationWeakRows}</tbody></table>` : "<p>Nessuna criticità ricorrente classificata automaticamente.</p>"}
      <h3>Segnalazioni isolate da monitorare</h3>
      <p>${safe(isolatedSignals || "Nessuna segnalazione isolata significativa nel campione.")}</p>
      <h3>Audit fotografico frontend</h3>
      <p><b>Indice tecnico/editoriale:</b> ${photoAudit?.score ? safe(String(photoAudit.score) + "/10") : "non rilevato"}${photoAudit?.imageCount !== undefined ? " · " + safe(String(photoAudit.imageCount)) + " immagini rilevanti" : ""}${photoAudit?.highResolutionCount !== undefined ? " · " + safe(String(photoAudit.highResolutionCount)) + " ad alta risoluzione" : ""}.</p>
      <p>${safe(photoAudit?.evidence || answers["audit-photo-score"]?.note || "Audit fotografico non ancora disponibile.")}</p>
      ${(photoAudit?.strengths || []).length ? `<p><b>Punti di forza fotografici:</b> ${safe((photoAudit?.strengths || []).join(" "))}</p>` : ""}
      ${(photoAudit?.gaps || []).length ? `<p><b>Gap fotografici:</b> ${safe((photoAudit?.gaps || []).join(" "))}</p>` : ""}
      ${(photoAudit?.actions || []).length ? `<p><b>Azioni consigliate:</b> ${safe((photoAudit?.actions || []).join(" "))}</p>` : ""}
    </section>` : "";
    const bookingStatus = answers["audit-booking-engine"]?.auditStatus || "unverified";
    const bookingProvider = answers["audit-booking-engine-provider"]?.note || browserPilotResult?.bookingEngine?.provider || "Fornitore non identificato";
    const bookingUrl = answers["audit-booking-engine-url"]?.note || browserPilotResult?.bookingEngine?.url || "URL non disponibile";
    const bookingMode = answers["audit-booking-engine-mode"]?.note || browserPilotResult?.bookingEngine?.mode || "Non verificato";
    const bookingEvidence = answers["audit-booking-engine-evidence"]?.note || browserPilotResult?.bookingEngine?.evidence || "Nessun riscontro registrato";
    const bookingStatusLabel = bookingStatus === "present" ? bookingProvider === "Fornitore non identificato" ? "Percorso di prenotazione rilevato; fornitore non confermato" : "Fornitore identificato" : bookingStatus === "partial" ? "Percorso di prenotazione rilevato; fornitore non confermato" : bookingStatus === "missing" ? "Percorso di prenotazione non rilevato nel campione" : "Non verificato";
    const directReportAudit=browserPilotResult?.propertyId===activeAuditData.id
      ?browserPilotResult.directCommercialAudit:undefined;
    const directReportSummary=directReportAudit
      ? '<h3>Audit commerciale sito diretto</h3><p>'
        +safe(String(directReportAudit.samples?.length||0))+' finestre testate; '
        +safe(String(directReportAudit.verifiedQuotes?.length||0))+' preventivi verificati. '
        +'Gli importi osservati ma non verificati sono esclusi dai delta.</p>'
        + (directReportAudit.samples||[]).slice(0,4).map(s=>
          '<p>'+safe(s.checkin+' → '+s.checkout)+' · '
          +safe(String(s.guests))+' ospiti · '+safe(s.status)
          +' · '+safe(s.availability||'Disponibilità non verificata')+'</p>').join('')
      :'<p>Audit commerciale del booking engine non ancora eseguito.</p>';
    const bookingEngineReportHtml = isWebAudit ? `<section><h2>Booking engine e fornitore del canale diretto</h2><table><tbody><tr><th style="width:25%">Esito</th><td>${safe(bookingStatusLabel)}</td></tr><tr><th>Fornitore</th><td><b>${safe(bookingProvider)}</b></td></tr><tr><th>Percorso</th><td>${safe(bookingMode)}</td></tr><tr><th>URL di prova</th><td>${safe(bookingUrl)}</td></tr><tr><th>Riscontro</th><td>${safe(bookingEvidence)}</td></tr></tbody></table><p>Un dominio riconosciuto identifica il fornitore del percorso pubblico, ma non prova che disponibilità, pagamento e checkout funzionino. Un sito ospitato direttamente dal fornitore va registrato anche se non esiste un dominio ufficiale separato.</p>${directReportSummary}</section>` : "";
    const pilotObservations = browserPilotResult?.propertyId === activeAuditData.id ? browserPilotResult.observations : [];
    const pilotStatusLabels: Record<string, string> = { source_missing: "Scheda non individuata", source_not_retested: "Scheda non ritestata nel test rapido", date_adapter_missing: "Date non applicabili automaticamente", robots_denied: "Accesso automatico non consentito", robots_unavailable: "Regole di accesso non verificabili", blocked: "Blocco o verifica del portale", rate_limited: "Portale temporaneamente limitato", empty_page: "Pagina non leggibile", dates_unconfirmed: "Date non confermate", dated_search_inconclusive: "Ricerca datata non conclusiva", no_public_rate: "Nessuna tariffa pubblica rilevata", needs_human_review: "Preventivo da verificare", not_verified_present: "Pagina OTA rilevata · identità da confermare", existing_unverified: "Pagina OTA nota · identità da riconfermare", quote_candidates: "Tariffe rilevate e strutturate", quote_candidates_unverified: "Prezzi rilevati, attribuzione da completare", http_error: "Errore HTTP", navigation_error: "Errore di navigazione", login_required: "Login richiesto · nessun prezzo usato", portal_redirect: "Reindirizzamento a un altro portale · tariffe escluse" };
    const pilotChannelIds = [...new Set(pilotObservations.map((item) => item.otaId))];
    const pilotRows = pilotChannelIds.map((otaId) => {
      const entries = pilotObservations.filter((item) => item.otaId === otaId);
      const counts = [...new Set<string>(entries.map((item) => item.status))].map((status) => `${pilotStatusLabels[status] || status}: ${entries.filter((item) => item.status === status).length}`).join("; ");
      const example = entries.find((item) => item.evidence)?.evidence || "Nessuna prova specifica disponibile.";
      const platform = reportChannels.find((channel) => channel.id === otaId)?.platform || (otaId === "sito" ? "Sito diretto" : otaId);
      return `<tr><td><b>${safe(platform)}</b></td><td class="center">${entries.length}</td><td>${safe(counts)}</td><td>${safe(example)}</td></tr>`;
    });
    const pilotProfileEntries = browserPilotResult?.propertyId === activeAuditData.id
      ? Object.entries(browserPilotResult.otaProfiles || {})
      : [];
    const pilotProfileTableHtml = pilotProfileEntries.length
      ? `<h3>Profili OTA e metasearch</h3><p>Per i portali che non espongono una tariffa camera direttamente comparabile, Velora conserva comunque la scheda pubblica, le metriche reputazionali e gli eventuali link commerciali. I prezzi generici visibili non entrano nel delta.</p><table><thead><tr><th>Canale</th><th>Stato</th><th>Rating</th><th>Recensioni</th><th>Raccomandazione</th><th>Link commerciali / prova</th></tr></thead><tbody>${pilotProfileEntries.map(([otaId, profile]) => {
          const platform = reportChannels.find((channel) => channel.id === otaId)?.platform || otaId;
          const rating = Number.isFinite(profile.rating) && Number.isFinite(profile.ratingScale)
            ? Number(profile.rating).toFixed(1) + "/" + Number(profile.ratingScale).toFixed(0)
            : "n.d.";
          const recommendation = Number.isFinite(profile.recommendationRate)
            ? Number(profile.recommendationRate).toFixed(1) + "%"
            : "n.d.";
          const commercial = (profile.commercialHosts || []).slice(0, 8).join(", ");
          const visiblePrices = (profile.visiblePrices || []).slice(0, 8).map((item) => "€" + Number(item.amount).toFixed(2)).join(" · ");
          const profileProof = [profile.evidence || "", visiblePrices ? "Prezzi EUR visibili: " + visiblePrices + " (non attribuiti a camera/date)" : "", commercial ? "Link commerciali: " + commercial : ""].filter(Boolean).join(" · ");
          return `<tr><td><b>${safe(platform)}</b></td><td>${safe(profile.status)}</td><td>${safe(rating)}</td><td>${safe(profile.reviewCount ? String(profile.reviewCount) : "n.d.")}</td><td>${safe(recommendation)}</td><td>${safe(profileProof || "Nessun dettaglio aggiuntivo")}</td></tr>`;
        }).join("")}</tbody></table>`
      : "";
    const pilotQuoteRows = pilotEligiblePriceObservations(
      browserPilotResult?.propertyId===activeAuditData.id?browserPilotResult:null
    ).flatMap((observation) =>
      (observation.quotes || [])
        .map((quote) => ({ observation, quote }))
    );
    const pilotQuoteTableHtml = pilotQuoteRows.length
      ? `<h3>Tariffe rilevate automaticamente</h3><p>Per ogni OTA Velora normalizza il dato in €/notte e totale soggiorno senza cambiare la durata richiesta. Il report distingue il valore realmente mostrato dal portale da quello calcolato matematicamente; questo evita errori con minimum stay e portali che mostrano solo il totale.</p><table><thead><tr><th>Canale</th><th>Date</th><th>Camera / piano</th><th>€/notte</th><th>Totale soggiorno</th><th>Condizioni</th><th>Stato</th></tr></thead><tbody>${pilotQuoteRows.slice(0,120).map(({ observation, quote }) => {
          const platform = reportChannels.find((channel) => channel.id === observation.otaId)?.platform || observation.otaId;
          const roomStatus = quote.roomMatchStatus === "booking-reference"
            ? "REFERENCE BOOKING"
            : quote.roomMatchStatus === "same-room"
              ? "STESSA CAMERA DELLA REFERENCE BOOKING"
              : quote.roomMatchStatus === "different-room-fallback"
                ? "ATTENZIONE: CAMERA DIVERSA DALLA REFERENCE BOOKING"
                : "";
          const conditions = [quote.ratePlan, quote.board, quote.refund, quote.taxes, quote.priceDerivation, quote.comparisonWarning].filter(Boolean).join(" · ");
          const roomAndPlan = [quote.roomType || "Da verificare", quote.ratePlan, roomStatus].filter(Boolean).join(" · ");
          const nightly = Number(quote.nightlyRate ?? (quote.total / Math.max(1, quote.nights)));
          const nightlyLabel = quote.displayedBasis === "nightly" ? "mostrato" : quote.displayedBasis === "stay-total" ? "calcolato dal totale" : "normalizzato";
          const totalLabel = quote.displayedBasis === "stay-total" ? "mostrato" : quote.displayedBasis === "nightly" ? "calcolato" : "registrato";
          return `<tr><td><b>${safe(platform)}</b></td><td>${safe(observation.checkin)} → ${safe(observation.checkout)}</td><td>${safe(roomAndPlan)}</td><td><b>€${nightly.toFixed(2)}</b><small>${safe(nightlyLabel)}</small></td><td><b>€${Number(quote.total).toFixed(2)}</b><small>${safe(totalLabel)} · ${quote.nights} notti</small></td><td>${safe(conditions)}</td><td>${quote.verified ? "Camera e prezzo validati dal parser" : "Prezzo rilevato · attribuzione da completare"}</td></tr>`;
        }).join("")}</tbody></table>`
      : "";
    const pilotReportHtml = isWebAudit && (pilotObservations.length || pilotProfileEntries.length) ? `<section class="page-break"><h2>Verifiche automatiche locali: esiti e limiti</h2><p>Prova eseguita il ${safe(browserPilotResult?.createdAt || "data non disponibile")}. ${pilotObservations.length} controlli su date future; ${new Set(pilotObservations.map((item) => item.month)).size} mesi campionati; ${pilotProfileEntries.length} profili OTA/metasearch analizzati. I prezzi rilevati automaticamente vengono conservati con data, canale e condizioni osservate; i delta restano esclusi finché le unità non sono comparabili con certezza.</p>${pilotObservations.length ? `<table><thead><tr><th>Canale</th><th>Mesi</th><th>Esiti</th><th>Motivo principale</th></tr></thead><tbody>${pilotRows.join("")}</tbody></table>` : ""}${pilotProfileTableHtml}${pilotQuoteTableHtml}<p>Il file JSON locale conserva date, URL, profili pubblici ed eventuali righe tariffarie di ogni controllo.</p></section>` : "";

    const coverageTable = (channels: typeof reportChannels) => '<table><thead><tr><th>Mese futuro</th>' + channels.map((channel) => '<th>' + safe(channel.platform) + '</th>').join('') + '</tr></thead><tbody>' + reportMonths.map((month) => '<tr><td><b>' + safe(new Date(month + '-01T12:00:00Z').toLocaleDateString('it-IT', { month: 'short', year: 'numeric', timeZone: 'UTC' })) + '</b></td>' + channels.map((channel) => {
      const status = monthlyCoverageSummary(reportQuotes, availabilityProbes, month, channel.id, browserPilotResult);
      return '<td>' + safe(status) + '</td>';
    }).join('') + '</tr>').join('') + '</tbody></table>';
    const futurePromotions = rateQuotes.filter((quote) => quote.stayDate >= todayLocalIso() && quote.promotionKind && !['Non verificata', 'Nessuna visibile'].includes(quote.promotionKind));
    const futureGaps = availabilityProbes.filter((probe) => probe.stayDate >= todayLocalIso() && probe.status !== 'blocked');
    const coverageReportHtml = isWebAudit ? '<section class="page-break"><h2>Copertura delle vendite future per OTA</h2><p>Periodo dalla data del report alla fine dell’anno successivo. Le celle non verificate NON significano vendite chiuse. Una data senza prezzo non prova da sola una chiusura: verificare camere esaurite, minimum stay, booking window, restrizioni e problemi del portale.</p>' + coverageTable(reportChannels.slice(0, 5)) + coverageTable(reportChannels.slice(5)) + '<p><b>Indicatore commerciale:</b> ' + (futureGaps.length ? 'Sono state registrate ' + futureGaps.length + ' date future con prezzo non mostrato o calendario non aperto. Controllare in extranet l’apertura delle vendite e la sincronizzazione prima di definire il periodo non commercializzato.' : 'Non sono ancora state documentate date future con prezzo assente o calendario non aperto. Servono prove per canale e data per valutare l’anticipo di vendita.') + '</p><h2>Promozioni osservate su tariffe future</h2><p>' + (futurePromotions.length ? futurePromotions.map((quote) => safe((reportChannels.find((channel) => channel.id === quote.otaId)?.platform || quote.otaId) + ' · ' + quote.stayDate + ' · ' + promotionSummary(quote))).join('<br/>') : 'Nessuno sconto specifico della struttura confermato su una tariffa futura nel campione registrato. Last minute, Genius, mobile e member restano da verificare per data e pubblico.') + '</p><p>Fonte, data, camera e condizioni di ogni prova sono conservate nella scheda locale ed esportabili in JSON. Una campagna generica del portale non equivale a sconto applicato a questa struttura.</p></section>' : '';

    let html = `
      <!doctype html>
      <html lang="it">
        <head>
          <meta charset="utf-8" />
          <title>${isWebAudit ? "Report Audit Web e Frontend" : isQuickHotelBb ? "Report Analisi rapida Hotel e B&B" : "Report Autovalutazione Velora"}</title>
          <style>
            @page {
              size: A4;
              margin: 12mm;
            }

            * {
              box-sizing: border-box;
            }

            body {
              margin: 0;
              background: #ffffff;
              color: #1f2937;
              font-family: Arial, Helvetica, sans-serif;
              font-size: 9.5px;
              line-height: 1.35;
            }

            .cover {
              border-bottom: 4px solid #C8A96B;
              padding-bottom: 14px;
              margin-bottom: 14px;
            }

            .eyebrow {
              color: #C8A96B;
              font-size: 11px;
              font-weight: 800;
              letter-spacing: 0.22em;
              text-transform: uppercase;
              margin-bottom: 10px;
            }

            h1 {
              color: #23124A;
              font-size: 25px;
              line-height: 1.1;
              margin: 0 0 12px;
            }

            h2 {
              color: #23124A;
              font-size: 16px;
              margin: 18px 0 8px;
              padding-bottom: 5px;
              border-bottom: 1px solid #e5e7eb;
              break-after: avoid;
              page-break-after: avoid;
            }

            .subtitle {
              color: #475569;
              font-size: 10.5px;
              max-width: 760px;
            }

            .grid {
              display: grid;
              grid-template-columns: repeat(4, 1fr);
              gap: 7px;
              margin: 12px 0;
            }

            .card {
              border: 1px solid #e5e7eb;
              border-radius: 10px;
              padding: 9px;
              background: #f8fafc;
            }

            .card-label {
              color: #64748b;
              font-size: 10px;
              text-transform: uppercase;
              letter-spacing: 0.12em;
              font-weight: 700;
            }

            .card-value {
              color: #23124A;
              font-size: 17px;
              font-weight: 800;
              margin-top: 4px;
            }

            .info {
              display: grid;
              grid-template-columns: repeat(3, 1fr);
              gap: 6px 14px;
              margin-top: 12px;
            }

            .info div {
              border-bottom: 1px solid #e5e7eb;
              padding-bottom: 4px;
            }

            .info span {
              display: block;
              color: #64748b;
              font-size: 10px;
              text-transform: uppercase;
              letter-spacing: 0.12em;
              font-weight: 700;
            }

            .info strong {
              display: block;
              color: #111827;
              font-size: 10.5px;
              margin-top: 2px;
            }

            table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 7px;
              page-break-inside: auto;
            }

            thead {
              display: table-header-group;
            }

            th {
              background: #1F4E78;
              color: #ffffff;
              text-align: left;
              font-size: 7.2px;
              text-transform: uppercase;
              letter-spacing: 0.04em;
              padding: 5px 4px;
              border: 1px solid #d5d9dd;
            }

            td {
              border: 1px solid #d5d9dd;
              padding: 3.5px 4px;
              vertical-align: middle;
            }

            tr {
              page-break-inside: avoid;
            }

            tbody tr:nth-child(even):not(.total-row) td {
              background: #f1f3f5;
            }

            td:first-child strong {
              color: #172033;
              font-size: 9.2px;
            }

            td span {
              color: #64748b;
              font-size: 7.5px;
            }

            td small, .priority-card small {
              display: block;
              color: #64748b;
              font-size: 7.5px;
              margin-top: 2px;
            }

            .center {
              text-align: center;
            }

            .badge {
              display: inline-block;
              border: 1px solid #C8A96B;
              border-radius: 999px;
              color: #23124A;
              background: #fbf7ed;
              padding: 3px 8px;
              font-size: 10px;
              font-weight: 700;
            }

            .summary-box {
              border-left: 5px solid #C8A96B;
              background: #f8fafc;
              padding: 14px 16px;
              border-radius: 12px;
              margin-top: 14px;
            }

            .analysis-grid {
              display: grid;
              grid-template-columns: 1.45fr .75fr;
              gap: 14px;
              align-items: start;
              break-inside: avoid;
              page-break-inside: avoid;
            }

            .analysis-copy p {
              margin: 0 0 8px;
            }

            .analysis-copy .focus {
              border-left: 4px solid #C8A96B;
              background: #fbf7ed;
              border-radius: 8px;
              padding: 10px 12px;
            }

            .pie-panel {
              border: 1px solid #e5e7eb;
              border-radius: 14px;
              padding: 12px;
              text-align: center;
              page-break-inside: avoid;
            }

            .pie {
              width: 118px;
              height: 118px;
              margin: 2px auto 10px;
              border-radius: 50%;
              background: ${distributionTotal ? `conic-gradient(#B42318 0 ${criticalEnd}%, #D69E2E ${criticalEnd}% ${attentionEnd}%, #15803D ${attentionEnd}% 100%)` : "#e5e7eb"};
              position: relative;
            }

            .pie::after {
              content: "${distributionTotal}";
              position: absolute;
              inset: 27px;
              display: grid;
              place-items: center;
              border-radius: 50%;
              background: white;
              color: #23124A;
              font-size: 20px;
              font-weight: 800;
            }

            .legend {
              display: grid;
              gap: 5px;
              text-align: left;
            }

            .legend-row {
              display: grid;
              grid-template-columns: 8px 1fr auto;
              gap: 6px;
              align-items: center;
            }

            .dot { width: 8px; height: 8px; border-radius: 50%; }
            .critical { background: #B42318; }
            .attention { background: #D69E2E; }
            .controlled { background: #15803D; }

            .compact-values, .score-cell {
              white-space: nowrap;
              font-weight: 800;
              color: #23124A;
            }

            .score-cell {
              font-size: 11px;
            }

            .status {
              display: inline-block;
              min-width: 42px;
              border-radius: 999px;
              padding: 2px 5px;
              text-align: center;
              font-size: 7px;
              font-weight: 800;
            }

            .status-critical { color: #9f1239; background: #ffe4e6; }
            .status-attention { color: #92400e; background: #fef3c7; }
            .status-controlled { color: #166534; background: #dcfce7; }

            .total-row td {
              background: #dce8f2;
              color: #172033;
              font-weight: 800;
              border-top: 2px solid #1F4E78;
            }

            .insight-grid {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 8px;
              margin-top: 10px;
            }

            .insight-card {
              border: 1px solid #d5d9dd;
              border-top: 4px solid #1F4E78;
              border-radius: 8px;
              padding: 9px 10px;
              background: #f8fafc;
              page-break-inside: avoid;
            }

            .insight-card h3,
            .plan-card h3 {
              color: #23124A;
              font-size: 10.5px;
              margin: 0 0 5px;
            }

            .insight-card p {
              margin: 0;
            }

            .insight-card.positive { border-top-color: #15803D; }
            .insight-card.risk { border-top-color: #B42318; }
            .insight-card.commercial { border-top-color: #D69E2E; }

            .plan-grid {
              display: grid;
              grid-template-columns: repeat(3, 1fr);
              gap: 8px;
              margin-top: 10px;
            }

            .plan-card {
              border: 1px solid #d5d9dd;
              border-radius: 9px;
              padding: 9px;
              page-break-inside: avoid;
            }

            .plan-horizon {
              color: #1F4E78;
              font-size: 7.5px;
              font-weight: 800;
              letter-spacing: .1em;
              text-transform: uppercase;
              margin-bottom: 4px;
            }

            .plan-card ul {
              margin: 5px 0 0;
              padding-left: 14px;
            }

            .plan-card li {
              margin-bottom: 5px;
            }

            .consultant-conclusion {
              border: 1px solid #c9d8e6;
              border-left: 5px solid #1F4E78;
              background: #eef5fa;
              border-radius: 9px;
              padding: 11px 13px;
              margin-top: 10px;
              page-break-inside: avoid;
            }

            .priority-list {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 8px;
            }

            .priority-card {
              display: grid;
              grid-template-columns: 25px 1fr;
              gap: 8px;
              border: 1px solid #e5e7eb;
              border-radius: 11px;
              padding: 9px;
              page-break-inside: avoid;
            }

            .priority-number {
              display: grid;
              place-items: center;
              width: 25px;
              height: 25px;
              border-radius: 50%;
              background: #23124A;
              color: white;
              font-weight: 800;
            }

            .priority-heading {
              display: flex;
              justify-content: space-between;
              gap: 8px;
              color: #23124A;
              font-size: 10.5px;
            }

            .priority-heading span {
              color: #B42318;
              white-space: nowrap;
              font-weight: 800;
            }

            .priority-card p {
              margin: 5px 0 0;
            }

            .empty-box {
              border: 1px dashed #cbd5e1;
              border-radius: 10px;
              color: #64748b;
              padding: 14px;
            }

            .wide {
              grid-column: span 2;
            }

            .empty {
              text-align: center;
              color: #64748b;
              padding: 18px;
            }

            .page-break {
              page-break-before: always;
            }

            .footer {
              margin-top: 18px;
              padding-top: 8px;
              border-top: 1px solid #e5e7eb;
              color: #64748b;
              font-size: 8px;
            }

            @media print {
              button {
                display: none;
              }
            }
          </style>
        </head>

        <body>
          <section class="cover">
            <div class="eyebrow">Velora RMS · ${isWebAudit ? "Audit Web & Frontend" : isQuickHotelBb ? useCustomQuickSelection ? "Intervista consulenziale personalizzata" : "Analisi rapida Hotel / B&B" : "Autovalutazione consulenziale"}</div>
            <h1>${isWebAudit ? "Report audit esterno della struttura ricettiva" : isQuickHotelBb ? useCustomQuickSelection ? "Report intervista consulenziale personalizzata" : "Report analisi rapida Hotel / B&B" : "Report di autovalutazione struttura ricettiva"}</h1>
            <p class="subtitle">
              Diagnosi preliminare dei bisogni operativi, commerciali, revenue,
              amministrativi e gestionali della struttura. Il report evidenzia le aree
              in cui Velora e l’attività consulenziale possono generare maggiore valore.
            </p>

            <div class="info">
              <div>
                <span>Struttura</span>
                <strong>${safe(ownerInfo.propertyName || "Non indicata")}</strong>
              </div>
              <div>
                <span>Proprietario / referente</span>
                <strong>${safe(ownerInfo.ownerName || "Non indicato")}</strong>
              </div>
              <div>
                <span>Consulente</span>
                <strong>${safe(ownerInfo.consultantName || "Non indicato")}</strong>
              </div>
              <div>
                <span>Località</span>
                <strong>${safe(ownerInfo.location || "Non indicata")}</strong>
              </div>
              <div>
                <span>Tipologia</span>
                <strong>${safe(ownerInfo.propertyType || "Non indicata")}</strong>
              </div>
              <div>
                <span>Camere / unità</span>
                <strong>${safe(ownerInfo.rooms || "Non indicate")}</strong>
              </div>
              <div>
                <span>Canali attivi</span>
                <strong>${safe(ownerInfo.channels || "Non indicati")}</strong>
              </div>
              <div class="wide">
                <span>Obiettivo principale</span>
                <strong>${safe(ownerInfo.objective || "Non indicato")}</strong>
              </div>
              <div>
                <span>Data</span>
                <strong>${safe(generatedDate)}</strong>
              </div>
              <div>
                <span>Ora</span>
                <strong>${safe(generatedTime)}</strong>
              </div>
            </div>
          </section>

          <section>
            <h2>Sintesi executive</h2>

            <div class="grid">
              <div class="card">
                <div class="card-label">Indice opportunità</div>
                <div class="card-value">${reportScore}/100</div>
              </div>
              <div class="card">
                <div class="card-label">Voci compilate</div>
                <div class="card-value">${completedRows.length}/${allRows.length}</div>
              </div>
              <div class="card">
                <div class="card-label">Voci critiche</div>
                <div class="card-value">${distribution.critical}</div>
              </div>
              <div class="card">
                <div class="card-label">Da attenzionare</div>
                <div class="card-value">${distribution.attention}</div>
              </div>
            </div>

            <div class="summary-box">
              <strong>Chiave di lettura:</strong> il punteggio misura l’opportunità d’intervento,
              non la qualità assoluta della struttura. Cresce quando una voce è importante,
              poco presidiata e coerente con il contributo che Velora può offrire.
            </div>
          </section>

          ${commercialReportHtml}
          ${bookingEngineReportHtml}
          ${reputationReportHtml}
          ${pilotReportHtml}
          ${coverageReportHtml}

          <section>
            <h2>Tabella completa delle valutazioni</h2>
            <p>
              Quadro sintetico di tutte le voci compilate. Importanza, Presidio attuale
              e Fit Velora sono espressi su scala 0-3; il voto finale è su scala 0-100.
            </p>
            <table>
              <thead>
                <tr>
                  <th style="width: 32%">Voce e ambito</th>
                  <th style="width: 8%">Import.</th>
                  <th style="width: 8%">Presidio</th>
                  <th style="width: 7%">Fit</th>
                  <th style="width: 8%">Voto</th>
                  <th style="width: 10%">Fascia</th>
                  <th>Nota / evidenza</th>
                </tr>
              </thead>
              <tbody>
                ${valueRowsHtml}
              </tbody>
            </table>
          </section>

          <section>
            <h2>Lettura consulenziale dei dati</h2>
            <div class="analysis-grid">
              <div class="analysis-copy">
                <p><strong>Quadro complessivo.</strong> ${safe(coverageText)}</p>
                <p><strong>Concentrazione delle opportunità.</strong> Le macro-aree con il maggiore indice di intervento sono: ${safe(topAreaText)}.</p>
                <p class="focus"><strong>Valutazione della collaborazione.</strong> ${safe(collaborationText)}</p>
                <p>
                  La priorità non va definita soltanto dal voto totale: hanno precedenza le voci
                  che combinano impatto elevato, presidio insufficiente e possibilità concreta
                  di essere migliorate con responsabilità e risultati misurabili.
                </p>
              </div>
              <aside class="pie-panel">
                <div class="pie" aria-label="Distribuzione percentuale delle valutazioni"></div>
                <strong>Distribuzione delle voci</strong>
                <div class="legend">
                  <div class="legend-row"><span class="dot critical"></span><span>Critiche</span><b>${criticalPct}%</b></div>
                  <div class="legend-row"><span class="dot attention"></span><span>Medie</span><b>${attentionPct}%</b></div>
                  <div class="legend-row"><span class="dot controlled"></span><span>Basse / presidiate</span><b>${controlledPct}%</b></div>
                </div>
              </aside>
            </div>

            <div class="insight-grid">
              <article class="insight-card positive">
                <h3>Punti relativamente più presidiati</h3>
                <p>${safe(strengthText)}</p>
              </article>
              <article class="insight-card risk">
                <h3>Gap ad alto potenziale d’intervento</h3>
                <p>${safe(gapText)}</p>
              </article>
              <article class="insight-card commercial">
                <h3>Impatto economico e commerciale</h3>
                <p>${safe(commercialText)}</p>
              </article>
              <article class="insight-card">
                <h3>Governance, controllo e qualità</h3>
                <p>${safe(governanceText)}</p>
              </article>
            </div>
          </section>

          <section>
            <h2>Priorità operative: da dove iniziare</h2>
            <p>
              I primi interventi consigliati sono ordinati per impatto potenziale. Anche con
              un indice complessivo contenuto, queste aree possono giustificare un incarico
              circoscritto, con obiettivi e verifiche chiare.
            </p>
            <div class="priority-list">
              ${priorityHtml}
            </div>
          </section>

          <section>
            <h2>Piano di lavoro consigliato</h2>
            <div class="plan-grid">
              ${planHtml}
            </div>
            <div class="consultant-conclusion">
              <strong>Conclusione consulenziale.</strong> ${safe(collaborationText)}
              L’eventuale collaborazione dovrebbe partire da un perimetro definito,
              con indicatori iniziali, responsabilità assegnate e una verifica dei risultati
              entro 90 giorni. In questo modo anche criticità circoscritte possono produrre
              benefici concreti senza trasformarsi in un progetto sovradimensionato.
            </div>
          </section>

          <div class="footer">
            Report generato da Velora RMS · ${isWebAudit ? `Audit Web & Frontend · ${allRows.length} punti verificabili.` : isQuickHotelBb ? useCustomQuickSelection ? `Intervista consulenziale personalizzata · ${customQuickItemIds.length} domande selezionate.` : `Analisi rapida Hotel / B&B · ${showQuickDeepDive ? "30 domande principali + 20 di approfondimento" : "30 domande principali"}.` : "Modulo Autovalutazione struttura ricettiva."}
          </div>

        </body>
      </html>
    `;

      // Report consulenziale client-facing by BarbarHouse: dati della struttura
      // attiva, identità dell'operatore registrata al momento della scansione,
      // tariffe verificate separate dalle osservazioni non confrontabili.
      if (isWebAudit) {
        const pilotBase = browserPilotResult?.propertyId === activeAuditData.id
          ? browserPilotResult : null;
        // La rilevazione dedicata aggiorna subito anche il PDF, senza rieseguire Leonardo.
        const pilot = pilotBase && trafficLatest?.propertyId === activeAuditData.id
          ? {...pilotBase, siteTraffic:trafficLatest.siteTraffic}
          : pilotBase;
        let scrapingOperator = "";
        try {
          const saved = window.localStorage.getItem("velora-scraping-operator:" + activeAuditData.id);
          const record = saved ? JSON.parse(saved) as {name?:string} : null;
          scrapingOperator = String(record?.name || "").trim();
        } catch { /* La mancanza di attribuzione è dichiarata nel PDF. */ }
        const relevantObservations = pilotEligiblePriceObservations(pilot);
        const wrongListingChannels = pilot
          ? [...new Set((pilot.observations||[])
              .filter(o => Boolean(pilotWrongListingReason(pilot,o)))
              .map(o => o.otaId))]
          : [];
        const absentByOperator = Object.keys(answers)
          .filter(k => k.startsWith("audit-ota-") &&
            answers[k]?.manualPresence?.status === "not_found_by_operator")
          .map(k => k.slice("audit-ota-".length));
        const frontendAreas = priorityRows.filter(row =>
          ["present","partial","missing"].includes(row.answer.auditStatus || "") &&
          row.answer.note.trim().length > 20
        ).slice(0,3).map(row=>{
          // Nel PDF cliente non esporre log interni, percorsi locali,
          // URL diagnostici o altri dettagli tecnici delle note.
          const summary = row.answer.note.split(/[\r\n]+/)
            .map(line=>line.trim())
            .find(line=>line.length>15 &&
              !/https?:\/\/|file:\/\/|localhost|127\.0\.0\.1|token|password|cookie|bearer|^font[ei]?:|^log:|^trace:/i.test(line));
          return {
            name:row.item.text,
            score:row.score,
            finding:(summary || "Riscontro frontend registrato: dettaglio da verificare con la direzione.").slice(0,220),
            action:recommendedAction(row),
          };
        });
        html = buildFrontendConsultingReportHtml({
          propertyName:ownerInfo.propertyName || activeAuditData.name,
          city:ownerInfo.city || activeAuditData.city,
          website:activeStructure?.website || activeAuditData.website,
          consultant:scrapingOperator,
          generatedDate,generatedTime,pilot,
          eligibleObservations:relevantObservations,
          wrongListingChannels,
          rateQuotes,
          asymmetries:pilotDistributionAsymmetries(pilot),
          manualAbsentIds:absentByOperator,
          bookingStatus,bookingProvider,bookingMode,
          opportunityScore:scoredRows.length?reportScore:null,
          assessedItemCount:scoredRows.length,
          areas:frontendAreas,
        });
      }
  if (window.veloraDesktop?.savePdf) {
      try {
        const reportKind = isWebAudit
          ? "scraping-frontend-by-barbarhouse"
          : isQuickHotelBb
          ? useCustomQuickSelection
            ? "intervista-consulenziale-personalizzata"
            : "analisi-rapida-hotel-bb"
          : "autovalutazione";
        const propertySlug = sanitizeFilename(ownerInfo.propertyName);
        const result = await window.veloraDesktop.savePdf(
          html,
          `velora-${reportKind}-${propertySlug}.pdf`
        );

        if (result.canceled) {
          return;
        }

        if (!result.ok) {
          window.alert(result.error || "Errore durante la generazione del PDF.");
          return;
        }

        window.alert("Report PDF salvato correttamente.");
      } catch (error) {
        console.error(error);
        window.alert("Errore durante la generazione del PDF nel programma desktop.");
      }

      return;
    }

    if (localPilotToken) {
      try {
        const token = await connectLocalAgent(true);
        if (!token) throw new Error("Agente locale non disponibile.");
        const reportKind = isWebAudit ? "scraping-frontend-by-barbarhouse" : isQuickHotelBb ? "analisi-rapida-hotel-bb" : "autovalutazione";
        const filename = `velora-${reportKind}-${sanitizeFilename(ownerInfo.propertyName)}.pdf`;
        const response = await fetch(localAgentUrl("/api/report/pdf"), {
          method: "POST",
          mode: "cors",
          headers: { "Content-Type": "application/json", "X-Velora-Local-Token": token },
          body: JSON.stringify({ html, filename }),
        });
        if (!response.ok) {
          const problem = await response.json() as { error?: string };
          throw new Error(problem.error || "Generazione PDF non riuscita.");
        }
        const url = URL.createObjectURL(await response.blob());
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
        return;
      } catch (error) {
        window.alert(error instanceof Error ? error.message : "Errore durante la generazione del PDF locale.");
        return;
      }
    }

    const existingFrame = document.getElementById("velora-print-frame");
    if (existingFrame) {
      existingFrame.remove();
    }

    const frame = document.createElement("iframe");
    frame.id = "velora-print-frame";
    frame.title = "Report PDF Velora";
    frame.style.position = "fixed";
    frame.style.right = "0";
    frame.style.bottom = "0";
    frame.style.width = "1px";
    frame.style.height = "1px";
    frame.style.border = "0";
    frame.style.opacity = "0";
    frame.setAttribute("aria-hidden", "true");

    document.body.appendChild(frame);

    const frameDocument = frame.contentDocument || frame.contentWindow?.document;

    if (!frameDocument || !frame.contentWindow) {
      window.alert("Impossibile generare il report PDF. Riprova dopo aver riaperto il modulo.");
      frame.remove();
      return;
    }

    frameDocument.open();
    frameDocument.write(html);
    frameDocument.close();

    setTimeout(() => {
      try {
        frame.contentWindow?.focus();
        frame.contentWindow?.print();
      } catch (error) {
        console.error(error);
        window.alert("Errore durante l'apertura della finestra di stampa PDF.");
      } finally {
        setTimeout(() => frame.remove(), 1500);
      }
    }, 500);
  }

  function renderQuestionCard(
    item: AssessmentItem,
    questionNumber?: number,
    isDeepDive = false,
    macro?: AssessmentMacro,
    category?: AssessmentCategory
  ) {
    const answer = answers[item.id] ?? emptyAnswer();
    const score = getItemScore(answer);
    const label = getScoreLabel(score);
    const guideText = macro && category ? getGuideText(macro, category, item) : "";

    return (
      <article
        key={item.id}
        className={`rounded-[1.5rem] border bg-white p-5 transition hover:shadow-[0_14px_34px_rgba(35,18,74,0.06)] ${
          isDeepDive
            ? "border-[#D8C8A5] hover:border-[#C8A96B]"
            : "border-[#E5DDF1] hover:border-[#D4C7E6]"
        }`}
      >
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-black uppercase tracking-[0.18em] text-[#C8A96B]">
              {questionNumber
                ? `${isDeepDive ? "Approfondimento" : "Domanda"} ${questionNumber}`
                : "Voce consulenziale"}
            </p>
            <h4
              title={guideEnabled ? guideText : undefined}
              className={`mt-1 text-base font-black leading-6 text-[#23124A] ${
                guideEnabled
                  ? "cursor-help underline decoration-emerald-500/70 decoration-dotted underline-offset-4"
                  : ""
              }`}
            >
              {item.text}
            </h4>
          </div>

          <div
            data-velora-priority={label.shortLabel.toLowerCase()}
              className={`flex w-fit shrink-0 items-center gap-3 rounded-2xl border px-4 py-3 ${label.className}`}
          >
            <span className="text-2xl font-black leading-none">{score}</span>
            <span className="text-xs font-black uppercase tracking-[0.12em]">
              {label.shortLabel}
            </span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <label className="flex min-w-0 flex-col gap-2">
            <FieldLabel>Importanza</FieldLabel>
            <select
              value={answer.importance}
              onChange={(event) =>
                updateAnswer(item.id, { importance: Number(event.target.value) })
              }
              className="h-12 w-full rounded-2xl border border-[#E0D7EC] bg-[#FBF9FF] px-4 text-sm font-bold text-[#23124A] outline-none transition focus:border-[#23124A] focus:ring-4 focus:ring-[#23124A]/10"
            >
              {scoreOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex min-w-0 flex-col gap-2">
            <FieldLabel>Stato attuale</FieldLabel>
            <select
              value={answer.current}
              onChange={(event) =>
                updateAnswer(item.id, { current: Number(event.target.value) })
              }
              className="h-12 w-full rounded-2xl border border-[#E0D7EC] bg-[#FBF9FF] px-4 text-sm font-bold text-[#23124A] outline-none transition focus:border-[#23124A] focus:ring-4 focus:ring-[#23124A]/10"
            >
              {currentOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex min-w-0 flex-col gap-2">
            <FieldLabel>Fit Velora</FieldLabel>
            <select
              value={answer.fit}
              onChange={(event) =>
                updateAnswer(item.id, { fit: Number(event.target.value) })
              }
              className="h-12 w-full rounded-2xl border border-[#E0D7EC] bg-[#FBF9FF] px-4 text-sm font-bold text-[#23124A] outline-none transition focus:border-[#23124A] focus:ring-4 focus:ring-[#23124A]/10"
            >
              {scoreOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="mt-4 flex flex-col gap-2">
          <FieldLabel>Note, criticità, evidenze</FieldLabel>
          <textarea
            value={answer.note}
            onChange={(event) => updateAnswer(item.id, { note: event.target.value })}
            placeholder="Scrivi qui ciò che emerge: risultati, criticità, responsabilità del gestore, rischi o margini di miglioramento..."
            className="min-h-[96px] w-full resize-y rounded-2xl border border-[#E0D7EC] bg-white px-4 py-3 text-sm font-medium leading-6 text-[#23124A] outline-none transition placeholder:text-slate-400 focus:border-[#23124A] focus:ring-4 focus:ring-[#23124A]/10"
          />
        </label>
      </article>
    );
  }

  function renderExternalWebAudit() {
    const normalizedSearch = searchTerm.trim().toLowerCase();
    const publishedMonthlySamples = "monthlySamples" in activeAuditData.pricingAudit
      ? activeAuditData.pricingAudit.monthlySamples : [];
    const publishedComparisonSamples = "comparisonSamples" in activeAuditData.pricingAudit
      ? activeAuditData.pricingAudit.comparisonSamples : [];
    const rateDetailRows = buildRateComparisonRows(rateQuotes, todayLocalIso());
    const expediaPresentation=otaContentSnapshots.find(item=>item.otaId==="expedia");
    const vrboPresentation=otaContentSnapshots.find(item=>item.otaId==="vrbo");
    const holiduPresentation=otaContentSnapshots.find(item=>item.otaId==="holidu");
    const bookingPresentation=browserPilotResult?.propertyId===activeAuditData.id
      ? browserPilotResult.otaProfiles?.booking : undefined;
    const bookingExpediaComparison=frontendComparisons.find(row=>
      (row.leftAgent==="booking"&&row.rightAgent==="expedia")||
      (row.leftAgent==="expedia"&&row.rightAgent==="booking"));
    const expediaNameDifferent=Boolean(expediaPresentation &&
      !matchingExpediaProperty(expediaPresentation.propertyName,activeAuditData.name,activeAuditData.city));
    // Positioning ranges are not same-room Booking vs OTA price deltas.
    const priceRangesByStay=new Map<string,{
      otaId:string;stayDate:string;nights:number;guests:number;currency:"EUR"|"USD";
      prices:number[];rooms:Set<string>;unverified:boolean;
    }>();
    for(const quote of rateQuotes.filter(q=>q.stayDate>=todayLocalIso()&&q.total>0&&q.nights>0)){
      const key=[quote.stayDate,quote.nights,quote.guests,quote.otaId,quote.currency||"EUR"].join("|");
      let group=priceRangesByStay.get(key);
      if(!group){
        group={otaId:quote.otaId,stayDate:quote.stayDate,nights:quote.nights,
          guests:quote.guests,currency:quote.currency||"EUR",
          prices:[],rooms:new Set<string>(),unverified:false};
        priceRangesByStay.set(key,group);
      }
      const unitKey=[quote.roomType.toLowerCase(),quote.total,quote.currency||"EUR"].join("|");
      if(!group.rooms.has(unitKey)){group.prices.push(quote.total);group.rooms.add(unitKey);}
      if(quote.otaId!=="booking"&&quote.roomMatchStatus!=="same-room")group.unverified=true;
    }
    const priceRangeRows=[...priceRangesByStay.values()].sort((a,b)=>
      a.stayDate.localeCompare(b.stayDate)||a.otaId.localeCompare(b.otaId)).slice(0,32);
    // L'elenco resta compatto anche con centinaia di tariffe: espansione per OTA,
    // nello stesso ordine stabile per ogni struttura e per ogni campione di date.
    const pricingAccordionIds = [...new Set([
      "booking","agoda","airbnb","expedia","hotels","vrbo","holidu",
      "trip","priceline","travelocity","tripadvisor","trivago",
      "googlehotels","holidaycheck",
      ...activeAuditData.otaPresence.map((item) => item.id),
      ...publishedComparisonSamples.map((item) => item.otaId),
      ...rateDetailRows.map((item) => item.quote.otaId),
    ])].filter((id) => id !== "sito");
    const publishedPricingFor = (otaId: string) =>
      publishedComparisonSamples.filter((item) => item.otaId === otaId);
    const detailedPricingFor = (otaId: string) =>
      rateDetailRows.filter((item) => item.quote.otaId === otaId);
    const publishedRange = (sample: { low?: number; high?: number; scope?: string; status?: string }) =>
      sample.low === undefined || sample.high === undefined
        ? sample.status || "Non campionato"
        : `€${sample.low.toFixed(2)}${sample.low === sample.high ? "" : `–€${sample.high.toFixed(2)}`}/notte · ${sample.scope || "copertura da verificare"}`;
    const cohortOptions = [...new Map(rateQuotes.map((quote) => [rateCohortKey(quote), rateCohortLabel(quote)])).entries()];
    const activeCohort = selectedRateCohort && cohortOptions.some(([key]) => key === selectedRateCohort)
      ? selectedRateCohort : cohortOptions[0]?.[0] ?? "";
    const comparableQuotes = activeCohort ? latestRateQuotes(rateQuotes, activeCohort) : [];
    const today = new Date();
    const rateMonths = futureMonthKeys(today);
    const statusCounts = AUDIT_STATUS_OPTIONS.map((option) => ({
      ...option,
      count: allRows.filter(({ item }) => answers[item.id]?.auditStatus === option.value).length,
    }));

    // Il diretto e' la fonte commerciale master; Booking e' il riferimento
    // per le date e per il confronto fra le OTA. Nessun prezzo non verificato
    // viene promosso a delta, ne' un nome camera prova la stessa unita' fisica.
    const directAudit = browserPilotResult?.propertyId===activeAuditData.id
      ? browserPilotResult.directCommercialAudit : undefined;
    const directEngine = browserPilotResult?.propertyId===activeAuditData.id
      ? browserPilotResult.bookingEngine : undefined;
    const directPhotos = browserPilotResult?.propertyId===activeAuditData.id
      ? browserPilotResult.photoAudit : undefined;
    const bookingMasterLocks=browserPilotResult?.propertyId===activeAuditData.id
      ?(browserPilotResult.bookingReferenceStays||[]):[];
    const directDateDiscrepancies=(directAudit?.plannedStays||[]).flatMap(stay=>{
      const lock=bookingMasterLocks.find(item=>item.requestedCheckin===stay.checkin
        && item.requestedCheckout===stay.checkout && item.adults===stay.adults);
      if(!lock) return bookingMasterLocks.length?[{
        checkin:stay.checkin,checkout:stay.checkout,
        reason:"Booking non ha confermato la finestra iniziale del diretto"}]:[];
      return lock.checkin!==stay.checkin || lock.checkout!==stay.checkout
        ?[{checkin:stay.checkin,checkout:stay.checkout,
          reason:"Booking ha spostato la ricerca a "+(lock.checkin||"n.d.")+" → "+(lock.checkout||"n.d.")}]:[];
    });
    const observedDirectRates = directAudit?.observedRoomPrices||[];
    const verifiedDirectRates = (directAudit?.verifiedQuotes||[]).filter(q=>
      q.verified===true && Number.isFinite(q.total) && q.total>0 && q.nights>0 && q.guests>0);
    const directVisibleCandidates = (directAudit?.samples||[]).flatMap(sample=>
      (sample.quotes||[]).map(quote=>({sample,quote})));
    const directRateComparisonFor = (otaId:string) => {
      const channelRates=rateQuotes.filter(q=>q.otaId===otaId && q.pilotVerified===true
        && q.total>0 && q.referenceRoomKey);
      const matched=verifiedDirectRates.flatMap(direct=>{
        // L'identita' della stessa stanza non puo' essere dedotta dal nome.
        // Richiede il referenceRoomKey esplicito in ENTRAMBI i canali.
        const reference=direct.referenceRoomKey;
        if(!reference)return [];
        return channelRates.filter(ota=>
          ota.referenceRoomKey===reference &&
          ota.stayDate===direct.checkin && ota.nights===direct.nights &&
          ota.guests===direct.guests &&
          normalizedRateToken(ota.board)===normalizedRateToken(direct.board) &&
          normalizedRateToken(ota.refund)===normalizedRateToken(direct.refund) &&
          normalizedRateToken(ota.taxes)===normalizedRateToken(direct.taxes) &&
          normalizedRateToken(ota.audience)===normalizedRateToken(direct.audience))
          .map(ota=>({ota,direct,delta:(ota.total/direct.total-1)*100}));
      });
      return {
        state:matched.length ? matched.some(v=>Math.abs(v.delta)>=0.01)?"missing":"present":"unverified",
        label:matched.length
          ? matched.length+" preventivi omogenei · "+
            (matched.some(v=>Math.abs(v.delta)>=0.01)?"differenza dal diretto":"prezzi allineati al diretto")
          : !verifiedDirectRates.length
            ? "Leonardo: nessun preventivo diretto verificato"
            : channelRates.length
              ? "Diretto e OTA rilevati · abbinamento stessa unità da confermare"
              : "Nessuna tariffa OTA confrontabile con il diretto",
        matched
      };
    };
    const directRoomParityFor=(otaId:string)=>{
      if(!verifiedDirectRates.length){
        return {state:"unverified",label:"Camere dirette: preventivi non verificati"};
      }
      const directWithKey=verifiedDirectRates.filter(d=>Boolean(d.referenceRoomKey));
      if(!directWithKey.length){
        return {state:"unverified",label:
          verifiedDirectRates.length+" preventivi diretti · identità delle camere OTA non ancora collegata"};
      }
      const confirmed=rateQuotes.filter(q=>q.otaId===otaId && q.pilotVerified===true
        && q.roomMatchStatus==="same-room" && q.referenceRoomKey && q.total>0);
      const matches=directWithKey.filter(d=>confirmed.some(q=>
        q.referenceRoomKey===d.referenceRoomKey
        && q.stayDate===d.checkin && q.nights===d.nights && q.guests===d.guests));
      return {
        state:matches.length===directWithKey.length?"present":"candidate",
        label:matches.length+" / "+directWithKey.length+
          " camere dirette confermate sulla OTA per pari date e ospiti"+
          (matches.length<directWithKey.length?" · mancanze da verificare":"")
      };
    };

    // Booking resta una riga OTA; tutte le OTA hanno un confronto aggiuntivo
    // con il diretto. L'assenza di una scheda non prova che non esista.
    const otaAsymmetryRows = pricingAccordionIds.map(otaId=>{
      const platform=activeAuditData.otaPresence.find(item=>item.id===otaId)?.platform
        || PILOT_OTA_LABELS[otaId] || otaId;
      const manual=answers["audit-ota-"+otaId];
      const snapshot=otaContentSnapshots.find(item=>item.otaId===otaId);
      const pilot=browserPilotResult?.propertyId===activeAuditData.id ? browserPilotResult : null;
      const discovery=pilot?.discoveredSources?.[otaId];
      const observations=(pilot?.observations||[]).filter(row=>row.otaId===otaId);
      const profile=pilot?.otaProfiles?.[otaId];
      const validPilotQuote=observations.some(row=>!pilotWrongListingReason(pilot,row) &&
        (row.quotes||[]).some(q=>q.verified));
      const wrongOnly=Boolean(pilot &&
        observations.some(row=>pilotWrongListingReason(pilot,row)) &&
        !observations.some(row=>!pilotWrongListingReason(pilot,row) &&
          (row.quotes||[]).some(q=>q.verified)));
      const vrboPublic=otaId==="vrbo"&&vrboPresence.propertyId===activeAuditData.id
        &&vrboPresence.state==="completed" ? vrboPresence.result : undefined;
      const hasCandidate=Boolean(snapshot?.sourceUrl||discovery?.candidateUrl||discovery?.presenceDetected||
        discovery?.url||vrboPublic?.candidateUrls.length||
        observations.some(row=>["source_unverified","not_verified_present","existing_unverified"].includes(row.status)));
      const anyBlocked=observations.some(row=>["rate_limited","rate_limited_session","access_blocked",
        "blocked","http_error","navigation_error","robots_denied","robots_unavailable","login_required"].includes(row.status))
        || vrboPublic?.status==="inconclusive";
      const operatorNotFound=manual?.manualPresence?.status==="not_found_by_operator";
      const explicitlyNotFound=operatorNotFound || manual?.auditStatus==="missing" ||
        vrboPublic?.status==="not_identified" ||
        (!hasCandidate && observations.length>0 && observations.every(row=>row.status==="source_missing")) ||
        (!hasCandidate && discovery?.status==="source_missing");
      const identityConfirmed=Boolean(snapshot?.identityVerified ||
        manual?.auditStatus==="present" && /https?:\/\//i.test(manual.note||"") ||
        discovery?.identityVerified || validPilotQuote);
      // Rosso = anomalia di presenza osservata, NON prova definitiva
      // che la struttura non sia distribuita sulla OTA. Se sono stati
      // trovati esclusivamente annunci di strutture diverse, questo è
      // un esito negativo della ricerca da rendere evidente.
      const presence: "present"|"missing"|"candidate"|"blocked"|"unverified"=
        identityConfirmed ? "present"
        : anyBlocked ? "blocked"
        : wrongOnly || explicitlyNotFound ? "missing"
        : hasCandidate ? "candidate" : "unverified";
      const presenceLabel=presence==="blocked"?"Accesso limitato o login richiesto · presenza e tariffe non verificate"
        : wrongOnly?"Solo annunci estranei scartati · nessuna scheda corretta verificata"
        : operatorNotFound && presence==="missing"?"Non rilevata nella ricerca manuale · assenza da verificare"
        : presence==="present"?"Scheda confermata"
        : presence==="missing"?"Non individuata nella ricerca"
        : presence==="candidate"?"Scheda candidata · identità da confermare"
        : presence==="blocked"?"Accesso bloccato · presenza incerta":"Non verificata";
      // Use paired Giove readings only: a generic photoAudit of the property
      // must not be mistaken for a Booking gallery or image identity evidence.
      const photoPair=frontendComparisons.find(row=>
        (row.leftAgent==="booking"&&row.rightAgent===otaId)||
        (row.rightAgent==="booking"&&row.leftAgent===otaId));
      const bookingPhotoCount=photoPair
        ? photoPair.leftAgent==="booking"?photoPair.photoCountLeft:photoPair.photoCountRight:null;
      const otaPhotoCount=photoPair
        ? photoPair.leftAgent===otaId?photoPair.photoCountLeft:photoPair.photoCountRight
        : snapshot?.visibleImageCount??null;
      const photoDifference=photoPair && bookingPhotoCount!==null && otaPhotoCount!==null
        && bookingPhotoCount>0 && otaPhotoCount>0 ? otaPhotoCount-bookingPhotoCount : null;
      const photosLabel=photoDifference!==null
        ? (photoDifference===0
          ? bookingPhotoCount+" / "+bookingPhotoCount+" foto campionate · immagini da confrontare"
          : otaPhotoCount+" / "+bookingPhotoCount+" foto campionate · "+Math.abs(photoDifference)+(photoDifference<0?" in meno":" in più"))
        : otaPhotoCount!==null ? otaPhotoCount+" foto visibili · Booking non confrontato"
        : "Fotografie non campionate";
      const photosState=photoDifference===null?"unverified":"candidate";
      // Compare unique priced unit types only on the exact same stay/guest
      // cohort; do not infer a room is missing simply because the page blocked.
      const eligible=rateQuotes.filter(q=>q.total>0&&q.nights>0&&q.guests>0&&
        (q.currency||"EUR")==="EUR" &&
        (q.otaId===otaId||q.otaId==="booking"));
      const otaQuotes=eligible.filter(q=>q.otaId===otaId);
      const bookingQuotes=eligible.filter(q=>q.otaId==="booking");
      const sharedStays=[...new Set(otaQuotes.map(q=>[q.stayDate,q.nights,q.guests].join("|")))]
        .filter(key=>bookingQuotes.some(q=>[q.stayDate,q.nights,q.guests].join("|")===key));
      const sharedStay=sharedStays.sort((a,b)=>b.localeCompare(a))[0];
      const stayOta=sharedStay?otaQuotes.filter(q=>[q.stayDate,q.nights,q.guests].join("|")===sharedStay):[];
      const stayBooking=sharedStay?bookingQuotes.filter(q=>[q.stayDate,q.nights,q.guests].join("|")===sharedStay):[];
      const roomNames=(rows:RateQuote[])=>new Set(rows.map(q=>normalizedRateToken(q.roomType)).filter(Boolean));
      const bookingRoomCount=roomNames(stayBooking).size;
      const otaRoomCount=roomNames(stayOta).size;
      const roomComparable=presence==="present"&&Boolean(sharedStay)&&bookingRoomCount>0;
      const roomLabel=roomComparable
        ? otaRoomCount+" / "+bookingRoomCount+" tipologie con preventivo · date identiche"
        : otaQuotes.length ? roomNames(otaQuotes).size+" tipologie quotate · confronto Booking in sospeso"
        : snapshot?.roomCount ? snapshot.roomCount+" tipologie con prezzo lette · Booking da confrontare"
        : "Nessuna tipologia tariffata verificabile";
      const roomState=roomComparable
        ? otaRoomCount<bookingRoomCount?"missing":otaRoomCount>bookingRoomCount?"candidate":"present"
        : "unverified";
      const matchedPrices=stayOta.flatMap(ota=>{
        if(ota.roomMatchStatus!=="same-room"||!ota.referenceRoomKey)return [];
        const booking=stayBooking.find(b=>b.referenceRoomKey===ota.referenceRoomKey &&
          b.board===ota.board && b.refund===ota.refund && b.audience===ota.audience &&
          b.taxes===ota.taxes && b.total>0);
        return booking ? [{ota,booking,delta:Math.round((ota.total/booking.total-1)*10000)/100}] : [];
      });
      const differentPrices=matchedPrices.filter(row=>Math.abs(row.delta)>=0.01);
      const priceState=matchedPrices.length
        ? differentPrices.length?"missing":"present" : "unverified";
      const priceLabel=otaId==="booking"?"Riferimento prezzi tra OTA · vedi colonna Diretto"
        : matchedPrices.length
        ? differentPrices.length
          ? differentPrices.length+" / "+matchedPrices.length+" prezzi diversi da Booking"
          : matchedPrices.length+" prezzi comparabili · nessun delta"
        : otaQuotes.length
          ? otaQuotes.length+" preventivi letti · condizioni/unità da abbinare"
          : "Nessun prezzo comparabile acquisito";
      const directComparison=directRateComparisonFor(otaId);
      const directRoomComparison=directRoomParityFor(otaId);
      // L'assenza di una scheda verificabile impedisce confronti
      // attendibili su camere, fotografie e prezzi: queste celle
      // restano grigie, senza falsi "zero camere/zero tariffe".
      const noComparableListing=presence==="missing";
      const displayPhotosState=noComparableListing?"unverified":photosState;
      const displayRoomState=noComparableListing?"unverified":roomState;
      const displayPriceState=noComparableListing?"unverified":priceState;
      const displayDirectComparison=noComparableListing
        ? {state:"unverified",label:"Non confrontabile: nessuna scheda pertinente verificata",matched:[]}
        : directComparison;
      const displayDirectRoomComparison=noComparableListing
        ? {state:"unverified",label:"Non confrontabile: nessuna scheda pertinente verificata"}
        : directRoomComparison;
      return {
        otaId,platform,presence,presenceLabel,presenceNote:manual?.note||"",
        photosState:displayPhotosState,
        photosLabel:noComparableListing?"Non confrontabile: scheda corretta non verificata":photosLabel,
        roomState:displayRoomState,
        roomLabel:noComparableListing?"Non confrontabile: scheda corretta non verificata":roomLabel,
        priceState:displayPriceState,
        priceLabel:noComparableListing?"Non confrontabile: scheda corretta non verificata":priceLabel,
        directComparison:displayDirectComparison,directRoomComparison:displayDirectRoomComparison,
        roomCount:otaRoomCount,bookingRoomCount,sharedStay,
        photoSource:photoPair?"Confronto Giove (foto caricate, non equivalenza immagini)":snapshot?.sourceUrl||"",
        url:snapshot?.sourceUrl||discovery?.url||discovery?.candidateUrl||profile?.url||
          (manual?.note||"").match(/https?:\/\/[^\s)]+/)?.[0]||"",
        matchedPrices,differentPrices
      };
    });
    const directMasterRow={
      otaId:"sito",platform:"Sito diretto · MASTER",
      presence:(directEngine?.status==="provider_identified"?"present":"unverified"),
      presenceLabel:directEngine?.status==="provider_identified"
        ? "Booking engine identificato · Leonardo"
        : directEngine?.status==="provider_unknown"&&directEngine.url
          ? "Percorso di prenotazione rilevato · fornitore da identificare"
        : directEngine?.status==="not_found_in_page"
          ? "BOOKING ENGINE NON INDIVIDUATO nel campione"
          : directEngine?.status==="request_only"
            ? "Solo modulo richiesta · preventivi diretti non disponibili"
            : "Booking engine non verificato",
      presenceNote:"",url:directEngine?.url||"",
      photosState:directPhotos?.imageCount?"present":"unverified",
      photosLabel:directPhotos?.imageCount
        ? directPhotos.imageCount+" immagini rilevate sul sito · riferimento fotografico"
        : "Galleria del sito non verificata",
      roomState:verifiedDirectRates.length?"present":observedDirectRates.length?"candidate":"unverified",
      roomLabel:verifiedDirectRates.length
        ? new Set(verifiedDirectRates.map(q=>normalizedRateToken(q.roomType))).size+
          " tipologie con preventivo diretto verificato"
        : observedDirectRates.length
          ? new Set(observedDirectRates.map(q=>normalizedRateToken(q.roomType))).size+
            " tipologie camera con prezzi visualizzati da Leonardo"
          : directVisibleCandidates.length
            ? directVisibleCandidates.length+" prezzi su schede camere · da verificare"
            : "Nessuna camera con prezzo rilevata",
      priceState:"unverified",
      priceLabel:"Booking determina le date e il confronto tra OTA",
      directComparison:{
        state:verifiedDirectRates.length?"present":observedDirectRates.length?"candidate":"unverified",
        label:verifiedDirectRates.length
          ? verifiedDirectRates.length+" preventivi diretti verificati · riferimento commerciale"
          : observedDirectRates.length
            ? observedDirectRates.length+" prezzi acquisiti dal booking engine · delta OTA da verificare"
            : "Fornitore rilevato · prezzi e disponibilità diretti da verificare",
        matched:[]
      },
      directRoomComparison:{
        state:verifiedDirectRates.length?"present":observedDirectRates.length?"candidate":"unverified",
        label:verifiedDirectRates.length
          ? "Camere dirette verificate · riferimento delle OTA"
          : observedDirectRates.length
            ? "Camere con prezzo viste sul sito · abbinamento unità fisiche OTA da verificare"
            : "Tipologie dirette non ancora verificate"
      },
      roomCount:0,bookingRoomCount:0,sharedStay:undefined,
      photoSource:"Audit fotografico Leonardo",matchedPrices:[],differentPrices:[]
    };
    const asymmetryWithDirect=[directMasterRow,...otaAsymmetryRows];

    const visibleData = EXTERNAL_WEB_AUDIT_DATA.map((macro) => ({
      ...macro,
      categories: macro.categories
        .map((category) => ({
          ...category,
          items: category.items.filter((item) => {
            const sources = getExternalAuditSources(item.id);
            const matchesSource =
              auditSourceFilter === "Tutte le fonti" || sources.some((source) => source === auditSourceFilter);
            const matchesSearch =
              !normalizedSearch ||
              `${macro.title} ${category.title} ${item.text} ${sources.join(" ")}`
                .toLowerCase()
                .includes(normalizedSearch);
            return matchesSource && matchesSearch;
          }),
        }))
        .filter((category) => category.items.length > 0),
    })).filter((macro) => macro.categories.length > 0);

    return (
      <section id="velora-audit-content" data-velora-focus={workspaceSection} className="flex flex-col gap-5 velora-workspace-anchor">
        <div data-audit-block="summary" className="rounded-[2rem] border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-6 shadow-[0_18px_50px_rgba(35,18,74,0.05)]">
          <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
            <div className="max-w-4xl">
              <p className="text-[11px] font-black uppercase tracking-[0.24em] text-emerald-700">
                Verifica autonoma senza intervista
              </p>
              <h2 className="mt-2 text-2xl font-black text-[#23124A]">
                Checklist Audit Web &amp; Frontend
              </h2>
              <p className="mt-2 text-sm leading-7 text-[#50627F]">
                Controlla solo elementi dimostrabili dall’esterno. Per ogni voce indica il riscontro
                trovato e annota URL, pagina, screenshot o risultato del test. Un elemento non visibile
                non prova che il processo interno non esista: segnala soltanto che non è verificabile dal cliente.
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-white px-5 py-4 text-center">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-emerald-700">
                Punti verificabili
              </p>
              <p className="mt-1 text-4xl font-black text-[#23124A]">{allRows.length}</p>
              <p className="mt-1 text-xs font-semibold text-[#50627F]">estratti dalle 643 voci</p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_260px]">
            <label className="flex flex-col gap-2">
              <FieldLabel>Cerca nella checklist</FieldLabel>
              <input
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Es. foto, CIN, prezzi, recensioni, mobile..."
                className="h-11 rounded-2xl border border-emerald-200 bg-white px-4 text-sm font-semibold text-[#23124A] outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
              />
            </label>
            <label className="flex flex-col gap-2">
              <FieldLabel>Dove stai verificando</FieldLabel>
              <select
                value={auditSourceFilter}
                onChange={(event) => setAuditSourceFilter(event.target.value)}
                className="h-11 rounded-2xl border border-emerald-200 bg-white px-4 text-sm font-bold text-[#23124A] outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
              >
                <option>Tutte le fonti</option>
                {EXTERNAL_AUDIT_SOURCE_GROUPS.map((group) => (
                  <option key={group.label}>{group.label}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {statusCounts.map((status) => (
              <div key={status.value} className={`rounded-2xl border px-4 py-3 ${status.className}`}>
                <p className="text-[10px] font-black uppercase tracking-[0.14em]">{status.shortLabel}</p>
                <p className="mt-1 text-2xl font-black">{status.count}</p>
              </div>
            ))}
          </div>
        </div>

        <section className="velora-audit-extras rounded-[2rem] border border-[#E5DDF1] bg-white p-5 shadow-[0_14px_40px_rgba(35,18,74,0.05)] md:p-6">
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#C8A96B]">Approfondimento non incluso nell'indice dei 50 controlli</p>
          <details data-audit-block="mappa" open={workspaceSection==="mappa"} className="my-4 rounded-2xl border border-[#E5DDF1] bg-white"><summary className="cursor-pointer select-none p-4 text-sm font-black text-[#23124A]">Mappa delle singole OTA e dei gruppi · apri/chiudi</summary><div className="px-4 pb-4"><h3 className="mt-1 text-xl font-black text-[#23124A]">Mappa delle singole OTA e dei gruppi</h3>
          <p className="mt-2 text-xs leading-5 text-[#50627F]">Segna una scheda come presente solo con un URL univoco. “Non trovato” significa soltanto che non è emersa nella ricerca pubblica; non prova l'assenza di un contratto. Google Hotels è un metasearch, HolidayCheck può mostrare offerte senza distribuzione diretta.</p>
          <div className="mt-4 grid grid-cols-1 gap-2 lg:grid-cols-2">
            {activeAuditData.otaPresence.map((channel) => {
              const id = `audit-ota-${channel.id}`;
              const answer = answers[id] ?? emptyAnswer();
              return <div key={id} className="rounded-xl border border-[#E5DDF1] bg-[#FBF9FF] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div><p className="text-xs font-black text-[#23124A]">{channel.platform}</p><p className="text-[10px] font-semibold text-[#50627F]">{channel.group}</p></div>
                  <select aria-label={`Esito ${channel.platform}`} value={answer.auditStatus ?? ""} onChange={(event) => updateAnswer(id, { auditStatus: event.target.value as AuditStatus })} className="rounded-lg border border-[#DCCFEA] bg-white px-2 py-1.5 text-[11px] font-bold text-[#23124A]">
                    <option value="">Da esaminare</option><option value="present">Scheda trovata</option><option value="missing">Non trovata</option><option value="unverified">Non confermata</option><option value="not-applicable">Non adatta</option>
                  </select>
                </div>
                <input value={answer.note} onChange={(event) => updateAnswer(id, { note: event.target.value })} placeholder="URL o prova concreta della scheda" className="mt-2 w-full rounded-lg border border-[#E0D7EC] bg-white px-2.5 py-2 text-[11px] text-[#23124A] placeholder:text-slate-400" />
              </div>;
            })}
          </div>
          </div></details><section data-audit-block="bookingengine" className="mt-5 rounded-2xl border border-[#C8A96B] bg-[#FFF9EC] p-4">
            <h3 className="text-lg font-black text-[#23124A]">Booking engine e fornitore del canale diretto</h3>
            <p className="mt-1 text-[11px] leading-5 text-[#50627F]">Registra anche il caso in cui la struttura usa soltanto un minisito ospitato dal fornitore. Un URL può identificare Kross Booking o ErmesHotels; con un dominio personalizzato il fornitore può restare non riconoscibile. Il collegamento non dimostra che il checkout funzioni.</p>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
              <label className="text-[11px] font-black text-[#23124A]">Esito della verifica
                <select value={answers["audit-booking-engine"]?.auditStatus || "unverified"} onChange={(event) => updateAnswer("audit-booking-engine", { auditStatus: event.target.value as AuditStatus })} className="mt-1 block w-full rounded-lg border border-[#E0D7EC] bg-white p-2 text-xs">
                  <option value="unverified">Non verificato</option><option value="present">Motore e fornitore identificati</option><option value="partial">Percorso rilevato; fornitore incerto</option><option value="missing">Percorso non rilevato nel campione</option>
                </select>
              </label>
              <label className="text-[11px] font-black text-[#23124A]">Fornitore identificato
                <input value={answers["audit-booking-engine-provider"]?.note || ""} onChange={(event) => updateAnswer("audit-booking-engine-provider", { note: event.target.value })} placeholder="Es. Kross Booking, ErmesHotels; lascia vuoto se non certo" className="mt-1 block w-full rounded-lg border border-[#E0D7EC] bg-white p-2 text-xs" />
              </label>
              <label className="text-[11px] font-black text-[#23124A]">URL del percorso di prenotazione
                <input type="url" value={answers["audit-booking-engine-url"]?.note || ""} onChange={(event) => updateAnswer("audit-booking-engine-url", { note: event.target.value })} placeholder="https://..." className="mt-1 block w-full rounded-lg border border-[#E0D7EC] bg-white p-2 text-xs" />
              </label>
              <label className="text-[11px] font-black text-[#23124A]">Tipo di collegamento
                <input value={answers["audit-booking-engine-mode"]?.note || ""} onChange={(event) => updateAnswer("audit-booking-engine-mode", { note: event.target.value })} placeholder="Sito ospitato, link esterno, widget integrato..." className="mt-1 block w-full rounded-lg border border-[#E0D7EC] bg-white p-2 text-xs" />
              </label>
            </div>
            <button type="button" onClick={() => {
              const url = answers["audit-booking-engine-url"]?.note || "";
              const match = providerFromBookingUrl(url);
              if (!match) { window.alert("Inserisci l'URL pubblico del percorso diretto: una scheda OTA non identifica il booking engine."); return; }
              updateAnswer("audit-booking-engine-provider", { note: match.provider });
              updateAnswer("audit-booking-engine-mode", { note: match.mode });
              updateAnswer("audit-booking-engine", { auditStatus: match.status });
              updateAnswer("audit-booking-engine-evidence", { note: `Dominio del percorso di prenotazione: ${new URL(url).hostname}. Verificare manualmente disponibilità e checkout.` });
            }} className="mt-3 rounded-xl border border-[#C8A96B] bg-white px-4 py-2 text-xs font-black text-[#23124A]">Riconosci il fornitore dall’URL</button>
            <label className="mt-3 block text-[11px] font-black text-[#23124A]">Evidenza e limiti della verifica
              <textarea value={answers["audit-booking-engine-evidence"]?.note || ""} onChange={(event) => updateAnswer("audit-booking-engine-evidence", { note: event.target.value })} placeholder="Dove porta Prenota, cosa compare, data della prova, cosa non è stato verificato" className="mt-1 block min-h-[70px] w-full rounded-lg border border-[#E0D7EC] bg-white p-2 text-xs" />
            </label>
            {browserPilotResult?.propertyId === activeAuditData.id && browserPilotResult.bookingEngine && <div className="mt-3 rounded-xl border border-[#D8D3E2] bg-[#F8F6FC] p-3 text-[11px] text-[#23124A]">
              <b>Riscontro automatico di Leonardo:</b> {browserPilotResult.bookingEngine.status==="ota_redirect"
                ? "NESSUN BOOKING ENGINE DIRETTO RILEVATO · Prenota ora rimanda alla OTA "+
                  (browserPilotResult.bookingEngine.otaName||"non identificata")
                : browserPilotResult.bookingEngine.provider ||
                (browserPilotResult.bookingEngine.status==="not_found_in_page"
                  ? "BOOKING ENGINE NON RILEVATO nel campione del sito"
                  : browserPilotResult.bookingEngine.status==="request_only"
                    ? "Solo modulo di richiesta · nessun booking engine di prezzi e disponibilità"
                    : "Fornitore non identificato")} · {browserPilotResult.bookingEngine.evidence}
              {browserPilotResult.directBookingVerification && <p className="mt-2">
                Pagina booking engine: {browserPilotResult.directBookingVerification.navigation === "reached" ? "raggiunta" : "non verificata"} ·
                Date: {browserPilotResult.directBookingVerification.controls?.dates ? "controlli rilevati" : "non confermate"} ·
                Ospiti: {browserPilotResult.directBookingVerification.controls?.guests ? "controlli rilevati" : "non confermati"} ·
                Disponibilità e prezzi datati: {browserPilotResult.directCommercialAudit?.verifiedQuotes?.length?"Verificati su alcuni campioni":"non verificati"}.
              </p>}
              {browserPilotResult.bookingEngine.status==="ota_redirect" && <p className="mt-2 font-bold text-amber-900">
                Il sito indirizza l'utente a una OTA anziché a un booking engine diretto.
                {browserPilotResult.bookingEngine.otaSourcePage?" Pagina con la CTA: "+browserPilotResult.bookingEngine.otaSourcePage:""}
                {browserPilotResult.bookingEngine.clickVerified?" · Clic verificato.":" · Collegamento osservato nell'HTML; clic non confermato."}
                {browserPilotResult.bookingEngine.otaUrl && <a href={browserPilotResult.bookingEngine.otaUrl}
                  className="ml-1 underline" target="_blank" rel="noopener noreferrer">Apri destinazione OTA</a>}
              </p>}
              {browserPilotResult.directBookingVerification?.ctaNavigation && <p className="mt-1 text-[#50627F]">
                Clic su Prenota: {browserPilotResult.directBookingVerification.ctaNavigation.status==="reached"
                  ? (browserPilotResult.directBookingVerification.ctaNavigation.connectionType||"Destinazione raggiunta")
                  : browserPilotResult.directBookingVerification.ctaNavigation.status==="ota_redirect_verified"
                    ? "Verificato: porta a "+(browserPilotResult.directBookingVerification.ctaNavigation.otaName||"una OTA")
                    : "percorso non confermato"}.
              </p>}
              {browserPilotResult.navigationAudit && <p className="mt-2">
                Navigazione sito: {browserPilotResult.navigationAudit.pagesVisited??0} pagine visitate ·
                {browserPilotResult.navigationAudit.internalLinksSeen??0} link interni rilevati in homepage ·
                {(browserPilotResult.navigationAudit.failedPages||[]).length} errori nel campione.
                {(browserPilotResult.navigationAudit.failedPages||[]).length>0 &&
                  <span className="ml-1 font-bold text-rose-700">Verificare i collegamenti che non hanno risposto.</span>}
                <span className="block text-[#50627F]">Non equivale al collaudo di tutti i menu, widget o checkout.</span>
              </p>}
            </div>}
          </section>
          <section data-audit-block="site-traffic" className="my-4 rounded-2xl border border-[#D8D3E2] bg-white p-4">
            <h3 className="text-sm font-black text-[#23124A]">Leonardo · Visite mensili stimate del sito diretto</h3>
            <p className="mt-1 text-xs text-[#50627F]">Vaneform Free API: stima pubblica del traffico del dominio, non Analytics e non visite reali certificate. Disponibilità del dato e limiti del piano dipendono dal fornitore.</p>
            {browserPilotResult?.propertyId===activeAuditData.id && browserPilotResult.siteTraffic
              ?(()=>{
                const traffic=browserPilotResult.siteTraffic!;
                const ready=traffic.status==="estimated" && traffic.estimateType==="site" &&
                  Number.isFinite(traffic.wholeSiteVisits) && Number(traffic.wholeSiteVisits)>0;
                const searchOnly=traffic.status==="estimated" && traffic.estimateType==="search";
                return <div className="mt-3 rounded-xl border border-[#E5DDF1] bg-[#FBF9FF] p-3 text-xs text-[#23124A]">
                  <p className="font-black">{ready
                    ? Number(traffic.wholeSiteVisits).toLocaleString("it-IT")+" visite/mese stimate"
                    : searchOnly?"Solo stima delle visite dalla ricerca, non del traffico complessivo"
                    : traffic.status==="not_configured"?"Collegamento Vaneform non configurato sul PC"
                    : traffic.status==="limit_reached"?"Crediti gratuiti esauriti o frequenza superata"
                    : traffic.status==="not_available"?"Nessuna stima disponibile per questo dominio"
                    :"Traffico del sito non determinabile"}
                  </p>
                  <p className="mt-1">Dominio: {traffic.domain||"non identificato"} · Fonte: Vaneform
                    {traffic.month?" · Dati al "+traffic.month:""}
                    {traffic.confidence?" · Affidabilità dichiarata: "+traffic.confidence:""}
                  </p>
                  {ready && traffic.momChangePct!=null && Number.isFinite(traffic.momChangePct) &&
                    <p className="mt-1">Variazione sul mese precedente: {traffic.momChangePct>0?"+":""}{traffic.momChangePct.toLocaleString("it-IT")}%</p>}
                  {ready && <SiteTrafficDetails traffic={traffic}/>}
                  {traffic.scope==="domain_not_property" && <p className="mt-2 font-bold text-amber-900">Attenzione: la struttura è una pagina di un dominio condiviso. Queste visite NON sono attribuibili alla singola struttura.</p>}
                  <p className="mt-1 text-[#50627F]">{traffic.note}</p>
                  {traffic.reportUrl?.startsWith("https://vaneform.com/") && <a href={traffic.reportUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block font-bold underline">Apri la fonte Vaneform</a>}
                </div>;
              })()
              :<p className="mt-2 text-xs text-[#50627F]">Nessun dato acquisito. La lettura parte con Leonardo quando la chiave VANEFORM_API_KEY è configurata sull'agente Windows.</p>}
          </section>
          <details data-audit-block="commerciale" open={workspaceSection==="commerciale"} className="my-4 rounded-2xl border border-[#E5DDF1] bg-white">
            <summary className="cursor-pointer select-none p-4 text-sm font-black text-[#23124A]">Audit commerciale del sito diretto · prezzi, disponibilità e confronto OTA</summary>
            <div className="space-y-3 px-4 pb-4 text-xs text-[#23124A]">
              <p className="text-[#50627F]">Leonardo lavora per primo sulle date del periodo scelto e cerca prezzi e disponibilità nel booking engine del sito diretto. Booking verifica successivamente gli stessi soggiorni e guida il confronto con le altre OTA. Un importo generico non è un preventivo verificato.</p>
              {directDateDiscrepancies.length>0 && <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950">
                <b>Controllo date sito diretto / Booking: {directDateDiscrepancies.length} discrepanze da verificare.</b>
                {directDateDiscrepancies.slice(0,8).map((item,i)=><p key={i} className="mt-1">
                  {item.checkin} → {item.checkout} · {item.reason}
                </p>)}
                <p className="mt-2">Una data diversa non dimostra da sola una camera mancante. Non calcolare delta diretti su soggiorni non identici.</p>
              </div>}
              {browserPilotResult?.propertyId===activeAuditData.id && browserPilotResult.directCommercialAudit ?
                <>
                  <div className="rounded-xl border border-[#E5DDF1] bg-[#FBF9FF] p-3">
                    <b>Esito commerciale:</b> {({
                      booking_engine_not_found:"Booking engine non individuato sul sito",
                      request_only_no_booking_engine:"Solo modulo di richiesta, nessun motore di preventivazione",
                      website_not_configured:"Sito ufficiale non configurato",
                      engine_url_missing:"Percorso di prenotazione non verificato",
                      missing_booking_reference:"Date da confermare",
                      missing_direct_dates:"Date e ospiti da selezionare",
                      search_not_executed:"ATTENZIONE: nessuna ricerca date e tariffe realmente eseguita",
                      search_executed_dates_unconfirmed:"Ricerca inviata, date da confermare nel risultato",
                      search_executed_rates_unverified:"Ricerca eseguita, ma nessun prezzo camera verificato",
                      room_prices_observed:"Camere e prezzi acquisiti dal booking engine",
                      room_prices_observed_context_unconfirmed:"Prezzi delle camere acquisiti, date o occupazione da confermare",
                      unavailable_reported:"Nessuna camera disponibile secondo il booking engine",
                      robots_unverified:"Accesso al booking engine non consentito o non verificabile",
                      verified_rates:"Preventivi diretti verificati",
                      samples_observed:"Ricerca parziale, preventivi da verificare"
                    } as Record<string,string>)[browserPilotResult.directCommercialAudit.status||""] ||
                    browserPilotResult.directCommercialAudit.status||"Non verificato"} ·
                    {(browserPilotResult.directCommercialAudit.samples||[]).length} finestre esaminate ·
                    <b>{browserPilotResult.directCommercialAudit.searchedTotal??0} ricerche date effettivamente inviate</b> ·
                    <b>{(browserPilotResult.directCommercialAudit.observedRoomPrices||[]).length} prezzi delle camere letti</b> ·
                    {(browserPilotResult.directCommercialAudit.verifiedQuotes||[]).length} preventivi omogenei verificati.
                    {(browserPilotResult.directCommercialAudit.evidence||[]).map((reason,i)=><p key={i} className="mt-1 text-[#50627F]">{reason}</p>)}
                    <p className="mt-1 text-[#50627F]">Leonardo riporta i prezzi mostrati dopo la ricerca, anche con condizioni incomplete. Il confronto numerico OTA richiede basi e condizioni equivalenti.</p>
                  </div>
                  {directPriceDeltas.length>0 && <div className="rounded-xl border border-[#E5DDF1] bg-white p-3">
                    <b>Confronti confermati con Booking · stessa camera, occupazione e condizioni</b>
                    {directPriceDeltas.map((c,i)=><div key={i} className="mt-2 flex flex-wrap justify-between gap-2 border-t border-[#E5DDF1] pt-2">
                      <span>{c.checkin} · {c.room}</span>
                      <span>Diretto € {c.direct.toFixed(2)} · Booking € {c.booking.toFixed(2)} ·
                        <b className={c.delta>0?"text-rose-700":"text-emerald-700"}> {c.delta>0?"+":""}{c.delta.toFixed(1)}%</b>
                      </span>
                    </div>)}
                  </div>}
                  {(browserPilotResult.directCommercialAudit.samples||[]).map((sample,i)=>
                    <div key={sample.checkin+"-"+sample.checkout+"-"+i} className="rounded-xl border border-[#E5DDF1] bg-white p-3">
                      <b>{sample.checkin} → {sample.checkout}</b> · {sample.nights} notti · {sample.guests} ospiti
                      {sample.navigation && <p className={"mt-1 font-bold "+(sample.navigation.pageReached?"text-emerald-700":"text-rose-700")}>
                        Accesso booking engine: {sample.navigation.pageReached?"raggiunto":"NON RAGGIUNTO"} ·
                        via {sample.navigation.openingMethod==="official_site_cta"?"pulsante Prenota del sito":sample.navigation.openingMethod==="direct_url"?"URL diretto":"percorso non confermato"}
                        {sample.navigation.httpStatus!=null?" · HTTP "+sample.navigation.httpStatus:""}
                        {sample.navigation.siteHttpStatus!=null?" · Sito ufficiale HTTP "+sample.navigation.siteHttpStatus:""}
                        {sample.navigation.reason?" · "+sample.navigation.reason:""}
                      </p>}
                      {sample.diagnosticScreenshot && <p className="mt-1 font-bold text-amber-900">
                        Immagine diagnostica salvata sul PC: {sample.diagnosticScreenshot}
                      </p>}
                      {sample.formReadiness && <p className={"mt-1 font-bold "+(sample.formReadiness.ready?"text-emerald-700":"text-rose-700")}>
                        Modulo date dopo caricamento: {sample.formReadiness.ready?"PRONTO":"NON PRONTO"} ·
                        Arrivo {sample.formReadiness.checkin?"visibile":"non rilevato"} ·
                        Partenza {sample.formReadiness.checkout?"visibile":"non rilevata"} ·
                        {sample.formReadiness.controls??0} controlli ·
                        {sample.formReadiness.reason||""}
                      </p>}
                      <p className="mt-1">Esito: {sample.status==="search_submitted_dates_confirmed"?"Ricerca inviata e date confermate":
                        sample.status==="search_submitted_dates_unconfirmed"?"Ricerca inviata, date non confermate nel risultato":
                        sample.status==="date_context_observed"?"Date impostate; preventivo ancora non verificato":
                        sample.status==="dates_not_selectable"?"Calendario: date di agosto 2027 NON impostate":
                        sample.status==="calendar_not_navigable"?"Fermato: calendario non navigabile, settimane successive non ripetute":
                        sample.status==="date_inputs_observed_no_search"?"Date inserite ma ricerca di disponibilità NON avviata":
                        sample.status==="dates_unconfirmed"?"Date non confermate dopo ricerca":
                        "Verifica non completata"}</p>
                      <p className={"mt-1 font-bold "+(sample.searchSubmitted?"text-emerald-700":"text-rose-700")}>
                        Ricerca disponibilità inviata: {sample.searchSubmitted?"SÌ":"NO"}
                        {sample.searchAction?.action?" · "+sample.searchAction.action:""}
                        {sample.searchAction?.reason && !sample.searchSubmitted?" · "+sample.searchAction.reason:""}
                      </p>
                      <p className="mt-1 text-[#50627F]">Disponibilità: {sample.availability==="unavailable_reported"?"Indisponibilità dichiarata dal sito diretto":
                        sample.availability==="price_and_booking_action_observed"?"Camera con prezzo e tasto prenotazione osservati":"Non verificata"}
                        {" "}· Tariffe verificate: {(sample.quotes||[]).filter(q=>q.verified).length}</p>
                      {sample.availability==="unavailable_reported" && rateQuotes.some(q=>q.otaId==="booking" && q.pilotVerified===true
                        && q.stayDate===sample.checkin && q.nights===sample.nights && q.guests===sample.guests) &&
                        <p className="mt-1 font-black text-rose-700">Possibile asimmetria: Booking ha una tariffa verificata, il diretto dichiara indisponibilità. Verificare la medesima tipologia di camera.</p>}
                      {(sample.quotes||[]).length>0 && <div className="mt-2 space-y-1 rounded-lg bg-[#FBF9FF] p-2">
                        <b>Camere e prezzi mostrati dal booking engine</b>
                        {(sample.quotes||[]).slice(0,12).map((q,k)=><div key={k} className="flex flex-wrap justify-between gap-2 border-t border-[#E5DDF1] pt-1">
                          <span>{q.roomType}</span><span className="font-black">€ {Number(q.displayedAmount).toLocaleString("it-IT",{minimumFractionDigits:2})} · {q.displayedBasis==="stay_total_claimed"?"Indicazione di totale":"Base prezzo incerta"}</span>
                        </div>)}
                        <p className="text-amber-800">Prezzi letti dalla pagina di disponibilità. Il delta con Booking richiede la stessa camera, date, occupazione e condizioni.</p>
                      </div>}
                      {(sample.quotes||[]).length===0 && (sample.visiblePrices||[]).length>0 && <p className="mt-1 text-amber-800">Sono visibili importi, ma non sono attribuibili con certezza a camere e soggiorni: esclusi dal delta.</p>}
                      {["dates_not_selectable","dates_unconfirmed","navigation_error","date_inputs_observed_no_search","search_submitted_dates_unconfirmed"].includes(sample.status)
                        && sample.formDiagnostic && <details className="mt-2 rounded-lg border border-[#E5DDF1] p-2">
                        <summary className="cursor-pointer font-bold text-[#23124A]">Perché Leonardo non è riuscito a cercare · diagnostica modulo</summary>
                        <p className="mt-2 text-[#50627F]">Campi visualizzati: {(sample.formDiagnostic.fieldSamples||[]).map(f=>
                          [f.label||"senza etichetta",f.type||"",f.readOnly?"sola lettura":""].filter(Boolean).join(" · ")).join(" | ")||"nessun campo riconosciuto"}</p>
                        <p className="mt-1 text-[#50627F]">Pulsanti visibili: {(sample.formDiagnostic.searchActions||[]).join(" | ")||"nessuno"}</p>
                        <p className="mt-1 text-[#50627F]">Calendari custom: {sample.formDiagnostic.dateWidgets??0}</p>
                      </details>}
                      {(sample.dateAttempts||[]).some(attempt=>(attempt.dates?.trace||[]).length>0) &&
                        <details open className="mt-2 rounded-lg border border-[#E5DDF1] bg-[#FBF9FF] p-2">
                          <summary className="cursor-pointer font-bold">Passaggi calendario · anno, mese, giorno</summary>
                          {(sample.dateAttempts||[]).flatMap(a=>a.dates?.trace||[]).slice(-16).map((step,k)=>
                            <p key={k} className="mt-1 text-[#50627F]">{step}</p>)}
                          {(sample.dateAttempts||[]).map((attempt,k)=>attempt.dates?.displayedDates &&
                            <p key={"dates-"+k} className="mt-1 font-bold">Date effettivamente mostrate:
                              {" "}{attempt.dates.displayedDates.checkin||"non lette"} →
                              {" "}{attempt.dates.displayedDates.checkout||"non lette"}
                            </p>)}
                        </details>}
                      {(sample.evidence||[]).map((ev,k)=><p key={k} className="text-[#50627F]">{ev}</p>)}
                    </div>
                  )}
                  {!(browserPilotResult.directCommercialAudit.samples||[]).length &&
                    <p className="text-amber-800">{(browserPilotResult.directCommercialAudit.evidence||[]).join(" ")||"Nessun preventivo diretto confermato per le date scelte."}</p>}
                </>:
                <p className="text-[#50627F]">Nessun audit del diretto importato. Avvia Leonardo prima di Booking e delle altre OTA.</p>}
            </div>
          </details>
          <details data-audit-block="piani" open={workspaceSection==="piani"} className="my-4 rounded-2xl border border-[#E5DDF1] bg-white"><summary className="cursor-pointer select-none p-4 text-sm font-black text-[#23124A]">Piani tariffari, promozioni e sconti per canale · apri/chiudi</summary><div className="px-4 pb-4"><h3 className="mt-6 text-lg font-black text-[#23124A]">Piani tariffari, promozioni e sconti per canale</h3>
          <p className="mt-1 text-xs leading-5 text-[#50627F]">Registra soltanto ciò che compare sulla specifica scheda, con data e URL. Una dicitura “potresti avere uno sconto” non dimostra una promozione attiva; tariffe per iscritti o app vanno distinte da quelle pubbliche.</p>
          <label className="mt-3 block text-[11px] font-black text-[#23124A]">Sito diretto e listino
            <textarea value={answers["audit-policy-direct"]?.note ?? ""} onChange={(event) => updateAnswer("audit-policy-direct", { note: event.target.value })} placeholder="Periodi, prezzi, condizioni, fonte e data" className="mt-1.5 min-h-[65px] w-full resize-y rounded-xl border border-[#E0D7EC] bg-[#FBF9FF] px-3 py-2 text-xs font-medium leading-5 text-[#23124A]" />
          </label>
          <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
            {activeAuditData.otaPresence.map((channel) => <label key={`policy-${channel.id}`} className="rounded-xl border border-[#E5DDF1] bg-[#FBF9FF] p-3 text-[11px] font-black text-[#23124A]">
              {channel.platform} <span className="font-medium text-[#50627F]">· {channel.group}</span>
              <textarea value={answers[`audit-policy-${channel.id}`]?.note ?? ""} onChange={(event) => updateAnswer(`audit-policy-${channel.id}`, { note: event.target.value })} placeholder="Rimborsabile/parziale/non rimborsabile; Genius, mobile, member, pacchetti; URL e data. Se non verificato, dichiararlo." className="mt-2 min-h-[94px] w-full resize-y rounded-lg border border-[#E0D7EC] bg-white px-2.5 py-2 text-[11px] font-medium leading-5 text-[#23124A] placeholder:text-slate-400" />
            </label>)}
          </div>

          </div></details>
          <details data-audit-block="contenuti" open={workspaceSection==="contenuti"} className="my-4 rounded-2xl border border-[#D5D0E7] bg-white">
            <summary className="cursor-pointer select-none p-4 text-sm font-black text-[#23124A]">
              Dettaglio delle acquisizioni OTA · nome, foto, servizi e testi
              <span className="ml-2 font-medium text-[#50627F]">· {expediaPresentation?"Expedia acquisita":"Expedia non acquisita"} · {vrboPresentation?"Vrbo acquisita":"Vrbo non acquisita"} · {holiduPresentation?"Holidu acquisita":"Holidu non acquisita"}</span>
            </summary>
            <div className="grid gap-3 px-4 pb-4 md:grid-cols-2">
              <div className="rounded-xl border border-[#E5DDF1] bg-[#FBF9FF] p-3">
                <p className="text-xs font-black text-[#23124A]">Identità e nome commerciale</p>
                <p className="mt-2 text-[11px] text-[#50627F]"><b>Struttura Velora:</b> {activeAuditData.name}</p>
                <p className="mt-1 text-[11px] text-[#50627F]"><b>Expedia:</b> {expediaPresentation?.propertyName||"Non rilevato"}</p>
                <p className="mt-1 text-[11px] text-[#50627F]"><b>Vrbo:</b> {vrboPresentation?.propertyName||"Non rilevato"}</p>
                <p className="mt-1 text-[11px] text-[#50627F]"><b>Holidu:</b> {holiduPresentation?.propertyName||"Non rilevato"}</p>
                {expediaNameDifferent && <p className="mt-2 text-[11px] font-bold text-amber-800">Nome differente: verificare se è una variante commerciale o una scheda non pertinente. Non è conferma automatica d'identità.</p>}
                {expediaPresentation && <p className="mt-2 text-[10px] font-semibold text-[#50627F]">{expediaPresentation.identityVerified?"Identità dichiarata verificata per questa acquisizione":"Identità ancora da confermare"} · <a href={expediaPresentation.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">Apri fonte Expedia</a></p>}
              </div>
              <div className="rounded-xl border border-[#E5DDF1] bg-[#FBF9FF] p-3">
                <p className="text-xs font-black text-[#23124A]">Camere e inventario visibile</p>
                <p className="mt-2 text-[11px] text-[#50627F]">Expedia: <b>{expediaPresentation?expediaPresentation.roomCount+" tipologie rilevate":"non acquisito"}</b></p>
                <p className="mt-1 text-[11px] text-[#50627F]">Vrbo: <b>{vrboPresentation?vrboPresentation.roomCount+" alloggi con preventivo verificabile nel campione":"non acquisito"}</b></p>
                <p className="mt-1 text-[11px] text-[#50627F]">Holidu: <b>{holiduPresentation?holiduPresentation.roomCount+" alloggi con preventivo verificabile nel campione":"non acquisito"}</b></p>
                <p className="mt-1 text-[11px] text-[#50627F]">Booking: {browserPilotResult?.propertyId===activeAuditData.id
                  ? (browserPilotResult.roomReferences?.length||0) > 0
                    ? browserPilotResult.roomReferences?.length+" riferimenti campionati"
                    : "riferimenti camera non disponibili nel campione"
                  : "scansione comparabile non caricata"}</p>
                <p className="mt-2 text-[10px] text-[#50627F]">Confrontare soltanto stesse date, ospiti e reale unità; le tipologie pubblicate non equivalgono al numero di camere fisiche.</p>
              </div>
              <div className="rounded-xl border border-[#E5DDF1] bg-[#FBF9FF] p-3">
                <p className="text-xs font-black text-[#23124A]">Copertura fotografica</p>
                <p className="mt-2 text-[11px] text-[#50627F]">Expedia: <b>{expediaPresentation ? expediaPresentation.visibleImageCount===null ? "fotografie non campionate (aggiorna Companion)" : expediaPresentation.visibleImageCount+" immagini caricate nel campione" : "nessuna acquisizione"}</b></p>
                <p className="mt-1 text-[11px] text-[#50627F]">Vrbo: <b>{vrboPresentation ? vrboPresentation.visibleImageCount===null ? "non campionate" : vrboPresentation.visibleImageCount+" immagini caricate nel campione" : "nessuna acquisizione"}</b></p>
                <p className="mt-1 text-[11px] text-[#50627F]">Holidu: <b>{holiduPresentation ? holiduPresentation.visibleImageCount===null ? "non campionate" : holiduPresentation.visibleImageCount+" immagini caricate nel campione" : "nessuna acquisizione"}</b></p>
                {bookingExpediaComparison
                  ? <p className="mt-1 text-[11px] font-semibold text-[#50627F]">Campione di Giove: {bookingExpediaComparison.photoCountLeft} / {bookingExpediaComparison.photoCountRight} foto ({veloraAgentName(bookingExpediaComparison.leftAgent)} / {veloraAgentName(bookingExpediaComparison.rightAgent)})</p>
                  : <p className="mt-1 text-[11px] text-[#50627F]">Confronto con la galleria Booking non ancora rilevato da Giove.</p>}
                <p className="mt-2 text-[10px] text-[#50627F]">Il conteggio Chrome considera solo le immagini già caricate e visibili nel DOM. Non dimostra che una foto manchi davvero sull'altra OTA né che sia diversa.</p>
                {Boolean(expediaPresentation?.photoAltSamples.length) && <p className="mt-2 text-[10px] text-[#50627F]">Didascalie nel campione: {expediaPresentation?.photoAltSamples.slice(0,5).join(" · ")}</p>}
              </div>
              <div className="rounded-xl border border-[#E5DDF1] bg-[#FBF9FF] p-3">
                <p className="text-xs font-black text-[#23124A]">Servizi e descrizione</p>
                <p className="mt-2 text-[11px] text-[#50627F]">Expedia: {expediaPresentation?.visibleServices.length ? expediaPresentation.visibleServices.join(" · ") : "Servizi non acquisiti nel campione"}</p>
                <p className="mt-1 text-[11px] text-[#50627F]">Vrbo: {vrboPresentation?.visibleServices.length ? vrboPresentation.visibleServices.join(" · ") : "Servizi non acquisiti nel campione"}</p>
                <p className="mt-1 text-[11px] text-[#50627F]">Holidu: {holiduPresentation?.visibleServices.length ? holiduPresentation.visibleServices.join(" · ") : "Servizi non acquisiti nel campione"}</p>
                {bookingExpediaComparison?.differentServiceMentions.length
                  ? <p className="mt-2 text-[11px] font-semibold text-amber-800">Differenze testuali rilevate da Giove: {bookingExpediaComparison.differentServiceMentions.join(" · ")}</p>
                  : <p className="mt-2 text-[11px] text-[#50627F]">Nessuna differenza fra servizi verificata su entrambe le OTA.</p>}
                {expediaPresentation?.descriptionExcerpt && <p className="mt-2 text-[10px] text-[#50627F]"><b>Snippet Expedia:</b> {expediaPresentation.descriptionExcerpt}</p>}
                {bookingPresentation?.visibleExcerpt && <p className="mt-2 text-[10px] text-[#50627F]"><b>Estratto Booking:</b> {bookingPresentation.visibleExcerpt.slice(0,280)}</p>}
                <p className="mt-2 text-[10px] text-[#50627F]">Un servizio non citato nell'estratto non è necessariamente assente. La corrispondenza delle foto e dei testi integrali richiede acquisizioni complete su entrambi i portali.</p>
              </div>
            </div>
          </details>
          <details data-audit-block="asimmetrie" open={workspaceSection==="asimmetrie"} className="my-4 rounded-2xl border border-[#D5D0E7] bg-white">
            <summary className="cursor-pointer select-none p-4 text-sm font-black text-[#23124A]">Prezzi e asimmetrie · sito diretto master / Booking riferimento OTA · apri/chiudi</summary>
            <div className="px-4 pb-4">
          <h3 className="mt-4 text-lg font-black text-[#23124A]">Prezzi osservati per mese e delta tra OTA</h3>
          <p className="mt-1 text-xs leading-5 text-[#50627F]">Il <b>range</b> va dalla tipologia meno cara alla più cara effettivamente quotata per quelle date, usando il piano meno caro di ciascuna tipologia. Non è ADR reale (ricavi camere / camere vendute), né una media di tutto il mese. Un delta è ammesso soltanto quando è confermata la <b>stessa unità fisica</b>, oltre a date, ospiti, durata, colazione, cancellazione, pubblico, valuta e imposte uguali. “—” non significa prezzo zero.</p>
          <section className="velora-ota-matrix mt-4 overflow-hidden rounded-2xl border border-[#D5D0E7] bg-white" aria-label="Asimmetrie OTA per sezione">
            <div className="border-b border-[#E5DDF1] bg-[#F8F5FC] p-4">
              <h4 className="text-sm font-black text-[#23124A]">Barra delle asimmetrie · Sito diretto MASTER · Booking riferimento tra OTA</h4>
              <p className="mt-1 text-[11px] leading-5 text-[#50627F]">
                Il <b>sito diretto è il master commerciale</b> per tutti i canali. <b>Booking</b> è il primo confronto del diretto e determina le date comuni alle altre OTA. Per ogni canale: presenza scheda, fotografie, tipologie, tariffe e corrispondenza camere rispetto al diretto. Una camera vendibile sul diretto ma non trovata su una OTA richiede verifica delle stesse date, ospiti e unità fisica.
                Il verde indica un riscontro positivo nel campione, il rosso una criticità rilevata, l'ambra un dato incompleto e il grigio una verifica ancora impossibile.
              </p>
              {directDateDiscrepancies.length>0 && <p className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-2 text-[11px] font-bold text-amber-900">
                {directDateDiscrepancies.length} finestre del sito diretto non coincidono con il riferimento Booking.
                Verificare disponibilità e stessa tipologia; confronto diretto/OTA sospeso per quelle finestre.
              </p>}
              <p className="mt-1 text-[10px] font-semibold text-[#64748B]">
                Una scheda non individuata non è necessariamente inesistente. Rosso sulla presenza significa ricerca senza scheda pertinente verificata o assenza confermata, non automaticamente canale non distribuito. Fotografie e tariffe senza scheda restano non confrontabili. Le immagini uguali non si deducono dal solo numero di foto.
                Differenze tariffarie soltanto con stessa camera verificata, date, ospiti e condizioni.
              </p>
            </div>
            <div className="velora-ota-matrix__list" aria-label="Apri un canale per visualizzare le sei verifiche">
              <p className="velora-ota-matrix__intro">Seleziona un canale per leggere i sei controlli su scheda, fotografie, tipologie, tariffe e camere. Le verifiche e i dati acquisiti restano invariati.</p>
                {asymmetryWithDirect.map(row=>{
                  const styleFor=(state:string)=>state==="present"
                    ? "bg-emerald-500" : state==="missing"?"bg-rose-500"
                    : state==="candidate"||state==="blocked"?"bg-amber-400":"bg-slate-300";
                  const cell=(state:string,label:string,title:string)=>(
                    <div className="velora-ota-matrix__evidence min-w-0">
                      <strong className="velora-ota-matrix__cell-title">{title}</strong>
                      <div className="velora-ota-matrix__bar h-2 overflow-hidden rounded-full bg-[#EDE8F2]">
                        <div className={`h-full w-full rounded-full ${styleFor(state)}`}/>
                      </div>
                      <p className="velora-ota-matrix__cell-detail mt-1.5 text-[10px] font-semibold leading-[1.4] text-[#34435B]">{label}</p>
                    </div>);
                  return <details key={"asymmetry-"+row.otaId} className="velora-ota-matrix__item" data-status={row.presence}>
                    <summary className="velora-ota-matrix__summary">
                      <strong>{row.platform}</strong>
                      <span className="velora-ota-matrix__status">{row.presenceLabel}</span>
                      <span className="velora-ota-matrix__expand">Visualizza le 6 verifiche</span>
                    </summary>
                    <div className="velora-ota-matrix__checks">
                    <div className="velora-ota-matrix__source">
                      <p className="text-xs font-black text-[#23124A]">{row.platform}</p>
                      {row.url && <a className="mt-1 inline-block break-all text-[10px] font-semibold text-[#50627F] underline" href={row.url} target="_blank" rel="noopener noreferrer">{row.otaId==="sito"?"Apri booking engine":"Apri scheda"}</a>}
                    </div>
                    <div>
                      {cell(row.presence,row.presenceLabel,"1 · Presenza scheda")}
                      {row.otaId!=="sito" && <>
                      <select aria-label={`Verifica presenza ${row.platform}`}
                        value={answers["audit-ota-"+row.otaId]?.auditStatus||""}
                        onChange={event=>updateAnswer("audit-ota-"+row.otaId,{
                          auditStatus:event.target.value as AuditStatus,
                          note:event.target.value==="missing"
                            ? "Scheda non individuata nel frontend durante la verifica manuale. L'assenza definitiva non è dimostrata."
                            : answers["audit-ota-"+row.otaId]?.note||""
                        })}
                        className="mt-1.5 w-full min-w-0 rounded-md border border-[#DCCFEA] bg-white p-1 text-[10px] text-[#23124A]">
                        <option value="">Da verificare</option>
                        <option value="present">Scheda verificata (con URL)</option>
                        <option value="missing">Non individuata</option>
                        <option value="unverified">Accesso / identità incerti</option>
                      </select>
                      {row.url && <label className="mt-2 flex items-start gap-1.5 text-[10px] leading-4 text-[#50627F]">
                        <input type="checkbox" className="mt-0.5"
                          checked={Boolean(answers["audit-ota-"+row.otaId]?.note?.includes("Identità confermata dall\u0027operatore"))}
                          onChange={event=>{
                            const verified=event.target.checked;
                            if(verified && !window.confirm("Hai aperto la scheda OTA e verificato nome, località e fotografie della struttura corretta?"))return;
                            setOtaContentSnapshots(previous=>previous.map(item=>
                              item.otaId===row.otaId?{...item,identityVerified:verified}:item));
                            updateAnswer("audit-ota-"+row.otaId,{
                              auditStatus:verified?"present":"unverified",
                              note:verified
                                ? "Identità confermata dall'operatore dopo verifica di nome, località e fotografie. URL: "+row.url
                                : "Identità da riconfermare. URL candidato: "+row.url
                            });
                          }}/>
                        <span>Confermo identità dopo verifica nome, località e foto</span>
                      </label>}
                      </>}
                    </div>
                    {cell(row.photosState,row.photosLabel,"2 · Fotografie")}
                    {cell(row.roomState,row.roomLabel,"3 · Tipologie / Booking")}
                    <div>{cell(row.priceState,row.priceLabel,"4 · Tariffe / Booking")}
                      {row.differentPrices.length>0 && <p className="mt-1 text-[10px] text-rose-700">
                        Δ prezzi confrontabili: {row.differentPrices.slice(0,3).map(item=>`+${item.delta.toFixed(1)}%`.replace("+-","-")).join(" · ")}
                      </p>}
                    </div>
                    <div>{cell(row.directComparison.state,row.directComparison.label,"5 · Tariffe / Sito diretto")}
                      {row.directComparison.matched.length>0 && <p className="mt-1 text-[10px] font-bold text-[#23124A]">
                        Δ da sito diretto: {row.directComparison.matched.slice(0,3).map(item=>
                          `${item.delta>0?"+":""}${item.delta.toFixed(1)}%`).join(" · ")}
                      </p>}
                    </div>
                    {cell(row.directRoomComparison.state,row.directRoomComparison.label,"6 · Camere / Sito diretto")}
                    </div>
                  </details>;
                })}
            </div>
            <p className="border-t border-[#E5DDF1] bg-[#FCFAFF] px-4 py-2 text-[10px] text-[#50627F]">
              Il conteggio delle tipologie riguarda le <b>unità con preventivo letto</b>, non necessariamente l'inventario totale pubblicato.
              Senza pari date e ospiti, l'assenza di tariffe non equivale a indisponibilità o a una scheda mancante.
            </p>
          </section>
            </div>
          </details>
          <div id="velora-scraping-tools" data-audit-block="scraping" className="mt-4 rounded-2xl border border-[#C8A96B] bg-[#FFF9EC] p-4">
            <h4 className="text-sm font-black text-[#23124A]">Rilevazione locale gratuita</h4>
            <nav className="velora-quick-actions mt-3" aria-label="Navigazione rapida ai dati delle scansioni">
              <strong>Risultati delle scansioni:</strong>
              <button type="button" onClick={()=>navigateVelora("tariffe")}>Tariffe puntuali per OTA</button>
              <button type="button" onClick={()=>navigateVelora("asimmetrie")}>Mappa asimmetrie</button>
              <button type="button" onClick={()=>navigateVelora("report")}>Report completo</button>
            </nav>
            <p className="mt-1 text-[11px] leading-5 text-[#50627F]">Configura un test mirato scegliendo <b>periodo</b> e <b>OTA</b>. <b>Leonardo analizza per primo il sito diretto sulle date selezionate</b>; poi Booking verifica il primo confronto e determina le date confermate da replicare identiche sulle altre OTA, anche se Booking non è tra i canali visualizzati. Velora analizza soltanto i canali selezionati e riusa le schede già verificate. Il percorso tariffario resta pubblico: <b>sito diretto → date e ospiti selezionati → booking engine → camere e prezzi → confronto Booking → altre OTA</b>. Nessun login, registrazione, account, tariffa member o app. Con <b>Assistenza manuale attiva</b>, le pagine pubbliche con HTTP 429/403 vengono invece lasciate aperte in pausa (fino a 15 minuti), per permetterti di controllare se esiste una verifica visibile; se non c'è, puoi saltare quella OTA. Senza assistenza, l'esito viene registrato e il test prosegue automaticamente.</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <label className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-black ${localPilotGhost ? "border-emerald-300 bg-emerald-50 text-emerald-900" : "border-[#E5DDF1] bg-white text-[#50627F]"}`}>
                <input
                  type="checkbox"
                  checked={localPilotGhost}
                  disabled={localPilotRunning}
                  onChange={(event) => {
                    const enabled = event.target.checked;
                    setLocalPilotGhost(enabled);
                    window.localStorage.setItem("velora-pilot-ghost", enabled ? "1" : "0");
                  }}
                />
                Modalità Ghost · browser minimizzato
              </label>
              <label className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-black ${localPilotAssisted ? "border-amber-300 bg-amber-50 text-amber-900" : "border-[#E5DDF1] bg-white text-[#50627F]"}`}>
                <input
                  type="checkbox"
                  checked={localPilotAssisted}
                  disabled={localPilotRunning}
                  onChange={(event) => {
                    const enabled = event.target.checked;
                    setLocalPilotAssisted(enabled);
                    window.localStorage.setItem("velora-pilot-assisted", enabled ? "1" : "0");
                  }}
                />
                Assistenza manuale · pausa su verifica, HTTP 429 e scheda Holidu
              </label>
              {(localPilotRunning || localPilotElapsedMs > 0) && <span className="inline-flex items-center gap-2 text-xs font-black text-emerald-800">
                <span className={`h-2.5 w-2.5 rounded-full bg-emerald-500 ${localPilotRunning ? "animate-pulse" : ""}`} />
                {localPilotRunning ? "Scraping in corso" : "Ultimo test completato"}
                <span className="rounded-lg border border-emerald-200 bg-white px-2 py-1 font-mono text-[11px] text-[#23124A]">
                  {formatPilotElapsed(localPilotElapsedMs)}
                </span>
              </span>}
            </div>
            {localPilotRunning && <div className="mt-3 rounded-xl border border-emerald-200 bg-white p-3">
              <div className="mb-1 flex items-center justify-between gap-3 text-[10px] font-black text-[#23124A]">
                <span>{localPilotPhase || "Velora sta lavorando"}</span>
                <span className="inline-flex items-center gap-3">
                  <span className="font-mono">{formatPilotElapsed(localPilotElapsedMs)}</span>
                  <span>{Math.max(1, Math.min(99, localPilotProgress))}%</span>
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[#EEE8F4]">
                <div className="h-full rounded-full bg-emerald-500 transition-all duration-500" style={{ width: `${Math.max(1, Math.min(99, localPilotProgress))}%` }} />
              </div>
            </div>}
            {localPilotIntervention && <div role="alertdialog" aria-live="assertive" aria-label="Intervento manuale richiesto" className="fixed inset-x-3 top-4 z-[100] mx-auto max-w-2xl rounded-2xl border-2 border-amber-500 bg-amber-50 p-5 text-[#23124A] shadow-2xl md:top-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-black">Azione richiesta · {localPilotIntervention.label || localPilotIntervention.otaId || "OTA"}</p>
                <span className="rounded-full bg-amber-200 px-2 py-1 text-[9px] font-black uppercase tracking-wide">Scraping fermo · fino a 15 minuti</span>
              </div>
              {localPilotIntervention.reason && <p className="mt-2 text-[11px] font-semibold text-amber-950">{localPilotIntervention.reason}</p>}
              <p className="mt-2 text-xs font-semibold leading-5">{localPilotIntervention.instructions || "Completa nella finestra Chrome l\'azione richiesta dal portale, poi riprendi."}</p>
              <p className="mt-2 text-[11px] font-black text-[#23124A]">Per tornare da Chrome a Velora usa Alt+Tab. L'agente NON prosegue finché non premi uno dei pulsanti (o scadono 15 minuti).</p>
              {localPilotIntervention.type === "limited_frontend_review" && <p className="mt-2 text-[11px] font-semibold text-amber-900">HTTP 429/403 non è necessariamente un CAPTCHA: se non vedi una verifica che puoi completare, premi «Salta questa OTA».</p>}
              {localPilotIntervention.stay?.checkin && <p className="mt-2 text-[10px] font-black text-[#50627F]">Date da mantenere: {localPilotIntervention.stay.checkin} → {localPilotIntervention.stay.checkout} · {localPilotIntervention.stay.adults || 2} adulti</p>}
              <p className="mt-2 text-[10px] font-semibold text-[#50627F]"><b>Regola fissa:</b> Velora non effettua mai login, registrazione o accesso account e non usa tariffe member/app. L\'intervento serve solo per una scheda pubblica, cookie/consenso o una verifica visibile; poi riprende sul frontend pubblico.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => void respondLocalPilotIntervention("continue")} className="rounded-xl bg-[#23124A] px-4 py-2 text-xs font-black text-white">Ho completato · riprendi</button>
                <button type="button" onClick={() => void respondLocalPilotIntervention("skip")} className="rounded-xl border border-amber-400 bg-white px-4 py-2 text-xs font-black text-amber-950">Salta questa OTA</button>
              </div>
            </div>}
            <section className="mt-4 overflow-hidden rounded-2xl border border-[#D9D0E8] bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE3F2] bg-[#F9F7FC] p-4 sm:p-5">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#A9874A]">Velora · Rete agenti specializzati</p>
                  <h3 className="mt-1 text-lg font-black text-[#23124A]">Scraping, sito diretto e recensioni</h3>
                  <p className="mt-1 text-[11px] text-[#50627F]">Un unico centro di comando: seleziona i canali, imposta le date e avvia gli agenti. Giove valida gli esiti su richiesta.</p>
                </div>
                <button type="button" onClick={() => {setSpecialistExpanded(!specialistExpanded);if(!specialistExpanded) void refreshSpecialistStatuses();}} className="rounded-xl border border-[#C8A96B] bg-white px-4 py-2.5 text-xs font-black text-[#23124A]">
                  {specialistExpanded?"Riduci pannello":"Apri rete agenti"}
                </button>
              </div>
              {specialistExpanded && <div className="space-y-5 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-black uppercase tracking-wide text-[#23124A]">1 · Parametri della scansione</p>
                    <p className="mt-1 text-[11px] text-[#64748B]">Sequenza automatica: 1. Leonardo (sito diretto, MASTER commerciale), 2. Booking (primo confronto e lock date), 3. altre OTA.</p>
                  </div>
                  <span className="rounded-full border border-[#E5DDF1] bg-[#F4F0F8] px-3 py-1.5 text-[11px] font-black text-[#23124A]">{localPilotSelectedChannels.length + selectedSupportAgents.length}/12 agenti selezionati</span>
                </div>
              <div className="mt-4">
                <p className="mb-2 text-[10px] font-black uppercase tracking-wide text-[#50627F]">Periodo</p>
                <div className="flex flex-wrap gap-2">
                  {([
                    { value: 1 as LocalPilotPeriod, label: "1 mese", detail: "mese corrente" },
                    { value: 6 as LocalPilotPeriod, label: "6 mesi", detail: "mese corrente + 5" },
                    { value: 12 as LocalPilotPeriod, label: "12 mesi", detail: "fino allo stesso mese dell’anno prossimo" },
                    { value: "custom" as LocalPilotPeriod, label: "Calendario", detail: "intervallo a scelta" },
                  ]).map((option) => {
                    const selected = localPilotPeriod === option.value;
                    return <button
                      key={option.value}
                      type="button"
                      disabled={localPilotRunning || launchingBatch}
                      aria-pressed={selected}
                      onClick={() => {
                        setLocalPilotPeriod(option.value);
                        window.localStorage.setItem("velora-pilot-period", String(option.value));
                      }}
                      className={`rounded-xl border px-4 py-2 text-left text-xs font-black transition disabled:opacity-50 ${selected ? "border-[#23124A] bg-[#23124A] text-white shadow-sm" : "border-[#D8CEE7] bg-white text-[#50627F] hover:border-[#8F79AE] hover:bg-[#F8F5FB]"}`}
                    >
                      <span className="block">{option.label}</span>
                      <span className={`block text-[9px] font-semibold ${selected ? "text-white/75" : "text-[#7A6A91]"}`}>{option.detail}</span>
                    </button>;
                  })}
                </div>
              </div>

              {localPilotPeriod === "custom" && <div className="mt-4 rounded-xl border border-[#D8CEE7] bg-white p-4">
                <p className="mb-3 text-xs font-black text-[#23124A]">Intervallo personalizzato · soggiorni nel range selezionato</p>
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs font-semibold">Dal<input aria-label="Data inizio" type="date" disabled={localPilotRunning || launchingBatch} value={customPilotStart} onChange={e=>setCustomPilotStart(e.target.value)} className="mt-1 block w-full rounded-lg border p-2"/></label>
                  <label className="text-xs font-semibold">Al<input aria-label="Data fine" type="date" disabled={localPilotRunning || launchingBatch} min={customPilotStart} value={customPilotEnd} onChange={e=>setCustomPilotEnd(e.target.value)} className="mt-1 block w-full rounded-lg border p-2"/></label>
                  <label className="text-xs font-semibold">Notti<select value={customPilotNights} disabled={localPilotRunning || launchingBatch} onChange={e=>setCustomPilotNights(Number(e.target.value))} className="mt-1 block w-full rounded-lg border p-2">{[1,2,3,4,5,7,14].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
                  <label className="text-xs font-semibold">Ospiti<select value={customPilotAdults} disabled={localPilotRunning || launchingBatch} onChange={e=>setCustomPilotAdults(Number(e.target.value))} className="mt-1 block w-full rounded-lg border p-2">{Array.from({length:12},(_,i)=>i+1).map(n=><option key={n} value={n}>{n}</option>)}</select></label>
                  <label className="col-span-2 text-xs font-semibold">Campionamento<select value={customPilotFrequency} disabled={localPilotRunning || launchingBatch} onChange={e=>setCustomPilotFrequency(e.target.value as "daily"|"weekly"|"biweekly")} className="mt-1 block w-full rounded-lg border p-2"><option value="weekly">Settimanale</option><option value="biweekly">Ogni 14 giorni</option><option value="daily">Giornaliero</option></select></label>
                </div>
                <p className="mt-2 text-[10px] text-[#50627F]">Le date del campionamento sono tentativi: Leonardo cerca la prima disponibilità prenotabile, Booking ne conferma le stesse date e le OTA selezionate le riutilizzano. Senza prezzi diretti verificati, Booking cerca il primo soggiorno con prezzo confermato e lo segnala come confronto parziale. Il check-out resta nel periodo scelto.</p>
              </div>}

                <details className="rounded-lg border border-[#EEE8F4] bg-[#FAF9FC] text-[11px] text-[#50627F]">
                  <summary className="cursor-pointer px-3 py-2 font-bold text-[#23124A]">Come funzionano gli accessi Expedia, Vrbo e Holidu · apri guida</summary>
                  <p className="px-3 pb-3 leading-5">
                    Salva l’email dell’account in «Configura credenziali» (password vuota per Expedia/Vrbo con codice), quindi premi <strong>Accedi e verifica</strong> per entrare sul portale prima della scansione. Se serve un codice, inseriscilo personalmente nel Chrome dedicato e premi <strong>Ho completato l’accesso · Riprendi</strong>. Dopo la conferma potrai premere <strong>▶ Account</strong>. Non comunicare codici a Velora.
                  </p>
                </details>
                <div className="border-t border-[#EEE8F4] pt-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-black uppercase tracking-wide text-[#23124A]">2 · Seleziona gli agenti</p>
                      <p className="mt-1 text-[11px] text-[#64748B]">Un solo pannello: spunta il colore per includere l'agente, oppure premi ▶ per avviarlo da solo.</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <button type="button" disabled={Boolean(portalSessionBusy)} onClick={()=>void refreshPortalSessions()} className="text-[11px] font-black text-[#23124A] underline underline-offset-4 disabled:opacity-40">Rileggi accessi</button>
                      <button type="button" disabled={launchingBatch||localPilotRunning} onClick={()=>{
                        const all=LOCAL_PILOT_OTA_OPTIONS.map((item)=>item.id);
                        setLocalPilotSelectedChannels(all);
                        window.localStorage.setItem("velora-pilot-selected-channels",JSON.stringify(all));
                        setSelectedSupportAgents(["official_site","reviews"]);
                        window.localStorage.setItem("velora-pilot-selected-support-agents",'["official_site","reviews"]');
                      }} className="text-[11px] font-black text-[#23124A] underline underline-offset-4 disabled:opacity-40">Seleziona tutti</button>
                      <button type="button" disabled={launchingBatch||localPilotRunning} onClick={()=>{
                        setLocalPilotSelectedChannels([]);setSelectedSupportAgents([]);
                        window.localStorage.setItem("velora-pilot-selected-channels","[]");
                        window.localStorage.setItem("velora-pilot-selected-support-agents","[]");
                      }} className="text-[11px] font-black text-[#64748B] underline underline-offset-4 disabled:opacity-40">Deseleziona</button>
                    </div>
                  </div>
                  <div className="space-y-5">
                    {([
                      {id:"standard",title:"1 · Leonardo MASTER → Booking → altre OTA",subtitle:"Sito diretto prima di Booking; recensioni indipendenti"},
                      {id:"access",title:"2 · Agenti Chrome assistiti",subtitle:"Expedia, Vrbo, Holidu, Hotels.com e Travelocity · account solo dove richiesto"}
                    ] as const).map(group=>(
                      <section key={group.id} className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                            <h4 className="text-xs font-black text-[#23124A]">{group.title}</h4>
                            <p className="text-[10px] font-semibold text-[#64748B]">{group.subtitle}</p>
                          </div>
                        </div>
                        {group.id==="access" && <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#597591] bg-[#192D45] p-3 text-white">
                          <button type="button" onClick={openFiveOtaPortals} className="rounded-lg bg-[#7654D0] px-4 py-2.5 text-xs font-black text-white">Apri 5 OTA</button>
                          {([["expedia","Expedia"],["vrbo","Vrbo"],["holidu","Holidu"],["hotels","Hotels.com"],["travelocity","Travelocity"]] as const).map(([id,label])=>
                            <button key={id} type="button" onClick={()=>openSingleAssistedOta(id)}
                              className="rounded-lg border border-[#7894B6] bg-[#2A415E] px-3 py-2.5 text-xs font-bold text-white hover:bg-[#3C597B]">{label}</button>)}
                          <p className="w-full text-[11px] text-[#C6D6E7]">Scegli una OTA o apri tutte e cinque. Le acquisizioni rimangono nel pannello centrale finché non lo chiudi.</p>
                        </div>}
                        {group.id==="standard" && <div className="grid items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                          {SPECIALIST_AGENTS.filter(agent=>group.id==="access"
                            ? ASSISTED_PORTAL_IDS.includes(agent.id)
                            : !ASSISTED_PORTAL_IDS.includes(agent.id)).map((agent)=>{
                      const ota=LOCAL_PILOT_OTA_OPTIONS.find((item)=>item.id===agent.id);
                      const selected=ota?localPilotSelectedChannels.includes(agent.id):selectedSupportAgents.includes(agent.id);
                      const state=specialistStatuses[agent.id];
                      const working=Boolean(specialistBusy[agent.id]||state?.state==="running"||state?.state==="queued");
                      const active=ota?ota.active:agent.id==="official_site"
                        ?"border-amber-500 bg-amber-100 text-amber-950 shadow-sm"
                        :"border-purple-500 bg-purple-100 text-purple-950 shadow-sm";
                      const idle=ota?ota.idle:agent.id==="official_site"
                        ?"border-amber-300 bg-white text-amber-950 hover:bg-amber-50"
                        :"border-purple-300 bg-white text-purple-950 hover:bg-purple-50";
                      const loginPortal=LOGIN_PORTAL_IDS.includes(agent.id as LoginPortalId) ? agent.id as LoginPortalId : null;
                      const loginState=loginPortal?portalSessions[loginPortal]:undefined;
                      const loginOpen=loginState?.state==="open"||loginState?.state==="queued";
                      const loginProcessing=loginState?.state==="authenticating"||loginState?.state==="awaiting_user";
                      const stateText=loginState?.state==="awaiting_user"?"Assistenza login richiesta":state?.state==="queued"?"In coda":working?"In esecuzione":state?.state==="completed"
                        ?"Terminato · da validare":state?.state==="failed"?"Errore avvio / scansione":state?.hasResult?"Risultato archiviato":"Non avviato";
                      const toggle=()=>{
                        if(ota){
                          const next=selected?localPilotSelectedChannels.filter((id)=>id!==agent.id):[...localPilotSelectedChannels,agent.id];
                          const ordered=LOCAL_PILOT_OTA_OPTIONS.map((item)=>item.id).filter((id)=>next.includes(id));
                          setLocalPilotSelectedChannels(ordered);
                          window.localStorage.setItem("velora-pilot-selected-channels",JSON.stringify(ordered));
                        }else{
                          const next=selected?selectedSupportAgents.filter((id)=>id!==agent.id):[...selectedSupportAgents,agent.id];
                          setSelectedSupportAgents(next);
                          window.localStorage.setItem("velora-pilot-selected-support-agents",JSON.stringify(next));
                        }
                      };
                      return <div key={agent.id} data-velora-agent={agent.id} data-velora-selected={selected ? "yes" : "no"} className={
                        "flex h-full min-w-0 flex-col justify-between rounded-xl border p-3 transition "+
                        (group.id==="access"?"min-h-[232px]":"min-h-[110px]")+
                        " "+(selected?active:idle)
                      }>
                        <button type="button" onClick={toggle} disabled={launchingBatch||localPilotRunning}
                          aria-pressed={selected} aria-label={(selected?"Escludi ":"Seleziona ")+agent.name+" ("+agent.channel+")"}
                          className="flex w-full items-start gap-2 text-left disabled:opacity-50">
                          <span className={"mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] "+(selected?"border-current bg-white/75":"border-current/50 bg-white")}>{selected?"✓":""}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[12px] font-black leading-tight">{agent.name} <span className="font-semibold">({agent.channel})</span></span>
                            <span className="mt-1 block text-[10px] leading-tight opacity-75">{agent.detail}</span>
                          </span>
                          {agent.beta&&<span className="shrink-0 rounded-md bg-white/75 px-1.5 py-0.5 text-[9px] font-black">TEST</span>}
                        </button>
                        {(agent.id==="hotels"||agent.id==="travelocity") && <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-current/20 pt-3" data-velora-assisted-ota={agent.id}>
                          <a href={FAMILY_COMPANION_HOMES[agent.id]} target="_blank" rel="noopener noreferrer"
                            className="rounded-lg border border-[#7593B3] bg-[#263D59] px-3 py-2 text-[12px] font-bold text-[#F5F9FF]">
                            Apri sito
                          </a>
                          <button type="button" onClick={()=>captureFamilyFromChrome(agent.id as ExpediaFamilyOtaId)}
                            className="rounded-lg bg-[#5947B1] px-3 py-2 text-[12px] font-bold text-white">
                            Acquisisci da Chrome
                          </button>
                          <span className="text-[12px] font-semibold">Lettura assistita · nessun login obbligatorio</span>
                          <p className="w-full text-[11px] leading-5">{familyMessage[agent.id] || "Apri la scheda corretta, scegli le date Booking e poi acquisisci dal Chrome normale."}</p>
                          <button type="button" onClick={()=>setOtaWorkspaceOpen(true)}
                            className="rounded-lg border border-[#7593B3] bg-[#263D59] px-3 py-2 text-[12px] font-bold text-white">
                            Verifica e importa prezzi
                          </button>
                        </div>}
                        {(["trip","priceline","hotels","travelocity"] as const).includes(agent.id as "trip"|"priceline"|"hotels"|"travelocity") && <div className="mt-2 border-t border-current/15 pt-2">
                          {rateQuotes.some(q=>q.otaId===agent.id&&q.origin==="browser-assisted")
                            ? <p className="rounded-lg border border-emerald-700/60 bg-[#164A45] px-3 py-2 text-[12px] font-bold text-[#D8FFF0]">
                                Scheda con tariffe Chrome acquisite · dati da verificare
                              </p>
                            : manualOtaPresenceButton(agent.id as "trip"|"priceline"|"hotels"|"travelocity")}
                        </div>}
                        {agent.id==="official_site" && <p className="mt-2 rounded-md border border-amber-300/60 bg-white/85 px-2 py-1.5 text-[10px] font-semibold text-[#6B4F06]" role="status">
                          Versione Leonardo richiesta dal sito: <span className="font-mono break-all">{EXPECTED_LEONARDO_BUILD}</span>
                          <span className="block text-[9px] font-normal opacity-80">La versione Windows in esecuzione viene verificata al collegamento.</span>
                        </p>}
                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <span className="min-w-0 text-[10px] font-bold opacity-80">{stateText}</span>
                          {!loginPortal ? <button type="button" disabled={working||localPilotRunning}
                            onClick={()=>void launchAgentBatch([agent.id])}
                            title={"Avvia "+agent.name+" · Leonardo primo, poi Booking e le altre OTA"}
                            aria-label={"Avvia "+agent.name+" con Leonardo prima delle OTA e date sincronizzate con Booking"}
                            className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg bg-[#23124A] px-2 text-[10px] font-black text-white hover:bg-[#372368] disabled:cursor-not-allowed disabled:opacity-40">
                            ▶
                          </button> : agent.id==="vrbo" ? <button type="button"
                            disabled={vrboPresenceBusy||vrboPresence.state==="queued"||vrboPresence.state==="running"}
                            onClick={()=>void startVrboPresenceCheck()}
                            title="Cerca autonomamente la scheda Vrbo senza login, poi mostra un esito verificabile."
                            className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg bg-[#23124A] px-3 text-[10px] font-black text-white disabled:opacity-50">
                            {vrboPresenceBusy||vrboPresence.state==="queued"||vrboPresence.state==="running"?"Ricerca…":"▶ Verifica presenza"}
                          </button> : agent.id==="holidu" ? <button type="button"
                            onClick={captureHoliduFromChrome}
                            className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg bg-[#23124A] px-3 text-[10px] font-black text-white">
                            ▶ Chrome
                          </button> : <button type="button"
                            disabled={working||localPilotRunning||Boolean(portalSessionBusy)||loginProcessing}
                            onClick={()=>void launchAgentBatch([agent.id])}
                            title="Verifica ora il profilo Chrome sul PC. Se non è pronto, Velora mostra il motivo senza avviare il timer."
                            aria-label={"Avvia "+agent.name+" con account registrato"}
                            className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg bg-[#23124A] px-2 text-[10px] font-black text-white disabled:opacity-40">
                            ▶ Account
                          </button>}
                        </div>
                        {(specialistLaunchErrors[agent.id] || (state?.state==="failed" && state.error)) && <p className="mt-2 rounded-lg bg-red-50 px-2 py-1.5 text-[10px] font-bold text-red-800" role="alert">{specialistLaunchErrors[agent.id] || state?.error}</p>}
                        {loginPortal && <div className="mt-2 flex items-center justify-between gap-2 border-t border-current/15 pt-2">
                          <span className="text-[10px] font-semibold opacity-80">
                            {agent.id==="vrbo"?"Companion Chrome · nessun login richiesto":loginState?.state==="awaiting_user"?"Codice richiesto · completa nel Chrome":loginState?.state==="authenticating"?"Verifica login in esecuzione…":loginState?.state==="ready"?"Accesso confermato · pronto per la scansione":loginState?.state==="unverified"?"Accesso da verificare":loginState?.state==="access_limited"?"Accesso limitato da Expedia/Vrbo · login non iniziato":loginState?.state==="error"?"Errore login · vedi dettaglio":loginState?.state==="open"?"Accesso manuale aperto":loginState?.state==="queued"?"Apertura Chrome...":loginState?.credentialSaved?"Email salvata · premi Accedi e verifica":loginState?.profileSaved?"Profilo Chrome presente · login non verificato":"Accesso da configurare"}
                          </span>
                          <span className="flex shrink-0 gap-1">
                            {loginState?.state==="open" && <button type="button"
                              disabled={Boolean(portalSessionBusy)} onClick={()=>void openPortalListing(loginPortal)}
                              title="Apri l'URL noto della struttura nel Chrome dedicato"
                              className="rounded-lg border border-current/30 bg-white/85 px-2 py-1.5 text-[10px] font-black text-[#23124A] disabled:opacity-40">Scheda</button>}
                            <button type="button" disabled={Boolean(portalSessionBusy)||working||localPilotRunning||loginProcessing}
                              onClick={()=>void managePortalSession(loginPortal,loginOpen?"finish":"start")}
                              className="rounded-lg border border-current/30 bg-white/85 px-2.5 py-1.5 text-[10px] font-black text-[#23124A] disabled:opacity-40">
                              {portalSessionBusy===loginPortal?"Attendi...":loginOpen?"Chiudi e conserva":"Apri accesso"}
                            </button>
                          </span>
                        </div>}


                        {agent.id==="reviews" && <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-current/15 pt-2">
                          <button type="button" disabled={Boolean(portalSessionBusy)||working||localPilotRunning}
                            onClick={()=>void managePortalSession("reviews",["queued","open"].includes(portalSessions.reviews?.state||"")?"finish":"start")}
                            className="rounded-lg border border-current/30 bg-white/85 px-2.5 py-2 text-[10px] font-black text-[#23124A] disabled:opacity-40">
                            {portalSessionBusy==="reviews"?"Attendi...":["queued","open"].includes(portalSessions.reviews?.state||"")?"Chiudi e conserva":"Apri accesso Google"}
                          </button>
                          <span className="text-[10px] font-semibold">{portalSessions.reviews?.profileSaved?"Profilo Google locale presente · accesso da verificare durante la scansione":"Google pubblico · elenco potenzialmente limitato"}</span>
                          <p className="w-full text-[10px]">Accedi personalmente nel Chrome dedicato e chiudi da Velora. Il profilo viene riutilizzato da Ipazia; nessuna password acquisita. Se Google richiede nuovamente accesso, ripeti la preparazione.</p>
                        </div>}
                        {agent.id==="holidu" && <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-current/15 pt-2">
                          <button type="button" onClick={captureHoliduFromChrome}
                            className="rounded-lg bg-[#23124A] px-2.5 py-2 text-[10px] font-black text-white">Acquisisci da Chrome</button>
                          <span className="text-[10px] font-bold">Lettura pubblica, senza login</span>
                        </div>}
                        {agent.id==="vrbo" && <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-current/15 pt-2">
                          <span className="text-[10px] font-bold">Ricerca automatica · senza login</span>
                          <button type="button" onClick={()=>setVrboReviewOpen(open=>!open)}
                            className="rounded-lg border border-current/30 bg-white/80 px-2 py-2 text-[10px] font-black text-[#23124A]">
                            {vrboReviewOpen?"Chiudi dettaglio":"Dettaglio Vrbo"}
                          </button>
                          <span className="text-[10px] font-semibold">
                            {vrboPresence.state==="completed"&&vrboPresence.result?.propertyId===activeAuditData.id
                              ? vrboPresence.result.label
                              : vrboPresence.state==="running"?"Verifica in corso"
                              : "Presenza Vrbo da verificare"}
                          </span>
                          <button type="button" onClick={captureVrboFromChrome}
                            className="rounded-lg border border-current/30 bg-white/80 px-2 py-2 text-[10px] font-black text-[#23124A]">Acquisisci prezzo da Chrome</button>
                        </div>}
                        {agent.id==="expedia" && <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-current/15 pt-2">
                          <button type="button" onClick={captureExpediaFromChrome}
                            className="rounded-lg bg-[#23124A] px-2.5 py-2 text-[10px] font-black text-white">
                            Acquisisci da Chrome
                          </button>
                          <button type="button" onClick={()=>setExpediaReviewOpen(open=>!open)}
                            className="rounded-lg border border-current/30 bg-white/80 px-2 py-2 text-[10px] font-black text-[#23124A]">
                            {expediaReviewOpen?"Chiudi dettaglio":"Dettaglio Expedia"}
                          </button>
                          <span className="text-[10px] font-semibold">
                            {rateQuotes.filter(q=>q.otaId==="expedia"&&q.origin==="browser-assisted").length} tariffe registrate
                          </span>
                          <button type="button" onClick={()=>{
                            const pricing=document.getElementById("velora-pricing-details");
                            if(pricing instanceof HTMLDetailsElement)pricing.open=true;
                            const expedia=document.getElementById("velora-pricing-ota-expedia");
                            if(expedia instanceof HTMLDetailsElement)expedia.open=true;
                            expedia?.scrollIntoView({behavior:"smooth",block:"start"});
                          }} className="text-[10px] font-black underline">Vedi prezzi nell'audit OTA</button>
                        </div>}
                        {loginPortal && <div className="mt-2 border-t border-current/15 pt-2">{manualOtaPresenceButton(loginPortal)}</div>}
                        {loginPortal && <details className="mt-2 rounded-lg border border-current/20 bg-white/70 p-2">
                          <summary className="cursor-pointer text-[10px] font-black text-[#23124A]">Accessi, credenziali e test avanzati</summary>
                        {agent.id==="expedia" && <div className="mt-2 rounded-lg border border-[#D6C9EA] bg-[#F9F7FD] p-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="text-[11px] font-black text-[#23124A]">Firefox TEST · Expedia</p>
                              <p className="text-[10px] text-[#50627F]">Prova separata: non avvia scansioni, non cambia Chrome e non aggira restrizioni Expedia.</p>
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {!["starting","installing","navigating","opening_login","login_reached","blocked","manual_check"].includes(firefoxTest?.state||"")
                                ? <button type="button" disabled={firefoxTestBusy||working||localPilotRunning||loginProcessing}
                                    onClick={()=>void manageFirefoxTest("start")}
                                    className="rounded-lg bg-[#23124A] px-2.5 py-2 text-[10px] font-black text-white disabled:opacity-40">Prova Firefox</button>
                                : <button type="button" disabled={firefoxTestBusy||["starting","installing"].includes(firefoxTest?.state||"")}
                                    onClick={()=>void manageFirefoxTest("finish")}
                                    className="rounded-lg border border-[#23124A] bg-white px-2.5 py-2 text-[10px] font-black text-[#23124A] disabled:opacity-40">Chiudi test</button>}
                            </div>
                          </div>
                          {firefoxTest && firefoxTest.state!=="idle" && <p className="mt-2 text-[10px] font-semibold leading-relaxed text-[#23124A]" role="status" aria-live="polite">
                            {firefoxTest.state==="login_reached"?"✓ ":
                            firefoxTest.result==="blocked"?"Accesso Expedia negato · ":
                            firefoxTest.state==="human_check"?"Verifica umana in corso · ":
                            firefoxTest.state==="installing"?"Installazione · ":""}
                            {firefoxTest.message}
                          </p>}
                          {firefoxTest?.result==="blocked" && <p className="mt-2 text-[10px] leading-relaxed text-[#8A2834]" role="alert">
                            Expedia ha negato l'accesso al Firefox automatizzato. Anche una verifica umana completata non garantisce l'autorizzazione del portale.
                            Non ripetere questa prova per cercare di aggirare il blocco: per tariffe e disponibilità automatiche valuta
                            {" "}<a href="https://developers.expediagroup.com/rapid/lodging/shopping/about-shopping-api"
                              target="_blank" rel="noreferrer" className="font-black underline">Expedia Rapid Shopping API</a>
                            {" "}(richiede accordo e credenziali partner; non basta l'account Expedia personale).
                          </p>}
                          <p className="mt-2 text-[10px] text-[#64748B]">Al primo test Velora scarica automaticamente Firefox di Playwright. Se Expedia lo limita, si ferma senza nuovi tentativi.</p>
                        </div>}
                        {loginPortal && <div className="mt-2 flex flex-col gap-1">
                          {loginState?.credentialSaved && <button type="button"
                            disabled={working||localPilotRunning||Boolean(portalSessionBusy)||loginProcessing||loginOpen||loginState?.state==="ready"}
                            onClick={()=>void startPortalAccountCheck(loginPortal)}
                            title="Accedi al portale prima di avviare la scansione; inserisci personalmente l'eventuale codice temporaneo."
                            className="w-full rounded-lg border border-[#23124A] bg-white px-2.5 py-2 text-[11px] font-black text-[#23124A] disabled:opacity-40">
                            {loginState?.state==="ready"?"Accesso verificato":"Accedi e verifica"}
                          </button>}
                          {["ready","unverified","error","access_limited"].includes(loginState?.state||"") && loginState?.message && <p className="text-[10px] font-semibold leading-snug opacity-80" role="status">
                            {loginState.message}
                          </p>}
                        </div>}
                        {loginPortal && loginState?.state==="awaiting_user" && <div className="mt-2 rounded-lg border border-amber-400 bg-white p-2 text-amber-950" role="alert">
                          <p className="text-[11px] font-black">Verifica umana richiesta</p>
                          <p className="mt-1 text-[10px] leading-snug">
                            {loginState.message||"Inserisci il codice nel Chrome dedicato, poi riprendi."}
                            {" "}Non comunicare il codice a Velora o in chat. Il browser resta aperto durante la pausa.
                          </p>
                          <button type="button"
                            disabled={Boolean(portalSessionBusy)}
                            onClick={()=>void resumeAgentLogin(loginPortal)}
                            className="mt-2 w-full rounded-lg bg-[#23124A] px-2 py-2 text-xs font-black text-white disabled:opacity-40">
                            Ho completato l'accesso · Riprendi
                          </button>
                        </div>}
                        {loginPortal && <div className="mt-2 border-t border-current/15 pt-2">
                          {portalSavedAccounts[loginPortal]?.credentialSaved && portalSavedAccounts[loginPortal]?.savedEmail
                            ? <div className="mb-2 rounded-lg border border-emerald-300 bg-emerald-50 p-2" role="status">
                                <p className="text-[10px] font-black text-emerald-800">✓ EMAIL SALVATA SU QUESTO PC</p>
                                <p className="mt-1 break-all text-[12px] font-black text-emerald-950">{portalSavedAccounts[loginPortal].savedEmail}</p>
                                <p className="mt-1 text-[10px] text-emerald-800">Verificata nel Gestore credenziali Windows. Il login su Expedia/Vrbo è un passaggio separato.</p>
                              </div>
                            : <p className="mb-2 text-[10px] font-semibold opacity-80" role="status">
                                {portalSavedAccounts[loginPortal]?.error
                                  ? "Email non verificabile: "+portalSavedAccounts[loginPortal].error
                                  : loginState?.credentialSaved
                                    ? "Email registrata in Windows · rilettura non ancora confermata"
                                    : "Nessuna email salvata su questo PC"}
                              </p>}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[10px] font-semibold opacity-80">
                              {portalSavedAccounts[loginPortal]?.credentialSaved?"Email memorizzata in Windows":loginState?.credentialSaved?"Email da verificare":"Credenziali non memorizzate"}
                            </span>
                            <div className="flex gap-2">
                              {loginState?.credentialSaved && <button type="button"
                                disabled={Boolean(portalSessionBusy)||working}
                                onClick={()=>void managePortalCredentials(loginPortal,"remove")}
                                className="text-[10px] font-bold underline disabled:opacity-40">Elimina accesso</button>}
                              <button type="button" disabled={Boolean(portalSessionBusy)||working}
                                onClick={()=>{
                                  const isOpening=portalCredentialEditing!==loginPortal;
                                  if(isOpening) setPortalCredentialDrafts(old=>({...old,[loginPortal]:{
                                    email:portalSavedAccounts[loginPortal]?.savedEmail||old[loginPortal]?.email||"",password:""
                                  }}));
                                  setPortalCredentialEditing(isOpening?loginPortal:null);
                                }}
                                className="text-[10px] font-black underline disabled:opacity-40">
                                {portalCredentialEditing===loginPortal?"Annulla":"Configura credenziali"}
                              </button>
                            </div>
                          </div>
                          {portalCredentialEditing===loginPortal && <div className="mt-2 flex flex-col gap-2 rounded-lg bg-white/85 p-2">
                            <label className="text-[10px] font-bold">Email account esistente
                              <input type="email" autoComplete="off"
                                value={portalCredentialDrafts[loginPortal]?.email??portalSavedAccounts[loginPortal]?.savedEmail??""}
                                onChange={e=>setPortalCredentialDrafts(old=>({...old,[loginPortal]:{email:e.target.value,password:old[loginPortal]?.password||""}}))}
                                className="mt-1 w-full rounded-md border border-current/25 bg-white px-2 py-1.5 text-xs" />
                            </label>
                            <label className="text-[10px] font-bold">Password (lascia vuoto se Expedia o Vrbo usano soltanto un codice email)
                              <input type="password" autoComplete="new-password"
                                value={portalCredentialDrafts[loginPortal]?.password||""}
                                onChange={e=>setPortalCredentialDrafts(old=>({...old,[loginPortal]:{email:old[loginPortal]?.email||"",password:e.target.value}}))}
                                className="mt-1 w-full rounded-md border border-current/25 bg-white px-2 py-1.5 text-xs" />
                            </label>
                            <p className="text-[10px] opacity-80">Dopo «Salva» l'email verrà riletta dal PC e mostrata sopra anche quando riapri Velora. La password non viene mai mostrata né salvata nel browser. Non inserire codici OTP qui.</p>
                            <button type="button" disabled={Boolean(portalSessionBusy)}
                              onClick={()=>void managePortalCredentials(loginPortal,"save")}
                              className="rounded-lg bg-[#23124A] px-3 py-2 text-xs font-black text-white disabled:opacity-40">
                              Salva accesso sul PC
                            </button>
                          </div>}
                        </div>}
                        </details>}
                      </div>;
                          })}
                        </div>}
                      </section>
                    ))}
                  </div>
                  {otaWorkspaceOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#091525]/80 p-3 sm:p-6"><aside data-velora-assisted-dialog role="dialog" aria-modal="true" aria-label="Acquisizione assistita OTA" className="max-h-[92vh] w-full max-w-[1100px] overflow-y-auto rounded-2xl border-2 border-[#506987] bg-[#14273F] p-4 text-[#F1F7FF] shadow-2xl">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-semibold text-[#F5F8FC]">Acquisizione assistita · {otaWorkspaceSelection==="all"?"5 OTA":({expedia:"Expedia",vrbo:"Vrbo",holidu:"Holidu",hotels:"Hotels.com",travelocity:"Travelocity"} as const)[otaWorkspaceSelection]}</h3>
                        <p className="text-[12px] leading-5 text-[#D0DCE9]">Struttura: <b>{activeAuditData.name}</b> · Expedia, Vrbo, Holidu, Hotels.com e Travelocity. Imposta date e ospiti identici a Booking e acquisisci solo la scheda corretta.</p>
                      </div>
                      <button type="button" onClick={()=>setOtaWorkspaceOpen(false)}
                        className="rounded-lg border px-3 py-1 text-xs font-medium text-white">Chiudi</button>
                    </div>
                    <p className="mt-2 text-[12px] text-[#D0DCE9]" role="status">{otaWorkspaceMessage}</p>
                    <p className="mt-1 text-[12px] font-medium leading-5 text-[#D0DCE9]">
                      {familyCompanionSupported
                        ? "Chrome Companion "+(companionVersion||"0.4.5")+" · acquisizione su 5 OTA disponibile"
                        : "Per Tesla e Newton aggiorna Chrome Companion alla versione 0.4.5; le tre OTA precedenti restano utilizzabili."}
                      {!familyCompanionSupported && <> · <a className="underline" href="https://diegobh26.github.io/velora-autovalutazione/velora-expedia-companion.zip" target="_blank" rel="noopener noreferrer">Scarica Companion 0.4.5</a></>}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" onClick={openFiveOtaPortals}
                        className="rounded-lg bg-[#5947B1] px-4 py-2 text-[12px] font-medium text-white">
                        Apri tutte e 5 le OTA
                      </button>
                      <button type="button" onClick={openThreeOtaPortals}
                        className="rounded-lg border border-[#7892B6] bg-[#263B55] px-4 py-2 text-[12px] font-medium text-white">
                        Apri Expedia + Vrbo + Holidu
                      </button>
                    </div>
                    <div className={"mt-3 grid gap-3 "+(otaWorkspaceSelection==="all"?"md:grid-cols-3":"grid-cols-1")}>
                      <div className={(otaWorkspaceSelection!=="all"&&otaWorkspaceSelection!=="expedia"?"hidden ":"")+"min-w-0 rounded-xl border border-[#516C88] bg-[#1B3149] p-3"}>
                        <div className="flex items-center justify-between gap-2">
                          <b className="text-sm">Ercole · Expedia</b>
                          <a href="https://www.expedia.it/" target="_blank" rel="noopener noreferrer" className="text-xs font-bold underline">Apri sito</a>
                        </div>
                        {companionInstalled && !["0.4.3","0.4.4","0.4.5"].includes(companionVersion) && <p className="mt-2 rounded-md border border-amber-400 bg-[#273E58] px-2 py-1 text-[12px] font-medium text-[#FFE7BE]">
                          Expedia richiede Companion 0.4.3 o successivo per associare i prezzi alle camere nei layout a colonne: attuale {companionVersion||"sconosciuta"}. Scarica lo ZIP aggiornato, sostituisci i file dell'estensione, premi Ricarica in chrome://extensions e Ctrl+F5 qui.
                        </p>}
                        <p className="my-2 text-[12px] text-[#D0DCE9]">{companionCapture?.propertyId===activeAuditData.id?companionCapture.rooms.length+" camere lette":"Da acquisire"}</p>
                        <button type="button" onClick={captureExpediaFromChrome} className="w-full rounded-lg bg-[#6D50BB] px-3 py-2.5 text-xs font-medium text-white">Acquisisci Expedia</button>
                        <button type="button" onClick={importCompanionExpediaRates}
                          disabled={!companionCapture || companionCapture.propertyId!==activeAuditData.id ||
                            !companionCapture.rooms.length ||
                            !(matchingExpediaProperty(companionCapture.propertyName+" "+companionCapture.pageTitle,activeAuditData.name,activeAuditData.city)||companionIdentityConfirmed)}
                          className="mt-2 w-full rounded-lg border border-[#90A8C8] bg-[#36536F] px-3 py-2.5 text-xs font-medium text-white hover:bg-[#4A6889] disabled:cursor-not-allowed disabled:opacity-65">
                          {companionCapture?.propertyId===activeAuditData.id
                            ? "Importa "+companionCapture.rooms.length+" tariffe Expedia" : "Importa tariffe Expedia"}
                        </button>
                        {manualOtaPresenceButton("expedia")}
                        <p className="mt-2 max-h-20 overflow-y-auto text-[12px] text-[#D0DCE9]">{companionMessage||"Camere, prezzi e contenuti dalla pagina visibile."}</p>
                        {companionCapture?.propertyId===activeAuditData.id && !matchingExpediaProperty(companionCapture.propertyName+" "+companionCapture.pageTitle,activeAuditData.name,activeAuditData.city) &&
                          <label className="mt-2 flex items-start gap-2 text-[12px] text-[#FFDEA5]">
                            <input type="checkbox" checked={companionIdentityConfirmed} onChange={e=>setCompanionIdentityConfirmed(e.target.checked)}/>
                            Confermo identità dopo aver verificato nome, località e foto
                          </label>}
                        {companionCapture?.propertyId===activeAuditData.id && <p className="mt-1 text-[12px] text-[#D0DCE9]">{companionCapture.checkin} → {companionCapture.checkout} · {companionCapture.guests} ospiti</p>}
                      </div>
                      <div className={(otaWorkspaceSelection!=="all"&&otaWorkspaceSelection!=="vrbo"?"hidden ":"")+"min-w-0 rounded-xl border border-[#516C88] bg-[#1B3149] p-3"}>
                        <div className="flex items-center justify-between gap-2">
                          <b className="text-sm">Atlante · Vrbo</b>
                          <a href="https://www.vrbo.com/it-it/" target="_blank" rel="noopener noreferrer" className="text-xs font-bold underline">Apri sito</a>
                        </div>
                        <p className="my-2 text-[12px] text-[#D0DCE9]">{vrboCapture?.propertyId===activeAuditData.id?vrboCapture.rooms.length+" totali letti":"Da acquisire"}</p>
                        <button type="button" onClick={captureVrboFromChrome} className="w-full rounded-lg bg-[#6D50BB] px-3 py-2.5 text-xs font-medium text-white">Acquisisci Vrbo</button>
                        <button type="button" onClick={importVrboCompanionRates}
                          disabled={!vrboCapture || vrboCapture.propertyId!==activeAuditData.id ||
                            !vrboCapture.rooms.length ||
                            !(matchingExpediaProperty(vrboCapture.propertyName+" "+vrboCapture.pageTitle,activeAuditData.name,activeAuditData.city)||vrboIdentityConfirmed)}
                          className="mt-2 w-full rounded-lg border border-[#90A8C8] bg-[#36536F] px-3 py-2.5 text-xs font-medium text-white hover:bg-[#4A6889] disabled:cursor-not-allowed disabled:opacity-65">
                          {vrboCapture?.propertyId===activeAuditData.id
                            ? "Importa "+vrboCapture.rooms.length+" tariffe Vrbo" : "Importa tariffe Vrbo"}
                        </button>
                        <button type="button" disabled={vrboPresenceBusy||vrboPresence.state==="running"||vrboPresence.state==="queued"}
                          onClick={()=>void startVrboPresenceCheck()}
                          className="mt-2 w-full rounded-lg border border-[#567DA6] bg-[#273E58] px-2 py-2 text-[12px] font-semibold text-[#F5F8FC] disabled:opacity-65">
                          {vrboPresenceBusy||vrboPresence.state==="running"||vrboPresence.state==="queued"?"Ricerca scheda in corso…":"Cerca presenza automaticamente"}
                        </button>
                        {vrboPresence.state==="completed"&&vrboPresence.result?.propertyId===activeAuditData.id&&
                          <p className="mt-1 text-[12px] font-medium text-[#D0DCE9]">{vrboPresence.result.label}</p>}
                        {manualOtaPresenceButton("vrbo")}
                        <p className="mt-2 max-h-20 overflow-y-auto text-[12px] text-[#D0DCE9]">{vrboMessage||"La pagina di ricerca non basta: serve una scheda alloggio."}</p>
                        {vrboCapture?.propertyId===activeAuditData.id && !matchingExpediaProperty(vrboCapture.propertyName+" "+vrboCapture.pageTitle,activeAuditData.name,activeAuditData.city) &&
                          <label className="mt-2 flex items-start gap-2 text-[12px] text-[#FFDEA5]">
                            <input type="checkbox" checked={vrboIdentityConfirmed} onChange={e=>setVrboIdentityConfirmed(e.target.checked)}/>
                            Confermo identità dopo aver verificato nome, località e foto
                          </label>}
                        {vrboCapture?.propertyId===activeAuditData.id && <p className="mt-1 text-[12px] text-[#D0DCE9]">{vrboCapture.checkin} → {vrboCapture.checkout} · {vrboCapture.guests} ospiti</p>}
                      </div>
                      <div className={(otaWorkspaceSelection!=="all"&&otaWorkspaceSelection!=="holidu"?"hidden ":"")+"min-w-0 rounded-xl border border-[#516C88] bg-[#1B3149] p-3"}>
                        <div className="flex items-center justify-between gap-2">
                          <b className="text-sm">Mercurio · Holidu</b>
                          <a href="https://www.holidu.it/" target="_blank" rel="noopener noreferrer" className="text-xs font-bold underline">Apri sito</a>
                        </div>
                        <p className="my-2 text-[12px] text-[#D0DCE9]">{holiduCapture?.propertyId===activeAuditData.id?holiduCapture.rooms.length+" totali letti":"Da acquisire"}</p>
                        <button type="button" onClick={captureHoliduFromChrome} className="w-full rounded-lg bg-[#6D50BB] px-3 py-2.5 text-xs font-medium text-white">Acquisisci Holidu</button>
                        <button type="button" onClick={importHoliduCompanionRates}
                          disabled={!holiduCapture || holiduCapture.propertyId!==activeAuditData.id ||
                            !holiduCapture.rooms.length ||
                            !(matchingExpediaProperty(holiduCapture.propertyName+" "+holiduCapture.pageTitle,activeAuditData.name,activeAuditData.city)||holiduIdentityConfirmed)}
                          className="mt-2 w-full rounded-lg border border-[#90A8C8] bg-[#36536F] px-3 py-2.5 text-xs font-medium text-white hover:bg-[#4A6889] disabled:cursor-not-allowed disabled:opacity-65">
                          {holiduCapture?.propertyId===activeAuditData.id
                            ? "Importa "+holiduCapture.rooms.length+" tariffe Holidu" : "Importa tariffe Holidu"}
                        </button>
                        {manualOtaPresenceButton("holidu")}
                        <p className="mt-2 max-h-20 overflow-y-auto text-[12px] text-[#D0DCE9]">{holiduMessage||"Legge solo un annuncio Holidu autentico, non un rinvio a un'altra OTA."}</p>
                        {holiduCapture?.propertyId===activeAuditData.id && !matchingExpediaProperty(holiduCapture.propertyName+" "+holiduCapture.pageTitle,activeAuditData.name,activeAuditData.city) &&
                          <label className="mt-2 flex items-start gap-2 text-[12px] text-[#FFDEA5]">
                            <input type="checkbox" checked={holiduIdentityConfirmed} onChange={e=>setHoliduIdentityConfirmed(e.target.checked)}/>
                            Confermo identità dopo aver verificato nome, località e foto
                          </label>}
                        {holiduCapture?.propertyId===activeAuditData.id && <p className="mt-1 text-[12px] text-[#D0DCE9]">{holiduCapture.checkin} → {holiduCapture.checkout} · {holiduCapture.guests} ospiti</p>}
                      </div>
                    </div>
                    <div className={"mt-3 grid gap-3 "+(otaWorkspaceSelection==="all"?"md:grid-cols-2":"grid-cols-1")} aria-label="Hotels.com e Travelocity - acquisizione assistita">
                      {(["hotels","travelocity"] as const).filter(otaId=>otaWorkspaceSelection==="all"||otaWorkspaceSelection===otaId).map(otaId=>{
                        const capture=familyCapture[otaId]?.propertyId===activeAuditData.id?familyCapture[otaId]:undefined;
                        const match=capture?matchingExpediaProperty(
                          capture.propertyName+" "+capture.pageTitle,activeAuditData.name,activeAuditData.city):false;
                        const confirmed=match||familyIdentityConfirmed[otaId];
                        const label=FAMILY_COMPANION_LABELS[otaId];
                        const imported=rateQuotes.filter(q=>q.otaId===otaId&&q.origin==="browser-assisted").length;
                        return <section key={otaId} className="min-w-0 rounded-xl border border-[#516C88] bg-[#1B3149] p-4 text-[#F2F8FF]">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <strong className="text-[15px]">{otaId==="hotels"?"Tesla":"Newton"} · {label}</strong>
                            <a href={FAMILY_COMPANION_HOMES[otaId]} target="_blank" rel="noopener noreferrer"
                              className="text-[12px] font-medium text-[#D9D0FF] underline">Apri sito</a>
                          </div>
                          <p className="mt-2 text-[12px] leading-5 text-[#D0DCE9]">
                            Naviga nella scheda hotel sul Chrome normale. Se il portale mostra HTTP 429,
                            login o CAPTCHA senza una pagina tariffaria accessibile, nessun prezzo verrà importato.
                          </p>
                          <div className="mt-3 flex flex-col gap-2">
                            <button type="button" onClick={()=>captureFamilyFromChrome(otaId)}
                              className="w-full rounded-lg bg-[#6D50BB] px-3 py-2.5 text-[12px] font-semibold text-white">
                              Acquisisci da Chrome
                            </button>
                            <button type="button" onClick={()=>importFamilyCompanionRates(otaId)}
                              disabled={!capture?.rooms.length||!confirmed}
                              className="w-full rounded-lg border border-[#90A8C8] bg-[#36536F] px-3 py-2.5 text-[12px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-65">
                              Importa {capture?.rooms.length||0} tariffe
                            </button>
                          </div>
                          {capture && <div className="mt-3 rounded-lg border border-[#526B83] bg-[#203C56] p-3 text-[12px] leading-5">
                            <p><b>Pagina osservata:</b> {capture.propertyName||"Nome non individuato"}</p>
                            <p><b>Soggiorno:</b> {capture.checkin||"Data non letta"} → {capture.checkout||"Data non letta"} · {capture.guests||"?"} adulti</p>
                            <p><b>Prezzi totali rilevati:</b> {capture.rooms.length} · <b>Già importati:</b> {imported}</p>
                            {capture.rooms.some(room=>room.currency==="USD") && <p role="status" className="mt-2 rounded-lg border border-amber-500/70 bg-[#443620] p-2 font-bold text-[#FFE6A2]">
                              ATTENZIONE: importi in dollari ($). Velora li conserva in USD e non calcola scostamenti in euro. Nessuna conversione automatica.
                            </p>}
                            {capture.rooms.length>0 && <div className="mt-2 max-h-64 space-y-1 overflow-auto" aria-label={"Totali camera letti su "+label}>
                              {capture.rooms.map((room,i)=><div key={room.roomType+"-"+i} className="flex flex-wrap items-start justify-between gap-2 border-b border-[#4C6882] py-2">
                                <span className="max-w-[76%]">{room.roomType}</span>
                                <b className="text-[#E5EFFF]">{observedRateLabel(room.total,room.currency)}</b>
                              </div>)}
                            </div>}
                            {!match && <label className="mt-2 flex items-start gap-2">
                              <input type="checkbox" checked={familyIdentityConfirmed[otaId]}
                                onChange={e=>setFamilyIdentityConfirmed(prev=>({...prev,[otaId]:e.target.checked}))}/>
                              Ho confrontato nome, località e fotografie: è esattamente la struttura attiva
                            </label>}
                          </div>}
                          <p className="mt-2 text-[12px] leading-5 text-[#E1ECFF]" role="status">
                            {familyMessage[otaId]||"Dati da acquisire. Tariffe manuali e automatiche resteranno distinte."}
                          </p>
                          {familyLogMessage[otaId]&&<p className="mt-2 rounded-lg border border-[#547C9A] bg-[#233F57] p-2 text-[12px] leading-5" role="status">
                            Registro Giove: {familyLogMessage[otaId]}
                          </p>}
                          {imported>0&&<button type="button"
                            onClick={()=>void logFamilyCompanionActivity(
                              otaId,"imported",imported,
                              rateQuotes.some(q=>q.otaId===otaId&&q.currency==="USD")?"USD":"EUR"
                            )}
                            className="mt-2 w-full rounded-lg border border-[#7197BC] bg-[#294663] px-3 py-2 text-[12px] font-medium text-white">
                            Registra su Giove le {imported} tariffe già importate
                          </button>}
                          {imported>0 || (capture&&match)
                            ? <p className="mt-2 rounded-lg border border-emerald-700 bg-[#164A45] p-2 text-[12px] font-medium text-[#D8FFF0]">
                                Scheda {label} individuata · {imported>0?imported+" tariffe Chrome importate, da verificare":"identità compatibile; tariffe da acquisire"}
                              </p>
                            : manualOtaPresenceButton(otaId)}
                        </section>;
                      })}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[12px] text-[#D0DCE9]">Tariffe importate: Expedia {rateQuotes.filter(q=>q.otaId==="expedia"&&q.origin==="browser-assisted").length} · Vrbo {rateQuotes.filter(q=>q.otaId==="vrbo"&&q.origin==="browser-assisted").length} · Holidu {rateQuotes.filter(q=>q.otaId==="holidu"&&q.origin==="browser-assisted").length} · Hotels.com {rateQuotes.filter(q=>q.otaId==="hotels"&&q.origin==="browser-assisted").length} · Travelocity {rateQuotes.filter(q=>q.otaId==="travelocity"&&q.origin==="browser-assisted").length}</p>
                      <button type="button" onClick={()=>{
                        setOtaWorkspaceOpen(false);
                        const pricing=document.getElementById("velora-pricing-details");
                        if(pricing instanceof HTMLDetailsElement)pricing.open=true;
                        pricing?.scrollIntoView({behavior:"smooth",block:"start"});
                      }} className="rounded-lg border px-3 py-2 text-xs font-semibold">Vai ai risultati OTA</button>
                    </div>
                    <p className="mt-2 text-[12px] leading-5 text-[#C5D3E8]">Le cinque schede sono indipendenti. La modalità assistita non aggira verifiche, non prova che la struttura sia presente e non valida da sola il confronto commerciale. Non eseguire il reset dello scraping.</p>
                  </aside></div>}
                  {vrboPresence.state!=="not_started" && vrboPresence.propertyId===activeAuditData.id &&
                    <section className="mt-3 rounded-xl border border-blue-200 bg-white p-4 text-xs text-[#23124A]">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <h4 className="font-black">Atlante · verifica autonoma presenza Vrbo</h4>
                        <span className="font-bold">{vrboPresence.state==="completed"
                          ? vrboPresence.result?.label
                          : vrboPresence.state==="failed"?"Verifica non riuscita"
                          : "Ricerca pubblica in corso"}</span>
                      </div>
                      {vrboPresence.result?.propertyId===activeAuditData.id
                        ? <div className="mt-2 space-y-2">
                            <p>{vrboPresence.result.explanation}</p>
                            <p className="text-[10px] text-[#50627F]">Fonte: {vrboPresence.result.evidence}</p>
                            {vrboPresence.result.candidateUrls.slice(0,5).map((url,i)=>
                              <a key={i} href={url} target="_blank" rel="noopener noreferrer" className="block font-bold underline">
                                Possibile scheda Vrbo {i+1} · da verificare
                              </a>)}
                          </div>
                        : <p className="mt-2 text-[#50627F]">{vrboPresence.error||vrboPresence.message||"Atlante sta verificando le fonti pubbliche."}</p>}
                    </section>}
                  {vrboPresenceMessage && <p className="mt-2 text-xs font-bold text-[#50627F]" role="status">{vrboPresenceMessage}</p>}
                  {vrboReviewOpen && <section className="mt-3 rounded-2xl border border-blue-200 bg-white p-4 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-black text-[#23124A]">Vrbo · acquisizione dal Chrome normale</h4>
                      <button type="button" onClick={()=>setVrboReviewOpen(false)} className="text-xs font-bold underline">Riduci dettagli</button>
                    </div>
                    <p className="mt-2 text-[11px] leading-5 text-[#50627F]">
                      Non serve effettuare il login nell'agente Windows. Apri una scheda alloggio Vrbo accessibile nel Chrome normale, imposta date e ospiti, poi premi il pulsante di acquisizione. L'estensione non supera gli accessi limitati.
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <a href="https://www.vrbo.com/it-it/" target="_blank" rel="noopener noreferrer"
                        className="rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs font-black text-[#23124A]">Apri Vrbo</a>
                      <button type="button" onClick={captureVrboFromChrome}
                        className="rounded-lg bg-[#23124A] px-3 py-2 text-xs font-black text-white">
                        Acquisisci da Chrome
                      </button>
                      <span className="text-[11px] font-bold text-[#50627F]">{vrboSupported?"Chrome Companion 0.4 collegato":"Serve Chrome Companion 0.4.3"}</span>
                    </div>
                    {!vrboSupported && <p className="mt-2 text-xs text-amber-800">Scarica il Companion aggiornato, rimuovi la vecchia estensione Expedia da Chrome e carica la cartella estratta. <a className="font-black underline" href="https://diegobh26.github.io/velora-autovalutazione/velora-expedia-companion.zip">Scarica ZIP</a></p>}
                    {vrboMessage && <p className="mt-3 rounded-lg bg-[#F5F2FA] p-3 text-xs font-semibold text-[#23124A]" role="status">{vrboMessage}</p>}
                    {vrboCapture?.propertyId===activeAuditData.id && <div className="mt-3 space-y-2 rounded-xl border border-blue-100 p-3">
                      <p className="text-sm font-black text-[#23124A]">{vrboCapture.propertyName || vrboCapture.pageTitle || "Titolo non acquisito"}</p>
                      <p className="text-xs text-[#50627F]">Check-in: {vrboCapture.checkin||"da verificare"} · Check-out: {vrboCapture.checkout||"da verificare"} · Ospiti: {vrboCapture.guests||"da verificare"}</p>
                      <p className="text-xs text-[#50627F]">Fotografie caricate nel campione: {vrboCapture.presentation?.visibleImageCount??"non rilevate"} · Servizi citati: {vrboCapture.presentation?.visibleServices.join(", ")||"non rilevati"}</p>
                      {vrboCapture.rooms.map((room,i)=><p key={i} className="rounded-lg bg-[#F8F6FB] p-3 text-xs text-[#23124A]">Alloggio Vrbo · <b>€ {room.total.toFixed(2)} per {vrboCapture.nights} notti</b> · condizioni da verificare</p>)}
                      {!matchingExpediaProperty(vrboCapture.propertyName+" "+vrboCapture.pageTitle,
                        activeAuditData.name,activeAuditData.city) &&
                        <label className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                          <input type="checkbox" checked={vrboIdentityConfirmed}
                            onChange={e=>setVrboIdentityConfirmed(e.target.checked)} className="mt-0.5"/>
                          Ho verificato sulla pagina Vrbo il nome, la località e le foto: confermo che si tratta della struttura {activeAuditData.name}.
                        </label>}
                      <p className="text-[11px] text-[#50627F]">La tariffa viene importata nell'area Vrbo soltanto se identità, date, ospiti e totale sono verificabili. Non viene considerata una corrispondenza certa con Booking.</p>
                    </div>}
                  </section>}
                  {expediaReviewOpen && <section className="mt-3 rounded-2xl border border-[#C8A96B] bg-white p-4 shadow-sm">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-black text-[#23124A]">Expedia · risultati acquisiti</h4>
                      <button type="button" onClick={()=>setExpediaReviewOpen(false)} className="text-xs font-bold underline">Riduci dettagli</button>
                    </div>
                                            {expediaReviewOpen && <div className="mt-3 rounded-xl border border-[#C8A96B] bg-[#FFF9E9] p-4">
                          <p className="text-[12px] font-black text-[#23124A]">Acquisizione Expedia · verifica rapida</p>
                          <p className="mt-1 text-[10px] leading-relaxed text-[#50627F]">
                            Le tariffe acquisite confluiscono nella sezione «Tariffe puntuali per OTA» dell’audit. L’identità va confermata soltanto quando il titolo della struttura è diverso.
                          </p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <a href="https://www.expedia.it/" target="_blank" rel="noopener noreferrer"
                              className="rounded-lg border border-[#C8A96B] bg-white px-2.5 py-2 text-[10px] font-black text-[#23124A]">
                              Apri Expedia ↗
                            </a>
                            <button type="button" onClick={captureExpediaFromChrome}
                              className="rounded-lg bg-[#23124A] px-2.5 py-2 text-[10px] font-black text-white">
                              Acquisisci camere da Chrome
                            </button>
                          </div>
                          <p className="mt-2 text-[10px] font-semibold text-[#5E466B]">
                            {companionInstalled
                              ? "✓ Estensione Chrome Companion collegata."
                              : "Estensione Chrome Companion non ancora rilevata: installazione una sola volta."}
                          </p>
                          {!companionInstalled && <div className="mt-2 rounded-lg border border-[#E2D1AA] bg-white p-2">
                            <a href="https://diegobh26.github.io/velora-autovalutazione/velora-expedia-companion.zip"
                              className="font-black text-[11px] text-[#23124A] underline" download>
                              Scarica Chrome Companion (ZIP) ↗
                            </a>
                            <p className="mt-1 text-[10px] text-[#50627F]">
                              Estrai lo ZIP, apri <b>chrome://extensions</b> in Chrome, abilita
                              <b> Modalità sviluppatore</b>, premi <b>Carica estensione non pacchettizzata</b>
                              e seleziona la cartella <b>Velora_Chrome_Companion</b>.
                              Poi premi Ctrl+F5 su Velora. L'installazione non richiede l'agente Windows.
                            </p>
                          </div>}
                          {companionMessage && <p className="mt-2 rounded-lg border border-[#E2D1AA] bg-white p-2 text-[10px] font-semibold leading-relaxed text-[#23124A]" role="status">
                            {companionMessage}
                          </p>}
                          {companionCapture && companionCapture.propertyId===activeAuditData.id && <div className="mt-2 rounded-lg border border-[#E2D1AA] bg-white p-2">
                            <p className="text-[11px] font-black text-[#23124A]">
                              {companionCapture.rooms.length} camere Expedia lette automaticamente
                            </p>
                            <p className="mt-1 break-words text-[10px] text-[#50627F]">
                              Pagina: {companionCapture.propertyName||companionCapture.pageTitle}
                            </p>
                            {!matchingExpediaProperty(
                              companionCapture.propertyName+" "+companionCapture.pageTitle,
                              activeAuditData.name,activeAuditData.city
                            ) && <label className="mt-2 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-2 text-[10px] font-semibold text-amber-900">
                              <input type="checkbox" checked={companionIdentityConfirmed}
                                onChange={event=>setCompanionIdentityConfirmed(event.target.checked)}
                                className="mt-0.5"/>
                              Il titolo Expedia non permette di confermare automaticamente la struttura.
                              Ho verificato personalmente nome, località e foto e confermo che questa pagina riguarda
                              {activeAuditData.name}. La corrispondenza resta dichiarata dall'operatore, non validata dall'agente.
                            </label>}
                            <div className="mt-2 grid grid-cols-3 gap-2">
                              <label className="text-[10px] font-bold text-[#23124A]">
                                Check-in
                                <input type="date" value={companionStay.checkin} min={todayLocalIso()}
                                  disabled={Boolean(companionCapture.checkin)}
                                  onChange={event=>setCompanionStay(previous=>({...previous,checkin:event.target.value}))}
                                  className="mt-1 w-full rounded-md border border-[#D9CCE8] p-1 text-[10px]"/>
                              </label>
                              <label className="text-[10px] font-bold text-[#23124A]">
                                Check-out
                                <input type="date" value={companionStay.checkout}
                                  disabled={Boolean(companionCapture.checkout)}
                                  onChange={event=>setCompanionStay(previous=>({...previous,checkout:event.target.value}))}
                                  className="mt-1 w-full rounded-md border border-[#D9CCE8] p-1 text-[10px]"/>
                              </label>
                              <label className="text-[10px] font-bold text-[#23124A]">
                                Ospiti
                                <input type="number" min={1} value={companionStay.guests}
                                  disabled={companionCapture.guests>0}
                                  onChange={event=>setCompanionStay(previous=>({...previous,guests:Number(event.target.value)}))}
                                  className="mt-1 w-full rounded-md border border-[#D9CCE8] p-1 text-[10px]"/>
                              </label>
                            </div>
                            {(!companionCapture.checkin||!companionCapture.checkout) && <p className="mt-1 text-[10px] text-amber-800">
                              Le date non sono presenti nel collegamento Expedia: selezionale qui una sola volta, secondo la ricerca realmente visibile.
                            </p>}
                            <div className="mt-2 max-h-64 overflow-auto">
                              <table className="w-full border-collapse text-[10px]">
                                <thead><tr className="border-b border-[#E5DDF1] text-left text-[#23124A]">
                                  <th className="py-1">Camera Expedia</th><th className="py-1 text-right">Totale</th>
                                  <th className="py-1 pl-2">Corrispondenza Booking</th>
                                </tr></thead>
                                <tbody>{companionCapture.rooms.map((room,i)=>{
                                  const guess=nearbyBookingRoom(room.roomType,
                                    [...new Set(rateQuotes.filter(q=>q.otaId==="booking").map(q=>q.roomType))]);
                                  return <tr key={i} className="border-b border-[#F0E8F6] align-top">
                                    <td className="py-1 pr-2">{room.roomType}</td>
                                    <td className="py-1 text-right font-black">€ {room.total.toFixed(2)}</td>
                                    <td className="py-1 pl-2 text-[#50627F]">
                                      {guess
                                        ? "Possibile: "+guess.room+" · da verificare"
                                        : "Nessuna corrispondenza certa"}
                                    </td>
                                  </tr>;
                                })}</tbody>
                              </table>
                            </div>
                            <button type="button" onClick={importCompanionExpediaRates}
                              disabled={!companionCapture.rooms.length ||
                                !(matchingExpediaProperty(companionCapture.propertyName+" "+companionCapture.pageTitle,activeAuditData.name,activeAuditData.city)||companionIdentityConfirmed)}
                              className="mt-2 w-full rounded-lg bg-[#23124A] p-2 text-[11px] font-black text-white disabled:opacity-40">
                              Importa tutte le {companionCapture.rooms.length} tariffe nel report
                            </button>
                            <p className="mt-1 text-[10px] text-[#50627F]">
                              I nomi simili sono suggerimenti, non identità fisiche confermate. Confronti percentuali soltanto
                              con camere, date e condizioni effettivamente omogenee.
                            </p>
                          </div>}
                          <p className="mt-2 text-[10px] font-bold text-[#5E466B]">
                            {rateQuotes.filter(q=>q.otaId==="expedia"&&q.origin==="browser-assisted").length} tariffe Expedia importate dal browser nella struttura attiva.
                          </p>
                          <p className="mt-2 text-[10px] leading-relaxed text-[#50627F]">
                            Per un agente completamente autonomo, il percorso corretto è un accesso dati autorizzato:
                            {" "}<a href="https://partner.expediagroup.com/en-us/join-us/rapid-api"
                              target="_blank" rel="noopener noreferrer" className="font-black underline">
                              Expedia Group Rapid API ↗
                            </a> (soggetta ad approvazione e verifica del caso d'uso).
                          </p>
                        </div>}

                  </section>}
                </div>

                {LOGIN_PORTAL_IDS.some(id=>localPilotSelectedChannels.includes(id) &&
                    portalSessions[id]?.state!=="ready") &&
                  <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-bold text-amber-950" role="alert">
                    Avvio Account non disponibile per: {LOGIN_PORTAL_IDS.filter(id=>localPilotSelectedChannels.includes(id) &&
                      (portalSessions[id]?.state!=="ready")).map(veloraAgentName).join(", ")}.
                    Salva l’email dell’account in «Configura credenziali» (password vuota per Expedia/Vrbo), quindi premi «Accedi e verifica». Quando l’accesso è confermato, puoi avviare ▶ Account.
                    Il timer parte soltanto se un agente locale accetta il lavoro; i codici email e i CAPTCHA richiedono comunque l’utente.
                  </p>}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D8C8A5] bg-[#FFFBF2] p-4">
                  <div>
                    <p className="text-sm font-black text-[#23124A]">3 · Avvio della scansione</p>
                    <p className="mt-1 text-[11px] text-[#64748B]">Leonardo parte per primo sul booking engine diretto. Booking viene eseguito subito dopo per confrontare camere, disponibilità e tariffe e confermare le date di ricerca per le altre OTA. Se il booking engine diretto è assente, Leonardo lo segnala e Booking prosegue come riferimento per le OTA. Se Booking non conferma date e ospiti, gli ulteriori confronti non partono. Expedia, Vrbo e Holidu richiedono il profilo Account salvato. Giove si avvia manualmente.</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={launchingBatch || localPilotRunning || (localPilotSelectedChannels.length+selectedSupportAgents.length)===0}
                      onClick={()=>void launchAgentBatch([...localPilotSelectedChannels as SpecialistAgentId[],...selectedSupportAgents])}
                      className="rounded-xl bg-[#23124A] px-4 py-3 text-xs font-black text-white disabled:opacity-40">
                      {launchingBatch?"Verifica e avvio agenti…":"Avvia analisi selezionata"}
                    </button>
                    <button type="button" disabled={launchingBatch || localPilotRunning}
                      onClick={()=>void launchAgentBatch(SPECIALIST_AGENTS.map((agent)=>agent.id))}
                      className="rounded-xl border border-[#C8A96B] bg-white px-4 py-3 text-xs font-black text-[#23124A] disabled:opacity-40">
                      Avvia tutti i 12 agenti
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-[#D8C8A5] bg-[#FFFDF8] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-black text-[#23124A]">Giove · Revisore / Validatore</p>
                      <p className="mt-1 text-[11px] text-[#64748B]">Valida identità, date, preventivi ed evidenze. Senza avvio manuale nessun check verde.</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={()=>void refreshSpecialistStatuses()} className="rounded-lg border border-[#E5DDF1] bg-white px-3 py-2 text-xs font-black">Aggiorna stati</button>
                      <button type="button" onClick={()=>void (agentChatOpen?setAgentChatOpen(false):loadAgentChat())} className="rounded-lg border border-[#C8A96B] bg-white px-3 py-2 text-xs font-black text-[#23124A]">
                        {agentChatOpen?"Nascondi chat agenti":"Mostrami chat agenti"}
                      </button>
                      <button type="button" disabled={specialistCheckRunning || launchingBatch} onClick={()=>void validateSpecialistNetwork()} className="rounded-lg bg-[#23124A] px-4 py-2 text-xs font-black text-white disabled:opacity-40">
                        {specialistCheckRunning?"Giove sta verificando...":"Avvia Giove · Esegui check"}
                      </button>
                    </div>
                  </div>
                  {agentChatOpen && <div data-velora-agent-chat className="mt-3 rounded-xl border border-[#E5DDF1] bg-white p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-black text-[#23124A]">Giove · Chat interna degli agenti</p>
                        <p className="text-[11px] text-[#64748B]">Eventi reali della mailbox locale, in sola lettura. Aggiornamento automatico · messaggi più recenti in alto. Le informazioni condivise non sostituiscono la verifica sulle OTA.</p>
                      </div>
                      <button type="button" onClick={()=>void loadAgentChat()} disabled={agentChatLoading} className="rounded-lg border border-[#E5DDF1] px-3 py-2 text-xs font-bold disabled:opacity-50">
                        {agentChatLoading?"Caricamento…":"Aggiorna chat"}
                      </button>
                    </div>
                    {agentChatError && <p role="alert" className="mt-3 rounded-md bg-red-50 p-2 text-xs text-red-800">{agentChatError}</p>}
                    {!agentChatLoading && !agentChatError && agentChatEvents.length===0 && <p className="mt-3 text-xs text-[#64748B]">Nessun messaggio registrato per questa struttura. La mailbox si popola durante le scansioni con l'agente locale aggiornato.</p>}
                    <div className="mt-3 max-h-[420px] space-y-2 overflow-y-auto">
                      {[...agentChatEvents].reverse().map((event,index)=><div data-velora-chat-event key={event.createdAt+"-"+index} className="rounded-lg border border-[#EEE8F4] bg-[#FBFAFE] p-3">
                        <div className="flex flex-wrap justify-between gap-2 text-[11px]">
                          <span className="font-black text-[#23124A]">{veloraAgentName(event.from)} → {event.to==="ota_specialists"?"Rete specialisti":event.to==="booking"?"Minerva (Booking)":event.to==="official_site"?"Leonardo":event.to==="agoda"?"Galileo":event.to==="giove"?"Giove":event.to==="reviews"?"Ipazia (Recensioni)":event.to}</span>
                          <span className="text-[#64748B]">{event.createdAt?new Date(event.createdAt).toLocaleString("it-IT"):""}</span>
                        </div>
                        <p className="mt-1 text-xs font-semibold text-[#374151]">{({
                          direct_master:"Leonardo · Tariffe dirette trovate e date inviate a Minerva",
                          booking_reference:"Minerva · Date ricevute e condivise con le OTA",
                          pricing_read_failure:"Difficoltà nella lettura delle tariffe",
                          pricing_observed:"Acquisizione tariffe registrata",
                          technical_block:"Problema tecnico segnalato",
                          identity_rejected:"Scheda di un'altra struttura scartata",
                          manual_presence:"Segnalazione manuale della presenza OTA",
                          google_reputation_observed:"Ipazia · Campione Google acquisito",
                          reputation_shared:"Minerva · Recensioni Booking condivise",
                          reputation_integrated:"Ipazia · Recensioni integrate",
                          help_request:"Richiesta di aiuto tra agenti",
                          help_reply:"Risposta tecnica condivisa",
                          review_decision:"Giove · Controllo e limiti operativi"
                        } as Record<string,string>)[event.type]||event.type}</p>
                        {event.details?.message && <p className="mt-1 text-xs leading-relaxed text-[#374151]">{event.details.message}</p>}
                        {typeof event.details?.sampleSize==="number"&&<p className="mt-1 text-[11px] font-bold text-[#50627F]">
                          {event.details.rating!=null?"Rating: "+event.details.rating+"/"+(event.details.ratingScale||10)+" · ":""}
                          {event.details.reviewCount!=null?"Recensioni pubblicate: "+event.details.reviewCount+" · ":""}
                          Testi analizzati: {event.details.sampleSize}
                          {event.details.strengthCount!=null?" · Forze: "+event.details.strengthCount:""}
                          {event.details.weaknessCount!=null?" · Criticità: "+event.details.weaknessCount:""}
                        </p>}
                        {event.type.startsWith("reputation_")&&event.details?.sourceRun&&<p className="mt-1 text-[10px] text-[#64748B]">Esecuzione Minerva: {new Date(event.details.sourceRun).toLocaleString("it-IT")}</p>}
                        {event.details?.windows?.map((stay,i)=><p key={i} className="mt-1 text-[11px] text-[#50627F]">
                          {stay.requestedCheckin && stay.requestedCheckout ? stay.requestedCheckin+" → "+stay.requestedCheckout+" · " : ""}Date di ricerca: {stay.checkin} → {stay.checkout} · {stay.adults||2} ospiti
                        </p>)}
                        {(typeof event.details?.observedPriceCount==="number" || typeof event.details?.roomCount==="number") && <p className="mt-1 text-[11px] text-[#50627F]">Elementi prezzo osservati: {event.details?.observedPriceCount??0} · Camere individuate: {event.details?.roomCount??0}</p>}
                        {typeof event.details?.priceCount==="number" && <p className="mt-1 text-[11px] text-[#50627F]">Offerte tariffarie validate: {event.details.priceCount}</p>}
                        {event.details?.technicalReason && <p className="mt-1 text-[11px] text-[#9A3412]">Motivo: {event.details.technicalReason}</p>}
                      </div>)}
                    </div>
                  </div>}
                  {specialistChecks!==null && <div className="mt-3 overflow-x-auto rounded-xl border border-[#E5DDF1] bg-white">
                    <table className="w-full min-w-[650px] text-left text-[11px]">
                      <thead className="bg-[#F4F0F8] text-[#23124A]"><tr><th className="px-3 py-2.5">Agente / OTA</th><th className="px-3 py-2.5">Controllo</th><th className="px-3 py-2.5">Esito di Giove</th><th className="px-3 py-2.5">Evidenza / errore</th></tr></thead>
                      <tbody>{specialistChecks.map((check)=>(
                        <tr key={check.agentId+"-"+check.code} className="border-t border-[#EEE8F4] align-top">
                          <td className="px-3 py-2.5 font-bold text-[#23124A]">{veloraAgentName(check.agentId)}</td>
                          <td className="px-3 py-2.5 text-[#50627F]">{check.label}</td>
                          <td className="px-3 py-2.5"><span className={"inline-flex rounded-md px-2 py-1 font-black "+(check.passed?"bg-emerald-100 text-emerald-800":"bg-red-50 text-red-700")}>{check.passed?"✓ VALIDATO":"ERRORE"}</span></td>
                          <td className="px-3 py-2.5 text-[#50627F]">{check.detail}</td>
                        </tr>
                      ))}</tbody>
                    </table>
                  </div>}
                  {specialistChecks!==null && frontendComparisons.length>0 && <div className="mt-3 rounded-xl border border-[#E5DDF1] bg-white p-3">
                    <p className="text-xs font-black text-[#23124A]">Giove · Confronto frontend OTA</p>
                    <p className="mt-1 text-[11px] text-[#64748B]">Differenze osservate nei campioni di foto e servizi: segnali da verificare, non prove definitive di asimmetria.</p>
                    <div className="mt-2 overflow-x-auto">
                      <table className="w-full min-w-[570px] text-left text-[11px]">
                        <thead><tr><th className="p-2">OTA confrontate</th><th className="p-2">Foto visibili nel campione</th><th className="p-2">Servizi menzionati diversamente</th></tr></thead>
                        <tbody>{frontendComparisons.map((comparison,index)=>(
                          <tr className="border-t border-[#EEE8F4]" key={comparison.leftAgent+"-"+comparison.rightAgent+"-"+index}>
                            <td className="p-2 font-bold">{veloraAgentName(comparison.leftAgent)} / {veloraAgentName(comparison.rightAgent)}</td>
                            <td className="p-2">{comparison.photoCountLeft} / {comparison.photoCountRight}</td>
                            <td className="p-2">{comparison.differentServiceMentions.length ? comparison.differentServiceMentions.join(", ") : "Nessun segnale nel campione"}</td>
                          </tr>
                        ))}</tbody>
                      </table>
                    </div>
                  </div>}
                </div>
                {agentRunStartedAt !== null && agentRunIds.length > 0 && (() => {
                  const entries=agentRunIds.map(id=>specialistStatuses[id]);
                  const done=entries.filter(item=>item?.state==="completed"||item?.state==="failed").length;
                  const running=entries.filter(item=>item?.state==="running").length;
                  const queued=entries.filter(item=>item?.state==="queued").length;
                  const failed=entries.filter(item=>item?.state==="failed").length;
                  const complete=done===agentRunIds.length && !launchingBatch;
                  const leonardoNoSearch=agentRunIds.includes("official_site") &&
                    specialistStatuses.official_site?.state==="completed" &&
                    ((browserPilotResult?.propertyId===activeAuditData.id &&
                      browserPilotResult.directCommercialAudit &&
                      Number(browserPilotResult.directCommercialAudit.searchedTotal||0)===0) ||
                      leonardoDiagnostic.includes("Ricerche effettivamente inviate: 0"));
                  const totalProgress=entries.reduce((sum,item)=>{
                    if(item?.state==="completed"||item?.state==="failed") return sum+100;
                    const partial=Number(item?.progress??(item?.state==="running"?2:0));
                    return sum+Math.max(0,Math.min(99,Number.isFinite(partial)?partial:0));
                  },0);
                  const percentage=Math.round(totalProgress/agentRunIds.length);
                  const active=agentRunIds.map(id=>({id,state:specialistStatuses[id]})).find(item=>item.state?.state==="running");
                  const phase=active?.state?.phase || (queued?"Agenti in attesa":complete?"Esecuzioni terminate":"Avvio agenti");
                  const detail=active?.state?.progressDetail || (queued?"Attesa disponibilità del browser.":"");
                  const activeStart=active?.state?.runningAt ? Date.parse(active.state.runningAt) : active?.state?.startedAt ? Date.parse(active.state.startedAt) : agentRunStartedAt;
                  const activeElapsed=activeStart && Number.isFinite(activeStart)
                    ? Math.max(0,agentRunClock-activeStart):0;
                  const longRunning=Boolean(active && activeElapsed>5*60*1000);
                  return <div className="rounded-xl border border-emerald-200 bg-white p-3" role="status" aria-live="polite">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-black text-[#23124A]">
                      <span>{complete?(failed?"Scansione terminata con errori":leonardoNoSearch?"Scansione conclusa · ricerca Leonardo NON eseguita":"Scansione agenti terminata"):"Scansione agenti in corso"} · {done}/{agentRunIds.length} conclusi</span>
                      <span className="inline-flex items-center gap-3 font-mono"><span>{formatPilotElapsed(Math.max(0,agentRunClock-agentRunStartedAt))}</span><span>{percentage}%</span></span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-[#EEE8F4]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentage} aria-label="Avanzamento scansione per fasi">
                      <div className={"h-full rounded-full transition-all duration-500 "+(complete&&(failed||leonardoNoSearch)?"bg-amber-500":"bg-emerald-500")} style={{width:percentage+"%"}} />
                    </div>
                    <p className="mt-2 text-[10px] font-semibold text-[#23124A]">{active?veloraAgentName(active.id)+" · ":""}{phase}{detail?" · "+detail:""}</p>
                    <p className="mt-1 text-[10px] font-semibold text-[#50627F]">{running} al lavoro · {queued} in coda · {failed} interrotti. Percentuale calcolata sulle fasi concluse e sui campioni registrati, non sul tempo trascorso.</p>
                    <div className="mt-3 flex flex-wrap gap-2" aria-label="Stato dei singoli agenti">
                      {agentRunIds.map(id=>{
                        const state=specialistStatuses[id]?.state||"queued";
                        const currentPilot=browserPilotResult?.propertyId===activeAuditData.id?browserPilotResult:undefined;
                        const label=id==="official_site"&&state==="completed"&&leonardoNoSearch
                          ?(currentPilot?.directCommercialAudit?.status==="robots_unverified"?"Booking engine: accesso non verificato":"Ricerca tariffe NON eseguita"):
                          id==="reviews"&&state==="completed"&&currentPilot?.reputation?.sampleQuality==="limited"?"Campione incompleto":
                          state==="completed"?"Completato":state==="failed"?"Errore":state==="running"?"In corso":"In coda";
                        return <span key={id} className="rounded-lg border border-[#56718B] bg-[#263B52] px-3 py-2 text-[11px] font-bold text-white">
                          {veloraAgentName(id)} · {label}
                        </span>;
                      })}
                    </div>
                    {longRunning && <p className="velora-scan-warning mt-3" role="alert">
                      <b>{veloraAgentName(active!.id)} lavora da {Math.floor(activeElapsed/60000)} minuti.</b>
                      {" "}Il portale potrebbe essere lento o non rispondere. La percentuale non è una stima del tempo residuo.
                      Puoi già consultare le tariffe degli agenti conclusi; dopo l’aggiornamento Windows, i test singoli di questi quattro portali hanno un limite massimo e un errore esplicito in caso di timeout.
                    </p>}
                    <nav className="velora-quick-actions mt-3" aria-label="Consulta i risultati durante la scansione">
                      <strong>Consulta gli esiti già acquisiti:</strong>
                      <button type="button" onClick={()=>navigateVelora("tariffe")}>Tariffe per OTA</button>
                      <button type="button" onClick={()=>navigateVelora("asimmetrie")}>Asimmetrie</button>
                      <button type="button" onClick={()=>navigateVelora("report")}>Report</button>
                      <button type="button" onClick={()=>void refreshSpecialistStatuses()}>Aggiorna stati</button>
                    </nav>
                  </div>;
                })()}
                {(specialistStatuses.official_site?.hasResult ||
                  (browserPilotResult?.propertyId===activeAuditData.id && browserPilotResult.directCommercialAudit) ||
                  agentRunIds.includes("official_site")) && <details open className="mt-3 rounded-xl border border-amber-300 bg-[#FFF9EC] p-3 text-[#23124A]">
                  <summary className="cursor-pointer text-xs font-black">Leonardo · Log tecnico effettivo del booking engine</summary>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <button type="button" onClick={()=>void loadLeonardoTechnicalLog()}
                      className="rounded-lg border border-amber-500 bg-white px-3 py-2 text-[11px] font-bold">Leggi / aggiorna log Leonardo</button>
                    {leonardoDiagnostic && <button type="button" onClick={()=>void navigator.clipboard.writeText(leonardoDiagnostic)}
                      className="rounded-lg border border-[#56718B] bg-[#263B52] px-3 py-2 text-[11px] font-bold text-white">Copia log</button>}
                  </div>
                  <p className="mt-2 text-[11px]">Le esecuzioni tecniche possono terminare anche senza tariffe. Qui trovi i tentativi reali, il frame visitato, i controlli data individuati e l'eventuale motivo del blocco.</p>
                  <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-amber-200 bg-white p-3 text-[11px] leading-5">{leonardoDiagnostic ||
                    (browserPilotResult?.propertyId===activeAuditData.id && browserPilotResult.directCommercialAudit
                      ? formatLeonardoTechnicalLog(browserPilotResult)
                      : "Premi «Leggi / aggiorna log Leonardo» per recuperare la diagnostica salvata sul PC.")}</pre>
                </details>}
                {(agentRunIds.includes("official_site") ||
                  browserPilotResult?.propertyId===activeAuditData.id) && <div className="mt-3 rounded-xl border border-[#D8D3E2] bg-[#FBF9FF] p-3 text-xs text-[#23124A]">
                  <b>Leonardo · Visite mensili stimate del sito diretto (Vaneform)</b>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <button type="button" disabled={vaneformChecking} onClick={()=>void checkVaneformAccount()}
                      className="rounded-lg border border-[#56718B] bg-[#263B52] px-3 py-2 text-[11px] font-bold text-white disabled:opacity-60">
                      {vaneformChecking?"Controllo API in corso...":"Verifica collegamento Vaneform · 0 crediti"}
                    </button>
                    <button type="button" disabled={trafficRefreshing} onClick={()=>void refreshOnlySiteTraffic()}
                      className="rounded-lg border border-[#C8A96B] bg-white px-3 py-2 text-[11px] font-bold text-[#23124A] disabled:opacity-60">
                      {trafficRefreshing?"Acquisizione visite...":"Rileva solo visite · senza rifare Leonardo"}
                    </button>
                  </div>
                  {trafficRefreshMessage && <p className={"mt-2 rounded-lg border px-3 py-2 text-[11px] font-bold "+
                    (trafficRefreshSuccess?"border-[#C8A96B] bg-[#FFF9EC] text-[#23124A]":"border-amber-400 bg-[#FFF9EC] text-[#23124A]")}
                    role="status" aria-live="polite">
                    {trafficRefreshMessage}
                  </p>}
                  {vaneformCheck && <p className="mt-2 font-semibold" role="status">
                    Verifica Vaneform: {vaneformCheck.status==="connected"?"COLLEGATO":vaneformCheck.status}.
                    {" "}{vaneformCheck.note||""}
                    {vaneformCheck.status==="connected" && vaneformCheck.plan?" Piano: "+vaneformCheck.plan+".":""}
                    {vaneformCheck.status==="connected" && vaneformCheck.creditsRemaining!=null
                      ?" Crediti residui: "+vaneformCheck.creditsRemaining+".":""}
                  </p>}
                  {(()=>{
                    const traffic=trafficLatest?.propertyId===activeAuditData.id
                      ?trafficLatest.siteTraffic
                      :browserPilotResult?.propertyId===activeAuditData.id?browserPilotResult.siteTraffic:undefined;
                    return traffic
                    ? <p className="mt-1 font-semibold">
                        {traffic.status==="estimated" &&
                         traffic.estimateType==="site" &&
                         Number(traffic.wholeSiteVisits)>0
                          ? Number(traffic.wholeSiteVisits).toLocaleString("it-IT")+" visite mensili stimate"
                          : traffic.status==="not_configured"
                            ? "Vaneform: API key non disponibile all'agente Windows"
                            : traffic.status==="limit_reached"
                              ? "Vaneform: limite gratuito raggiunto"
                              : traffic.status==="not_available"
                                ? "Vaneform: nessuna stima disponibile per il dominio"
                                : traffic.status==="estimated"
                                  ? "Vaneform: disponibili soltanto dati parziali, non visite totali"
                                  : "Vaneform: "+(traffic.note||"stima non disponibile")}
                        {" · "}{traffic.domain||"dominio non identificato"}
                        {traffic.month?" · "+traffic.month:""}
                        {traffic.scope==="domain_not_property"
                          ?" · Dato del dominio condiviso, NON della singola struttura":""}
                      </p>
                    : <p className="mt-1 text-[#50627F]">Nessun esito traffico ancora importato. Esegui Leonardo e aggiorna gli stati; l'assenza del dato non significa zero visite.</p>;
                  })()}
                  {(()=>{
                    const measured=trafficLatest?.propertyId===activeAuditData.id
                      ?trafficLatest.siteTraffic
                      :browserPilotResult?.propertyId===activeAuditData.id?browserPilotResult.siteTraffic:undefined;
                    return measured?.status==="estimated" && measured.estimateType==="site"
                      ?<SiteTrafficDetails traffic={measured}/>:null;
                  })()}
                  <p className="mt-1 text-[#50627F]">Se Vaneform restituisce solo 1–3 mesi, non è possibile calcolare il totale annuale: il piano Free dà accesso agli stessi campi di traffico, ma non garantisce 12 mesi né anni precedenti. Dato stimato, non Analytics.</p>
                </div>}
                {portalSessionMessage && <p className="rounded-lg border border-[#E5DDF1] bg-white px-3 py-2 text-xs font-semibold text-[#23124A]" role="status">{portalSessionMessage}</p>}
                {specialistMessage && <p className="rounded-lg bg-[#F4F0F8] px-3 py-2 text-xs font-semibold text-[#23124A]" role="status">{specialistMessage}</p>}
                {!localPilotToken && <button type="button" data-velora-local-agent-connect onClick={startAndConnectLocalAgent} className="rounded-lg border border-[#C8A96B] bg-white px-3 py-2 text-xs font-black text-[#23124A]">Avvia / Collega agente Windows</button>}
                <p className="text-[10px] text-[#64748B]">Gli specialisti Booking, Airbnb e Agoda lavorano sulle pagine pubbliche. Expedia, Vrbo e Holidu richiedono il profilo Chrome locale preparato con «Apri accesso» e «Chiudi e conserva», quindi partono soltanto in modalità Account. L'autenticazione effettiva non viene garantita automaticamente e le tariffe account restano diagnostiche finché identità, camera e condizioni non siano confermate. Il login non elimina necessariamente le restrizioni del portale.</p>

              </div>}
            </section>
            {localPilotMessage && <p className="mt-2 text-[11px] font-semibold text-[#23124A]" role="status">{localPilotMessage}</p>}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#23124A] px-4 py-2 text-xs font-black text-white">Importa esiti della prova locale<input type="file" accept=".json,application/json" onChange={importBrowserPilotResult} className="sr-only" /></label>
              <button type="button"
                disabled={resetScrapingRunning || localPilotRunning || autoAuditRunning || launchingBatch || specialistCheckRunning}
                onClick={()=>void resetCurrentStructureScraping()}
                className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-[12px] font-medium transition-colors hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFD9DF] disabled:cursor-not-allowed disabled:opacity-60"
                style={{backgroundColor:"#482B36",borderColor:"#B67C89",color:"#FFE8EC"}}
                title="Cancella soltanto i dati di scraping della struttura corrente, non la scheda o l'intervista">
                {resetScrapingRunning?"Reset in corso...":"↺ Reset scraping OTA, sito e recensioni"}
              </button>
            </div>
            {resetScrapingMessage && <p className="mt-2 rounded-xl border border-[#E5DDF1] bg-white px-3 py-2 text-xs font-semibold text-[#23124A]" role="status">{resetScrapingMessage}</p>}
            {browserPilotResult?.propertyId === activeAuditData.id && <>
              <p className="mt-2 text-[11px] font-semibold text-[#23124A]">
                {browserPilotResult.observations.length} controlli OTA importati · {pilotEligiblePriceObservations(browserPilotResult).reduce((sum,item)=>sum+(item.quotes?.length||0),0)} righe prezzo potenzialmente attribuibili · {pilotDetectedRateQuotes(browserPilotResult).filter(row=>row.pilotVerified).length} validate · {(browserPilotResult.observations||[]).filter(obs=>pilotWrongListingReason(browserPilotResult,obs)).length} schede estranee scartate · {Object.keys(browserPilotResult.otaProfiles || {}).length} profili/metasearch.
              </p>
              <details className="mt-2 rounded-xl border border-[#E5DDF1] bg-white p-3">
                <summary className="cursor-pointer text-xs font-bold text-[#23124A]">Dettagli tecnici e log (facoltativi)</summary>
                <div className="mt-2">
              {(browserPilotResult.roomReferences || []).length > 0 && <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[10px] leading-4 text-emerald-950">
                <b>Camera reference Booking</b>
                {(browserPilotResult.roomReferences || []).map((reference, index) => <span key={`room-ref-${index}`} className="block mt-1">
                  {reference.checkin} → {reference.checkout}: <b>{reference.roomType}</b>{Number.isFinite(reference.matchedOtas) ? ` · stessa tipologia riconosciuta su ${reference.matchedOtas} OTA` : ""}
                </span>)}
                <span className="block mt-1">Le altre camere vengono escluse dal confronto quando la stessa tipologia è disponibile. Se non esiste, Velora mostra una sola alternativa con avviso e senza delta.</span>
              </div>}
              {Object.keys(browserPilotResult.otaProfiles || {}).length > 0 && <div className="mt-2 overflow-x-auto rounded-xl border border-[#E5DDF1] bg-white">
                <table className="min-w-[860px] w-full border-collapse text-[10px]">
                  <thead className="bg-[#F4F0F8] text-[#23124A]"><tr><th className="p-2 text-left">Profilo</th><th className="p-2 text-left">Rating</th><th className="p-2 text-left">Recensioni</th><th className="p-2 text-left">Raccomandazione</th><th className="p-2 text-left">Riscontro</th></tr></thead>
                  <tbody>{Object.entries(browserPilotResult.otaProfiles || {}).map(([otaId, profile]) => <tr key={`profile-${otaId}`} className="border-t border-[#EEE8F4] align-top">
                    <td className="p-2 font-black">{activeAuditData.otaPresence.find((channel) => channel.id === otaId)?.platform || otaId}<span className="block text-[9px] font-medium text-[#50627F]">{profile.status}</span></td>
                    <td className="p-2">{Number.isFinite(profile.rating) && Number.isFinite(profile.ratingScale) ? `${Number(profile.rating).toFixed(1)}/${Number(profile.ratingScale).toFixed(0)}` : pilotProfileMetricFallback(profile)}</td>
                    <td className="p-2">{Number.isFinite(profile.reviewCount) ? Number(profile.reviewCount).toLocaleString("it-IT") : pilotProfileMetricFallback(profile)}</td>
                    <td className="p-2">{pilotProfileMetric(profile.recommendationRate, profile, "%")}</td>
                    <td className="p-2">
                      {profile.evidence || "Profilo letto senza metriche strutturate"}
                      {(profile.visiblePrices || []).length > 0 && <span className="block mt-1 font-black text-[#23124A]">Prezzi EUR visibili sul profilo: {(profile.visiblePrices || []).slice(0, 8).map((item) => `€${Number(item.amount).toFixed(2)}`).join(" · ")} <span className="font-medium text-[#50627F]">(non attribuiti a camera/date, quindi esclusi dal delta)</span></span>}
                      {(profile.commercialHosts || []).length > 0 && <span className="block mt-1 text-[9px] text-[#50627F]">Link commerciali: {(profile.commercialHosts || []).slice(0, 6).join(", ")}</span>}
                    </td>
                  </tr>)}</tbody>
                </table>
              </div>}
              <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
                {["vrbo","expedia","holidu","trip","hotels","travelocity","priceline"].map((otaId) => {
                  const observation = [...browserPilotResult.observations].reverse().find((item) => item.otaId === otaId);
                  if (!observation) return null;
                  const nav = (observation as typeof observation & { navigationSteps?: {step:string;status:string;detail?:string}[];googleFrontendNavigation?: {status?:string;blockedSite?:string;stage?:string} }).navigationSteps || [];
                  const google = nav.find((step) => step.step === "google");
                  const listing = nav.find((step) => step.step === "listing");
                  const denied = observation.status === "robots_denied" || observation.evidence?.includes("robots_denied");
                  const blocking = denied || ["rate_limited","rate_limited_session","access_blocked","http_error","frontend_navigation_failed","blocked"].includes(observation.status);
                  const canReviewManually = ["rate_limited","rate_limited_session","access_blocked","http_error","source_missing","source_unverified","wrong_property_listing","frontend_navigation_failed","blocked","human_verification_pending","login_required","portal_redirect"].includes(observation.status);
                  const quotes = (observation.quotes || []).length;
                  const steps = [
                    {title:"Google",state:google?.status || (denied ? "blocked" : "unknown")},
                    {title:"Scheda",state:listing?.status || (blocking ? "blocked" : "unknown")},
                    {title:"Date / Cerca",state:quotes ? "completed" : "not_reached"},
                    {title:"Tariffe",state:quotes ? "completed" : "not_reached"},
                  ];
                  return <details key={`ota-nav-card-${otaId}`} className="group min-w-0 rounded-xl border border-[#E5DDF1] bg-white p-3">
                    <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-[#23124A]">{otaId.toUpperCase()}</span>
                        <span className="text-[10px] text-[#50627F]">{observation.checkin} → {observation.checkout}</span>
                        <span className="text-xs text-[#7A5B96] group-open:rotate-180">⌄</span>
                      </div>
                      <div className="mt-3 grid grid-cols-4 gap-1">
                        {steps.map((step) => {
                          const good = step.state === "completed";
                          const bad = step.state === "blocked" || step.state === "failed";
                          return <div key={step.title} className={`min-w-0 rounded-md border px-1 py-1.5 text-center ${good ? "border-emerald-200 bg-emerald-50 text-emerald-800" : bad ? "border-red-200 bg-red-50 text-red-700" : "border-slate-200 bg-slate-50 text-slate-500"}`}>
                            <span className="block text-sm font-black">{good ? "✓" : bad ? "!" : "–"}</span>
                            <span className="block text-[9px] leading-3">{step.title}</span>
                          </div>;
                        })}
                      </div>
                      <div className="mt-2 truncate text-[10px] text-[#50627F]">{observation.status}</div>
                    </summary>
                    <div className="mt-3 border-t border-[#EEE8F4] pt-3 text-[11px] leading-5 text-[#50627F]">
                      <p className="font-bold text-[#23124A]">Dettaglio tecnico</p>
                      <p className="mt-1 break-words">{observation.evidence || "Nessun dettaglio disponibile."}</p>
                      {observation.finalUrl && <p className="mt-2 break-all">URL finale: {observation.finalUrl}</p>}
                      {canReviewManually && <div className="mt-3 rounded-xl border border-[#E2D8ED] bg-[#FAF7FC] p-2.5">
                        <p className="text-[10px] font-semibold text-[#23124A]">L'accesso negato non equivale a una camera indisponibile. Nessun prezzo automatico è stato acquisito da questa pagina.</p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <button type="button" onClick={() => prepareBlockedOtaManualQuote(observation)} className="rounded-lg bg-[#23124A] px-3 py-2 text-[10px] font-black text-white">Registra tariffa vista manualmente</button>
                          {(observation.finalUrl || observation.requestedUrl) && <a href={observation.finalUrl || observation.requestedUrl} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-[#C9BADE] bg-white px-3 py-2 text-[10px] font-bold text-[#23124A]">Apri pagina nel tuo browser ↗</a>}
                        </div>
                        <p className="mt-2 text-[10px] text-[#50627F]">Utilizza solo una tariffa che riesci realmente a visualizzare nel tuo browser, sulle date Booking. Nessun login automatico o tentativo di superare il blocco.</p>
                      </div>}
                      {nav.length > 0 && <div className="mt-2 space-y-1">{nav.map((step, index) => <p key={index}>{step.step}: {step.status}{step.detail ? ` · ${step.detail}` : ""}</p>)}</div>}
                    </div>
                  </details>;
                })}
              </div>
              {browserPilotResult.observations.length > 0 && <div className="mt-2 max-h-72 overflow-auto rounded-xl border border-[#E5DDF1] bg-white">
                <table className="min-w-[980px] w-full border-collapse text-[10px]">
                  <thead className="sticky top-0 bg-[#23124A] text-white"><tr><th className="p-2 text-left">OTA</th><th className="p-2 text-left">Date testate</th><th className="p-2 text-left">Esito tecnico</th><th className="p-2 text-left">Motivo / cosa manca</th></tr></thead>
                  <tbody>{browserPilotResult.observations.map((observation, index) => {
                    const rejection=pilotWrongListingReason(browserPilotResult,observation);
                    const quotes = rejection?[]:observation.quotes || [];
                    const verified = quotes.filter((quote) => quote.verified).length;
                    const label = rejection?"ANNUNCIO ESTRANEO SCARTATO":
                      pilotCoverageSummary(browserPilotResult, observation.month, observation.otaId) || observation.status;
                    const quoteDetail = rejection?" · prezzi esclusi":quotes.length ? ` · ${quotes.length} righe prezzo · ${verified} validate` : "";
                    return <tr key={`pilot-diagnostic-${index}`} className="border-t border-[#EEE8F4] align-top odd:bg-[#FBF9FF]">
                      <td className="p-2 font-black">{activeAuditData.otaPresence.find((channel) => channel.id === observation.otaId)?.platform || observation.otaId}</td>
                      <td className="p-2">{observation.checkin} → {observation.checkout}</td>
                      <td className="p-2 font-semibold">{label}{quoteDetail}</td>
                      <td className="p-2">{rejection?<strong className="block text-rose-700">{rejection}</strong>:null}{observation.evidence || "Nessun dettaglio tecnico disponibile"}{observation.finalUrl && <span className="block mt-1 break-all text-[9px] text-[#50627F]">Pagina finale: {observation.finalUrl}</span>}</td>
                    </tr>;
                  })}</tbody>
                </table>
              </div>}
              {pilotEligiblePriceObservations(browserPilotResult).some((item) => item.quotes?.length) && <div className="mt-2 max-h-64 overflow-auto rounded-xl border border-[#E5DDF1] bg-white">
                <table className="w-full border-collapse text-[10px]">
                  <thead className="sticky top-0 bg-[#F4F0F8] text-[#23124A]"><tr><th className="p-2 text-left">OTA</th><th className="p-2 text-left">Date</th><th className="p-2 text-left">Camera / piano</th><th className="p-2 text-right">€/notte</th><th className="p-2 text-right">Totale soggiorno</th><th className="p-2 text-left">Condizioni</th></tr></thead>
                  <tbody>
                    {pilotEligiblePriceObservations(browserPilotResult).flatMap((observation, obsIndex) => (observation.quotes || []).map((quote, quoteIndex) =>
                      <tr key={`pilot-quote-${obsIndex}-${quoteIndex}`} className={`border-t border-[#EEE8F4] align-top ${quote.roomMatchStatus === "different-room-fallback" ? "bg-amber-50" : ""}`}>
                        <td className="p-2 font-black">{activeAuditData.otaPresence.find((channel) => channel.id === observation.otaId)?.platform || observation.otaId}</td>
                        <td className="p-2">{observation.checkin} → {observation.checkout}</td>
                        <td className="p-2">{quote.roomType}{quote.ratePlan && <span className="block text-[9px] font-semibold text-[#7A5B96]">{quote.ratePlan}</span>}<span className="block text-[9px] text-[#50627F]">{quote.verified ? "parser verificato" : "da verificare"}</span>{quote.roomMatchStatus === "booking-reference" && <span className="mt-1 block font-black text-emerald-700">REFERENCE BOOKING</span>}{quote.roomMatchStatus === "same-room" && <span className="mt-1 block font-black text-emerald-700">STESSA CAMERA DELLA REFERENCE BOOKING</span>}{quote.roomMatchStatus === "different-room-fallback" && <span className="mt-1 block font-black text-amber-700">ATTENZIONE · CAMERA DIVERSA DALLA REFERENCE BOOKING</span>}</td>
                        <td className="p-2 text-right font-black">€{Number(quote.nightlyRate ?? (quote.total / Math.max(1, quote.nights))).toFixed(2)}<span className="block text-[9px] font-normal text-[#50627F]">{quote.displayedBasis === "nightly" ? "mostrato dal portale" : quote.displayedBasis === "stay-total" ? "calcolato dal totale" : "normalizzato"}</span></td>
                        <td className="p-2 text-right font-black">€{Number(quote.total).toFixed(2)}<span className="block text-[9px] font-normal text-[#50627F]">{quote.displayedBasis === "stay-total" ? "mostrato dal portale" : quote.displayedBasis === "nightly" ? `calcolato × ${quote.nights} notti` : `${quote.nights} notti`}</span></td>
                        <td className="p-2">{[quote.ratePlan, quote.board, quote.refund].filter(Boolean).join(" · ")}{quote.priceDerivation && <span className="block mt-1 text-[9px] text-[#50627F]">{quote.priceDerivation}</span>}{quote.comparisonWarning && <span className="block mt-1 font-black text-amber-700">{quote.comparisonWarning}</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>}
                </div>
              </details>
            </>}
          </div>
          <details id="velora-pricing-details" data-audit-block="tariffe" open={workspaceSection==="tariffe"} className="my-4 rounded-2xl border border-[#E5DDF1] bg-white"><summary className="cursor-pointer select-none p-4 text-sm font-black text-[#23124A]">Tariffe puntuali · sito diretto MASTER e OTA · apri/chiudi</summary><div className="px-4 pb-4"><h4 className="mt-4 text-sm font-black text-[#23124A]">Tariffe puntuali · sito diretto master commerciale, Booking riferimento OTA</h4>
          <p className="mt-1 text-[10px] leading-4 text-[#50627F]">Apri il sito diretto o una OTA per consultare le tariffe rilevate. Il sito diretto è il master commerciale; Booking è il riferimento per date e confronto tra OTA. Ogni canale rimane chiuso inizialmente. Un delta è mostrato soltanto per la stessa unità verificata, con date, ospiti e condizioni equivalenti.</p>
          {(priceRangeRows.length>0 || Boolean(directEngine?.url) || verifiedDirectRates.length>0) && <div className="mt-3 overflow-x-auto rounded-xl border border-[#E5DDF1] bg-[#FAF8FD] p-3">
            <p className="mb-2 text-xs font-black text-[#23124A]">Riepilogo preventivi · sito diretto e OTA</p>
            <p className="mb-2 text-[10px] text-[#50627F]">Range dei totali effettivamente letti: non equivale a una differenza tariffaria sulla stessa camera.</p>
            <table className="w-full min-w-[660px] text-left text-[11px]">
              <thead><tr><th className="p-2">Soggiorno</th><th className="p-2">OTA</th><th className="p-2">Tipologie</th><th className="p-2">Totale min–max</th><th className="p-2">Affidabilità confronto</th></tr></thead>
              <tbody>
                {verifiedDirectRates.length>0 ? verifiedDirectRates.map((quote,index)=><tr key={"direct-summary-"+index} className="border-t border-[#E5DDF1] bg-[#FFF9EC]">
                  <td className="p-2">{quote.checkin} · {quote.nights} notti · {quote.guests} ospiti</td>
                  <td className="p-2 font-black">Sito diretto · MASTER</td>
                  <td className="p-2">{quote.roomType}</td>
                  <td className="p-2 font-black">{observedRateLabel(quote.total,quote.currency||"EUR")}</td>
                  <td className="p-2">Totale diretto verificato · parità camera/condizioni OTA da confermare</td>
                </tr>) : <tr className="border-t border-[#E5DDF1] bg-[#FFF9EC]">
                  <td className="p-2">Date sito diretto · da verificare</td>
                  <td className="p-2 font-black">Sito diretto · MASTER</td>
                  <td className="p-2">—</td><td className="p-2">n.d.</td>
                  <td className="p-2">Leonardo: nessun preventivo datato verificato</td>
                </tr>}
                {priceRangeRows.map((row,index)=>(
                <tr key={row.otaId+"-"+row.stayDate+"-"+row.nights+"-"+index} className="border-t border-[#E5DDF1]">
                  <td className="p-2">{row.stayDate} · {row.nights} notti · {row.guests} ospiti</td>
                  <td className="p-2 font-bold">{activeAuditData.otaPresence.find(ch=>ch.id===row.otaId)?.platform||PILOT_OTA_LABELS[row.otaId]||row.otaId}</td>
                  <td className="p-2">{row.rooms.size}</td>
                  <td className="p-2 font-bold">{observedRateLabel(Math.min(...row.prices),row.currency)}–{observedRateLabel(Math.max(...row.prices),row.currency)}</td>
                  <td className="p-2">{row.currency==="USD"?"Valori in USD; NON confrontati con Booking EUR":row.unverified?"Unità e condizioni da verificare":"Prezzi rilevati · verificare condizioni"}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>}
          <div className="mt-3 flex flex-col gap-2">
            <details id="velora-pricing-ota-sito" className="group scroll-mt-24 rounded-xl border-2 border-[#C8A96B] bg-white open:shadow-[0_8px_20px_rgba(35,18,74,0.06)]">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl bg-[#FFF9EC] px-4 py-3 text-xs font-black text-[#23124A]">
                <span className="flex items-center gap-3"><span aria-hidden="true" className="text-[#73558D] transition-transform group-open:rotate-90">▸</span>Sito diretto · MASTER commerciale</span>
                <span className="rounded-lg bg-white px-3 py-1 text-[10px]">
                  {verifiedDirectRates.length
                    ? verifiedDirectRates.length+" preventivi verificati"
                    : directVisibleCandidates.length
                      ? directVisibleCandidates.length+" importi su camere · da verificare"
                      : "Preventivi non verificati"}
                </span>
              </summary>
              <div className="space-y-3 border-t border-[#E5DDF1] p-3 text-[11px] text-[#23124A]">
                <p>Fornitore: <b>{directEngine?.provider||"Non identificato"}</b>.
                  {directEngine?.url && <>{" "}<a href={directEngine.url} target="_blank" rel="noopener noreferrer" className="break-all font-bold underline">Apri il booking engine</a>.</>}
                  {" "}Booking definisce le finestre di soggiorno da confrontare: il sito diretto è la base dei prezzi, non la fonte delle date.</p>
                {verifiedDirectRates.length>0 && <div className="overflow-x-auto">
                  <table className="w-full min-w-[790px] border-collapse text-left">
                    <thead className="bg-[#23124A] text-white"><tr>
                      <th className="p-2">Soggiorno</th><th className="p-2">Camera</th><th className="p-2">Totale diretto</th>
                      <th className="p-2">€/notte</th><th className="p-2">Condizioni</th><th className="p-2">Confronto OTA</th>
                    </tr></thead>
                    <tbody>{verifiedDirectRates.map((rate,i)=><tr key={rate.checkin+"-"+rate.roomType+"-"+i} className="border-t border-[#E5DDF1] odd:bg-[#FBF9FF]">
                      <td className="p-2">{rate.checkin} → {rate.checkout}<span className="block text-[#50627F]">{rate.nights} notti · {rate.guests} ospiti</span></td>
                      <td className="p-2 font-bold">{rate.roomType}</td>
                      <td className="p-2 font-black">€ {rate.total.toLocaleString("it-IT",{minimumFractionDigits:2})}</td>
                      <td className="p-2">€ {(rate.total/rate.nights).toLocaleString("it-IT",{minimumFractionDigits:2})}</td>
                      <td className="p-2">{rate.board} · {rate.refund} · {rate.taxes} · {rate.audience}</td>
                      <td className="p-2">Richiede corrispondenza certa della stessa unità fisica</td>
                    </tr>)}</tbody>
                  </table>
                </div>}
                {directVisibleCandidates.length>0 && <details className="rounded-lg border border-amber-200 bg-amber-50">
                  <summary className="cursor-pointer p-3 font-black text-amber-950">Importi rilevati sul sito diretto ma non verificati · {directVisibleCandidates.length} · apri/chiudi</summary>
                  <div className="space-y-1 px-3 pb-3">
                    {directVisibleCandidates.slice(0,40).map(({sample,quote},i)=><p key={i} className="border-t border-amber-200 pt-1">
                      {sample.checkin} → {sample.checkout} · {quote.roomType} · €
                      {Number(quote.displayedAmount).toLocaleString("it-IT",{minimumFractionDigits:2})}
                      {" "}({quote.displayedBasis==="stay_total_claimed"?"Possibile totale soggiorno":"Base prezzo non accertata"})
                    </p>)}
                    <p className="font-semibold text-amber-950">Non confrontare questi importi con le OTA senza verifica di totale soggiorno, stessa camera, ospiti e condizioni.</p>
                  </div>
                </details>}
                {!verifiedDirectRates.length && !directVisibleCandidates.length &&
                  <p className="font-semibold text-amber-800">Leonardo non ha ancora confermato tariffe datate del sito diretto.
                    {(directAudit?.evidence||[]).length>0 && <span className="block mt-1">{directAudit?.evidence?.join(" ")}</span>}
                  </p>}
              </div>
            </details>
            {pricingAccordionIds.map((otaId) => {
              const published = publishedPricingFor(otaId);
              const rows = detailedPricingFor(otaId);
              const count = published.length + rows.length;
              // Preliminary observations are displayed even if an identity or
              // attribution safeguard has excluded them from rateQuotes.
              // Never advertise zero observed rates just because none was saved.
              const observed = pilotEligiblePriceObservations(
                browserPilotResult?.propertyId===activeAuditData.id?browserPilotResult:null
              ).filter(observation=>observation.otaId===otaId)
                .flatMap(observation=>(observation.quotes||[])
                  .filter(quote=>Number.isFinite(Number(quote.total))&&Number(quote.total)>0)
                  .map(quote=>({observation,quote})));
              const pending = observed.length>0 && count===0;
              const otaName = activeAuditData.otaPresence.find((channel) => channel.id === otaId)?.platform
                || PILOT_OTA_LABELS[otaId] || otaId;
              return <details key={`ota-pricing-${otaId}`} id={`velora-pricing-ota-${otaId}`} className="group scroll-mt-24 rounded-xl border border-[#E5DDF1] bg-white open:border-[#BAA6D3] open:shadow-[0_8px_20px_rgba(35,18,74,0.05)]">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-3 text-xs font-black text-[#23124A] hover:bg-[#F8F4FC] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8D74B4] [&::-webkit-details-marker]:hidden">
                  <span className="flex items-center gap-3">
                    <span aria-hidden="true" className="inline-block text-[#73558D] transition-transform group-open:rotate-90">▸</span>
                    <span>{otaName}</span>
                  </span>
                  <span className="rounded-full bg-[#F3EEF8] px-3 py-1 text-[10px] font-semibold text-[#5D4878]">
                    {count
                      ? `${count} tariff${count === 1 ? "a" : "e"} registrat${count === 1 ? "a" : "e"}${observed.length ? " · "+observed.length+" osservate nel pilota" : ""}`
                      : pending
                        ? `${observed.length} prezz${observed.length === 1 ? "o osservato" : "i osservati"} · da verificare`
                        : "Nessun prezzo osservato"}
                  </span>
                </summary>
                <div className="border-t border-[#E5DDF1] p-2 sm:p-3">
                  {count>0 && <div className="overflow-x-auto">
                    <table className="min-w-[1000px] w-full border-collapse text-[11px]">
                      <thead className="bg-[#23124A] text-white"><tr><th className="p-2 text-left">Date</th><th className="p-2 text-left">Camera / unità</th><th className="p-2 text-right">€/notte</th><th className="p-2 text-right">Booking base</th><th className="p-2 text-right">Δ</th><th className="p-2 text-left">Condizioni / limite</th></tr></thead>
                      <tbody>
                        {published.map((sample, index) => <tr key={`published-${otaId}-${index}`} className="border-t border-[#E5DDF1] align-top odd:bg-[#FBF9FF]"><td className="p-2">{sample.stay}</td><td className="p-2">{sample.roomType}</td><td className="p-2 text-right font-black">€{sample.nightly.toFixed(2)}</td><td className="p-2 text-right">—</td><td className="p-2 text-right">{sample.delta}</td><td className="p-2">{sample.conditions}</td></tr>)}
                        {rows.map(({ quote, nightly, bookingNightly, deltaPct }) => <tr key={quote.id} className="border-t border-[#E5DDF1] align-top odd:bg-[#FBF9FF]">
                          <td className="p-2">{quote.stayDate}</td>
                          <td className="p-2">{quote.roomType}<span className="block text-[10px] text-[#50627F]">{quote.referenceRoomKey ? `Reference Booking: ${quote.bookingReferenceRoom || quote.roomType}` : quote.unitId ? `Unità verificata: ${quote.unitId}` : "Camera non abbinata a Booking"}</span></td>
                          <td className="p-2 text-right font-black">{observedRateLabel(nightly,quote.currency||"EUR")}</td>
                          <td className="p-2 text-right">{bookingNightly === null ? "—" : observedRateLabel(bookingNightly,"EUR")}</td>
                          <td className="p-2 text-right font-black">{quote.currency==="USD"?"USD · non confrontabile":deltaPct === null ? "n.d." : quote.otaId === "booking" ? "Base" : `${deltaPct > 0 ? "+" : ""}${deltaPct.toFixed(1)}%`}</td>
                          <td className="p-2">{quote.refund} · {quote.board} · {quote.audience} · {quote.taxes}{quote.comparisonWarning && <span className="mt-1 block text-[10px] font-bold text-amber-700">{quote.comparisonWarning}</span>}</td>
                        </tr>)}
                      </tbody>
                    </table>
                  </div>}
                  {observed.length>0 && <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
                    <p className="text-[11px] font-black text-amber-950">
                      {observed.length} prezz{observed.length===1?"o osservato":"i osservati"} nel risultato dell'agente · {count>0?"dati grezzi, potrebbero includere tariffe già registrate":"non ancora registrati nell'archivio tariffe"}
                    </p>
                    <p className="mt-1 text-[10px] leading-4 text-amber-950">
                      I prezzi restano visibili ma non sono automaticamente validati: identità della scheda,
                      attribuzione alla camera o condizioni possono impedire l'importazione e il calcolo del delta.
                      Il numero di prezzi letti non equivale a quello delle tariffe comparabili.
                    </p>
                    <div className="mt-2 max-h-64 overflow-auto rounded-lg bg-white">
                      <table className="w-full min-w-[730px] border-collapse text-[10px]">
                        <thead className="bg-[#F4F0F8] text-[#23124A]"><tr>
                          <th className="p-2 text-left">Soggiorno</th>
                          <th className="p-2 text-left">Camera / piano osservato</th>
                          <th className="p-2 text-right">Totale soggiorno</th>
                          <th className="p-2 text-left">Stato / motivo della verifica</th>
                        </tr></thead>
                        <tbody>{observed.map(({observation,quote},index)=>{
                          const mismatch=browserPilotResult
                            ? pilotListingIdentityWarning(browserPilotResult,observation):"";
                          const warning=mismatch||quote.comparisonWarning||
                            (quote.comparisonSelected===false?"Tariffa esclusa dal confronto":
                              !quote.verified?"Attribuzione del prezzo da verificare":"Parser verificato; abbinamento e condizioni da controllare");
                          return <tr key={`raw-${otaId}-${index}`} className="border-t border-[#E5DDF1] align-top">
                            <td className="p-2">{observation.checkin} → {observation.checkout}</td>
                            <td className="p-2">{quote.roomType||"Camera da identificare"}
                              {quote.ratePlan && <span className="block text-[9px] text-[#50627F]">{quote.ratePlan}</span>}
                            </td>
                            <td className="p-2 text-right font-black">€{Number(quote.total).toFixed(2)}</td>
                            <td className="p-2 text-amber-900">{warning}</td>
                          </tr>;
                        })}</tbody>
                      </table>
                    </div>
                  </div>}
                  {!count && !observed.length && <p className="p-2 text-xs text-[#50627F]">
                    Nessun prezzo osservato né registrato per questa OTA nel campione disponibile.
                    La scheda potrebbe non essere stata trovata, il portale aver impedito la lettura
                    oppure non esserci disponibilità sulle date testate. Controlla gli esiti della scansione.
                  </p>}
                </div>
              </details>;
            })}
          </div>
          {publishedMonthlySamples.length > 0 && <div className="mt-4 overflow-x-auto rounded-xl border border-[#E5DDF1]">
            <table className="min-w-[1000px] w-full border-collapse text-[11px]"><thead className="bg-[#23124A] text-white"><tr><th className="p-2 text-left">Mese / date campione</th><th className="p-2 text-left">Sito diretto · range tipologie</th><th className="p-2 text-left">Booking · range tipologie</th><th className="p-2 text-left">Altri portali · copertura parziale</th><th className="p-2 text-left">Delta omogeneo</th></tr></thead><tbody>{publishedMonthlySamples.map((sample) => <tr key={sample.month} className="border-t border-[#E5DDF1] align-top odd:bg-[#FBF9FF]"><th className="p-2 text-left text-[#23124A]">{sample.month}<span className="block font-medium text-[#50627F]">{sample.stay} · {sample.nights} notti</span></th><td className="p-2">{publishedRange(sample.direct)}</td><td className="p-2">{publishedRange(sample.booking)}</td><td className="p-2">{sample.other}</td><td className="p-2">{sample.delta}</td></tr>)}</tbody></table>
          </div>}
          {publishedMonthlySamples.length > 0 && <p className="mt-2 text-[10px] leading-4 text-[#50627F]">{activeAuditData.pricingAudit.method} I mesi senza prezzo verificato non provano chiusura stagionale; i delta richiedono preventivi omogenei.</p>}
          <div id="velora-manual-rate-form" className="scroll-mt-24 mt-4">
            {manualRateSource && <div role="status" className="mb-3 rounded-xl border border-[#C8B9DA] bg-[#FBF8FE] p-3 text-xs text-[#23124A]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <b>Acquisizione assistita · {PILOT_OTA_LABELS[manualRateSource.otaId] || manualRateSource.otaId}</b>
                <button type="button" onClick={() => {setManualRateSource(null);setAssistedRateConfirmation("");}} className="rounded-md border border-[#C8B9DA] bg-white px-2 py-1 font-bold">Esci dalla modalità assistita</button>
              </div>
              {manualRateSource.locked
                ? <p className="mt-1">Date del campione fissato: <b>{manualRateSource.checkin} → {manualRateSource.checkout}</b> · {manualRateSource.nights} notti · {manualRateSource.guests} ospiti. Controlla che {PILOT_OTA_LABELS[manualRateSource.otaId] || manualRateSource.otaId} mostri esattamente le stesse date.</p>
                : <>
                  <p className="mt-1 font-semibold">Imposta qui <b>le stesse date visualizzate su Expedia</b>. Le date precedenti sono solo un suggerimento.</p>
                  {manualRateSource.suggestedCheckin && <p className="mt-1 text-[#50627F]">
                    Vecchio campione automatico: {manualRateSource.suggestedCheckin} → {manualRateSource.suggestedCheckout}.
                    Se Expedia mostra un altro soggiorno, modificalo qui: non attribuire prezzi di giugno a settembre.
                  </p>}
                  <div className="mt-3 grid gap-3 rounded-lg border border-[#D9CCE8] bg-white p-3 sm:grid-cols-3">
                    <label className="text-[11px] font-black text-[#23124A]">
                      Check-in osservato su Expedia
                      <input type="date" min={todayLocalIso()} value={manualRateSource.checkin}
                        onChange={event=>updateAssistedStay(event.target.value,manualRateSource.checkout)}
                        className="mt-1 block w-full rounded-lg border border-[#C8B9DA] bg-white p-2 text-xs" />
                    </label>
                    <label className="text-[11px] font-black text-[#23124A]">
                      Check-out osservato su Expedia
                      <input type="date" min={manualRateSource.checkin||todayLocalIso()} value={manualRateSource.checkout}
                        onChange={event=>updateAssistedStay(manualRateSource.checkin,event.target.value)}
                        className="mt-1 block w-full rounded-lg border border-[#C8B9DA] bg-white p-2 text-xs" />
                    </label>
                    <div className="rounded-lg bg-[#F3EFFA] p-2">
                      <p className="text-[10px] font-black text-[#23124A]">Durata calcolata</p>
                      <p className="mt-1 text-lg font-black text-[#23124A]">{manualRateSource.nights>0?manualRateSource.nights+" notti":"Date da correggere"}</p>
                      <p className="text-[10px] text-[#50627F]">Ospiti: {rateDraft.guests}. Li puoi modificare nel campo sotto.</p>
                    </div>
                  </div>
                  {(!manualRateSource.checkin || !manualRateSource.checkout || manualRateSource.nights<1) && <p className="mt-2 font-bold text-rose-700" role="alert">
                    Inserisci check-in e check-out validi: il check-out deve essere dopo il check-in. Il salvataggio è bloccato.
                  </p>}
                </>}
              <p className="mt-2 text-[#50627F]">Registra una camera alla volta e il prezzo totale realmente mostrato su {PILOT_OTA_LABELS[manualRateSource.otaId] || manualRateSource.otaId}, per la stessa struttura, le stesse date e gli stessi ospiti. Le rilevazioni manuali non sono validate automaticamente dall'agente. Indica nel campo «Pubblico» se il prezzo richiede un account o è un'offerta riservata: non sarà trattato come tariffa pubblica senza login.</p>
              {assistedRateConfirmation && <p className="mt-3 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-[11px] font-black text-emerald-900" role="status">
                ✓ {assistedRateConfirmation}
              </p>}
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <label className="text-[11px] font-black text-[#23124A]">Nome esatto della struttura mostrato nella pagina
                  <input type="text" value={manualRateSource.listingName||""}
                    onChange={(e)=>setManualRateSource(previous=>previous?{...previous,listingName:e.target.value,identityConfirmed:false}:previous)}
                    placeholder="Nome mostrato sulla pagina OTA (es. Masseria Tenuta Specolizzi)"
                    className="mt-1 block w-full rounded-lg border border-[#D9CCE8] bg-white p-2 text-xs" />
                </label>
                <label className="flex items-center gap-2 rounded-lg border border-[#D9CCE8] bg-white p-2 text-[11px] font-semibold text-[#23124A]">
                  <input type="checkbox" checked={Boolean(manualRateSource.identityConfirmed)}
                    onChange={(e)=>setManualRateSource(previous=>previous?{...previous,identityConfirmed:e.target.checked}:previous)}
                    className="h-4 w-4 shrink-0"/>
                  Ho verificato che nome, fotografie/località, camera, date e ospiti corrispondono alla struttura che sto analizzando.
                </label>
              </div>
              <p className="mt-2 text-[10px] text-[#50627F]">Incolla più sotto l'URL esatto del preventivo sul portale selezionato. Non copiare URL di login, pagine CAPTCHA o strutture diverse. Il prezzo resta non comparabile finché non è confermata la stessa unità di Booking.</p>
            </div>}
          <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl border border-[#E5DDF1] bg-[#FBF9FF] p-4 md:grid-cols-4">
            <label className="text-[11px] font-black text-[#23124A]">OTA<select value={rateDraft.otaId} disabled={Boolean(manualRateSource)} onChange={(event) => setRateDraft((previous) => ({ ...previous, otaId: event.target.value }))} className="mt-1 w-full rounded-lg border border-[#E0D7EC] bg-white p-2 text-xs">{activeAuditData.otaPresence.map((channel) => <option key={channel.id} value={channel.id}>{channel.platform}</option>)}</select></label>
            <label className="text-[11px] font-black text-[#23124A]">Data soggiorno{manualRateSource
                ? <div className="mt-1 rounded-lg border border-[#E0D7EC] bg-[#F3EFFA] p-2 text-xs" aria-label="Data sincronizzata con check-in">{rateDraft.stayDate||"Imposta check-in sopra"}</div>
                : <input type="date" min={todayLocalIso()} value={rateDraft.stayDate} onChange={(event) => setRateDraft((previous) => ({ ...previous, stayDate: event.target.value }))} className="mt-1 w-full rounded-lg border border-[#E0D7EC] bg-white p-2 text-xs" />}</label>
            <label className="text-[11px] font-black text-[#23124A]">Totale camera in EUR<input type="number" min="0.01" step="0.01" value={rateDraft.total || ""} onChange={(event) => setRateDraft((previous) => ({ ...previous, total: Number(event.target.value) }))} className="mt-1 w-full rounded-lg border border-[#E0D7EC] bg-white p-2 text-xs" /></label>
            <label className="text-[11px] font-black text-[#23124A]">Notti{manualRateSource
                ? <div className="mt-1 rounded-lg border border-[#E0D7EC] bg-[#F3EFFA] p-2 text-xs" aria-label="Notti calcolate dalle date">{rateDraft.nights>0?rateDraft.nights:"Non valide"}</div>
                : <input type="number" min="1" value={rateDraft.nights} onChange={(event) => setRateDraft((previous) => ({ ...previous, nights: Math.max(1, Number(event.target.value)) }))} className="mt-1 w-full rounded-lg border border-[#E0D7EC] bg-white p-2 text-xs" />}</label>
            <label className="text-[11px] font-black text-[#23124A]">Tipologia camera<input value={rateDraft.roomType} onChange={(event) => setRateDraft((previous) => ({ ...previous, roomType: event.target.value }))} className="mt-1 w-full rounded-lg border border-[#E0D7EC] bg-white p-2 text-xs" /></label>
            <label className="text-[11px] font-black text-[#23124A]">ID unità fisica verificata<input value={rateDraft.unitId || ""} onChange={(event) => setRateDraft((previous) => ({ ...previous, unitId: event.target.value }))} placeholder="Stesso ID solo se la camera è davvero identica" className="mt-1 w-full rounded-lg border border-[#E0D7EC] bg-white p-2 text-xs" /></label>
            <label className="text-[11px] font-black text-[#23124A]">Ospiti<input type="number" min="1" disabled={Boolean(manualRateSource?.locked)} value={rateDraft.guests}
                onChange={(event) => manualRateSource
                  ? updateAssistedGuests(Number(event.target.value))
                  : setRateDraft(previous=>({...previous,guests:Math.max(1,Number(event.target.value))}))}
                className="mt-1 w-full rounded-lg border border-[#E0D7EC] bg-white p-2 text-xs" /></label>
            <label className="text-[11px] font-black text-[#23124A]">Trattamento<select value={rateDraft.board} onChange={(event) => setRateDraft((previous) => ({ ...previous, board: event.target.value }))} className="mt-1 w-full rounded-lg border border-[#E0D7EC] bg-white p-2 text-xs"><option>Colazione inclusa</option><option>Solo camera</option><option>Altro / non chiaro</option></select></label>
            <label className="text-[11px] font-black text-[#23124A]">Cancellazione<select value={rateDraft.refund} onChange={(event) => setRateDraft((previous) => ({ ...previous, refund: event.target.value }))} className="mt-1 w-full rounded-lg border border-[#E0D7EC] bg-white p-2 text-xs"><option>Rimborsabile</option><option>Parzialmente rimborsabile</option><option>Non rimborsabile</option><option>Non chiaro</option></select></label>
            <label className="text-[11px] font-black text-[#23124A]">Pubblico<select value={rateDraft.audience} onChange={(event) => setRateDraft((previous) => ({ ...previous, audience: event.target.value }))} className="mt-1 w-full rounded-lg border border-[#E0D7EC] bg-white p-2 text-xs"><option>Pubblico senza login</option><option>Iscritto / loyalty</option><option>Solo app / mobile</option><option>Altro</option></select></label>
            <label className="text-[11px] font-black text-[#23124A]">Tasse<select value={rateDraft.taxes} onChange={(event) => setRateDraft((previous) => ({ ...previous, taxes: event.target.value }))} className="mt-1 w-full rounded-lg border border-[#E0D7EC] bg-white p-2 text-xs"><option>IVA inclusa, tassa di soggiorno esclusa</option><option>Tutte le imposte incluse</option><option>Imposte escluse</option><option>Non chiaro</option></select></label>
            <label className="text-[11px] font-black text-[#23124A]">Sconto / promo visibile<input value={rateDraft.promotion} onChange={(event) => setRateDraft((previous) => ({ ...previous, promotion: event.target.value }))} placeholder="Nessuno, Genius, mobile..." className="mt-1 w-full rounded-lg border border-[#E0D7EC] bg-white p-2 text-xs" /></label>
            <label className="text-[11px] font-black text-[#23124A]">Evento / festività (se pertinente)<input value={rateDraft.eventTag} onChange={(event) => setRateDraft((previous) => ({ ...previous, eventTag: event.target.value }))} placeholder="Ferragosto, Pasqua, ponte..." className="mt-1 w-full rounded-lg border border-[#E0D7EC] bg-white p-2 text-xs" /></label>
            <label className="text-[11px] font-black text-[#23124A]">URL del preventivo<input type="url" value={rateDraft.sourceUrl} onChange={(event) => setRateDraft((previous) => ({ ...previous, sourceUrl: event.target.value }))} placeholder="https://..." className="mt-1 w-full rounded-lg border border-[#E0D7EC] bg-white p-2 text-xs" /></label>
          </div>
          <div className="mt-2 grid grid-cols-1 gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 md:grid-cols-2">
            <label className="text-[11px] font-black text-[#23124A]">Tipo di sconto sulla tariffa osservata
              <select value={rateDraft.promotionKind ?? "Non verificata"} onChange={(event) => setRateDraft((previous) => ({ ...previous, promotionKind: event.target.value }))} className="mt-1 block w-full rounded-lg border border-amber-200 bg-white p-2 text-xs">
                <option>Non verificata</option><option>Nessuna visibile</option><option>Last minute</option><option>Early booking</option><option>Genius</option><option>Member / loyalty</option><option>Mobile / app</option><option>Coupon</option><option>Pacchetto</option><option>Altra promozione</option>
              </select>
            </label>
            <label className="text-[11px] font-black text-[#23124A]">Prezzo barrato originale in EUR (solo se visibile)
              <input type="number" min="0" step="0.01" value={rateDraft.originalTotal || ""} onChange={(event) => setRateDraft((previous) => ({ ...previous, originalTotal: Number(event.target.value) }))} className="mt-1 block w-full rounded-lg border border-amber-200 bg-white p-2 text-xs" />
            </label>
            <p className="text-[10px] leading-4 text-amber-900 md:col-span-2">Il portale deve attribuire lo sconto a questa struttura e a queste date. Non confondere campagne generiche del portale con una promozione dell'hotel; se il prezzo barrato non compare, lascia vuoto.</p>
          </div>
          <button type="button" onClick={addRateQuote} className="mt-3 rounded-xl bg-[#23124A] px-4 py-2 text-xs font-black text-white">Aggiungi manualmente prezzo e promozione osservati</button>
          </div>
          <label className="mt-4 block text-[11px] font-black text-[#23124A]">Confronta condizioni omogenee
            <select value={activeCohort} onChange={(event) => setSelectedRateCohort(event.target.value)} className="mt-1 block w-full rounded-xl border border-[#E0D7EC] bg-white p-2.5 text-xs font-medium"><option value="">Seleziona camera e piano tariffario</option>{cohortOptions.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
          </label>
          {rateQuotes.some((quote) => quote.origin === "pilot" && ["booking", "agoda", "airbnb", "vrbo", "expedia", "hotels", "travelocity", "trip", "priceline"].includes(quote.otaId)) && <p className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[10px] font-semibold text-emerald-900"><b>{rateQuotes.filter((quote) => quote.origin === "pilot" && ["booking", "agoda", "airbnb", "vrbo", "expedia", "hotels", "travelocity", "trip", "priceline"].includes(quote.otaId)).length} righe tariffarie automatiche rilevate su {new Set(rateQuotes.filter((quote) => quote.origin === "pilot" && ["booking", "agoda", "airbnb", "vrbo", "expedia", "hotels", "travelocity", "trip", "priceline"].includes(quote.otaId)).map((quote) => quote.otaId)).size} canale/i</b>. I valori non validati restano visibili ma non alimentano il delta. I campioni restano separati per canale; il delta compare soltanto quando è confermata la stessa unità fisica con condizioni omogenee.</p>}
          <details className="my-3 rounded-xl border border-[#E5DDF1]"><summary className="cursor-pointer p-3 text-xs font-black text-[#23124A]">Riepilogo mensile OTA · prezzi e disponibilità · apri/chiudi</summary><div className="mt-3 overflow-x-auto rounded-xl border border-[#E5DDF1]"><table className="min-w-[1240px] w-full border-collapse text-[11px]"><thead className="bg-[#23124A] text-white"><tr><th className="p-2 text-left">Mese soggiorno</th>{activeAuditData.otaPresence.map((channel) => <th key={channel.id} className="p-2 text-left">{channel.platform}</th>)}</tr></thead><tbody>{rateMonths.map((month) => <tr key={month} className="border-t border-[#E5DDF1] odd:bg-[#FBF9FF]"><th className="p-2 text-left text-[#23124A]">{new Date(`${month}-01T12:00:00Z`).toLocaleDateString("it-IT", { month: "long", year: "numeric", timeZone: "UTC" })}</th>{activeAuditData.otaPresence.map((channel) => { const cell = monthlyRateCell(rateQuotes, month, channel.id); return <td key={channel.id} className="p-2 text-[#23124A]">{<><span className="block text-[10px] leading-4 text-[#50627F]">{monthlyCoverageSummary(comparableQuotes, availabilityProbes, month, channel.id, browserPilotResult)}</span>{cell.average !== null && <span className="mt-1 block text-[10px] font-bold text-[#23124A]">€{cell.average.toFixed(2)} · {cell.count} rilevazione/i · {cell.verified} validate automaticamente{cell.deltaPct === null ? " · Δ n.d." : ` · Δ ${cell.deltaPct > 0 ? "+" : ""}${cell.deltaPct.toFixed(1)}% (${cell.matched})`}</span>}</>}</td>; })}</tr>)}</tbody></table></div></details>
          {rateQuotes.some(q=>q.currency==="USD") && <p role="status" className="mt-2 rounded-xl border border-amber-400 bg-amber-50 p-3 text-[12px] font-bold text-amber-950">
            Attenzione: {rateQuotes.filter(q=>q.currency==="USD").length} tariffe acquisite in USD sono conservate nella valuta originale. Non sono incluse nelle medie in euro né nei delta con Booking.
          </p>}
          <p className="mt-2 text-[10px] text-[#50627F]">Δ = scostamento medio percentuale rispetto a Booking su date coincidenti e rilevate nello stesso giorno; (n) = confronti abbinati. Una sola data non rappresenta l'intero mese. Nessun dato è stimato da listini stagionali o prezzi di altre strutture. Focus: Pasqua, ponti, 2 giugno, Ferragosto, Natale/Capodanno e principali eventi locali solo se confermati.</p>
          <details data-velora-rate-history className="mt-3 overflow-hidden rounded-xl border border-[#627E9E] bg-[#172A43]">
            <summary data-guide="Apre lo storico delle ultime 20 tariffe acquisite per questa struttura. È chiuso all'avvio; puoi consultare i valori e le azioni Elimina soltanto quando lo espandi." className="cursor-pointer select-none px-4 py-3 text-[12px] font-semibold text-[#F2F8FF]">
              Storico tariffe acquisite · {Math.min(rateQuotes.length,20)} righe · apri/chiudi
            </summary>
            <div className="space-y-1 border-t border-[#526A87] px-2 pb-2 pt-2">{[...rateQuotes].reverse().slice(0, 20).map((quote) => <div key={quote.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5DDF1] px-3 py-2 text-[11px] text-[#23124A]"><span><b>{activeAuditData.otaPresence.find((channel) => channel.id === quote.otaId)?.platform ?? quote.otaId}</b> · {quote.stayDate} · {observedRateLabel(quote.total / quote.nights,quote.currency||"EUR")}/notte · {quote.ratePlan || quote.refund} · {quote.origin === "pilot" ? (quote.pilotVerified === false ? "rilevazione automatica · da verificare" : "rilevazione automatica validata") : (quote.origin==="browser-assisted"?"lettura Chrome assistita · camera non verificata":("rilevazione manuale"+(quote.manualListingTitle?" · "+quote.manualListingTitle:"")))}{quote.eventTag ? ` · ${quote.eventTag}` : ""} · rilevato {new Date(quote.observedAt).toLocaleString("it-IT")}</span><button type="button" onClick={() => removeRateQuote(quote.id)} className="rounded-md border border-rose-200 px-2 py-1 font-semibold text-rose-700">Elimina</button></div>)}</div></details>
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
            <b>Promozioni verificate su una tariffa futura:</b> {rateQuotes.filter((quote) => quote.stayDate >= todayLocalIso() && quote.promotionKind && !["Non verificata", "Nessuna visibile"].includes(quote.promotionKind)).length || "nessuna"}.
            {rateQuotes.filter((quote) => quote.stayDate >= todayLocalIso() && quote.promotionKind && !["Non verificata", "Nessuna visibile"].includes(quote.promotionKind)).slice(-6).map((quote) => <p key={`promo-${quote.id}`} className="mt-1">{activeAuditData.otaPresence.find((channel) => channel.id === quote.otaId)?.platform ?? quote.otaId} · {quote.stayDate} · {promotionSummary(quote)}</p>)}
          </div>
          </div></details><h3 className="mt-7 text-lg font-black text-[#23124A]">Visibilità del calendario futuro per OTA</h3>
          <p className="mt-1 text-xs leading-5 text-[#50627F]">Controlla date future su ogni canale. Registra separatamente prezzo non mostrato, data non selezionabile e verifica impedita. Una data senza prezzo può dipendere da camere esaurite, soggiorno minimo, chiusura delle vendite, finestra di prenotazione o errore tecnico: da sola non prova che la stagione sia chiusa.</p>
          <div className="mt-3 grid grid-cols-2 gap-2 rounded-2xl border border-[#E5DDF1] bg-[#FBF9FF] p-4 md:grid-cols-4">
            <label className="text-[11px] font-black text-[#23124A]">OTA<select value={availabilityDraft.otaId} onChange={(event) => setAvailabilityDraft((previous) => ({ ...previous, otaId: event.target.value }))} className="mt-1 block w-full rounded-lg border border-[#E0D7EC] bg-white p-2 text-xs">{activeAuditData.otaPresence.map((channel) => <option key={`probe-${channel.id}`} value={channel.id}>{channel.platform}</option>)}</select></label>
            <label className="text-[11px] font-black text-[#23124A]">Data soggiorno<input type="date" min={todayLocalIso()} value={availabilityDraft.stayDate} onChange={(event) => setAvailabilityDraft((previous) => ({ ...previous, stayDate: event.target.value }))} className="mt-1 block w-full rounded-lg border border-[#E0D7EC] bg-white p-2 text-xs" /></label>
            <label className="text-[11px] font-black text-[#23124A]">Esito<select value={availabilityDraft.status} onChange={(event) => setAvailabilityDraft((previous) => ({ ...previous, status: event.target.value as AvailabilityStatus }))} className="mt-1 block w-full rounded-lg border border-[#E0D7EC] bg-white p-2 text-xs">{Object.entries(AVAILABILITY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label className="text-[11px] font-black text-[#23124A]">Camera<input value={availabilityDraft.roomType} onChange={(event) => setAvailabilityDraft((previous) => ({ ...previous, roomType: event.target.value }))} className="mt-1 block w-full rounded-lg border border-[#E0D7EC] bg-white p-2 text-xs" /></label>
            <label className="text-[11px] font-black text-[#23124A]">Ospiti<input type="number" min="1" value={availabilityDraft.guests} onChange={(event) => setAvailabilityDraft((previous) => ({ ...previous, guests: Math.max(1, Number(event.target.value)) }))} className="mt-1 block w-full rounded-lg border border-[#E0D7EC] bg-white p-2 text-xs" /></label>
            <label className="text-[11px] font-black text-[#23124A]">URL della ricerca<input type="url" value={availabilityDraft.sourceUrl} onChange={(event) => setAvailabilityDraft((previous) => ({ ...previous, sourceUrl: event.target.value }))} placeholder="https://..." className="mt-1 block w-full rounded-lg border border-[#E0D7EC] bg-white p-2 text-xs" /></label>
            <label className="col-span-2 text-[11px] font-black text-[#23124A]">Nota sul messaggio mostrato<input value={availabilityDraft.note} onChange={(event) => setAvailabilityDraft((previous) => ({ ...previous, note: event.target.value }))} placeholder="Es. data non selezionabile fino al..." className="mt-1 block w-full rounded-lg border border-[#E0D7EC] bg-white p-2 text-xs" /></label>
            <button type="button" onClick={addAvailabilityProbe} className="col-span-2 rounded-xl bg-[#23124A] px-4 py-2 text-xs font-black text-white md:col-span-4">Registra verifica del calendario</button>
          </div>
          
          <p className="mt-2 text-[10px] leading-4 text-[#50627F]"><b>Come leggere la tabella:</b> “Tariffe rilevate” significa che Velora ha letto importi reali sulla scheda OTA per le date testate. “Camera e prezzo validati” significa che il parser ha associato l’importo alla relativa camera; il confronto tra OTA richiede ancora condizioni omogenee, tasse e stessa unità. “Prezzi rilevati · attribuzione da verificare” significa che gli importi sono presenti, ma non sono ancora collegati con sufficiente certezza a camera e piano tariffario. “Non verificato” compare solo quando quel mese/canale non è stato ancora controllato.</p>
          <div className="mt-3 space-y-1">{[...availabilityProbes].reverse().slice(0, 12).map((probe) => <div key={probe.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5DDF1] px-3 py-2 text-[11px] text-[#23124A]"><span><b>{activeAuditData.otaPresence.find((channel) => channel.id === probe.otaId)?.platform ?? probe.otaId}</b> · {probe.stayDate} · {AVAILABILITY_LABELS[probe.status]} · {probe.roomType}, {probe.guests} ospiti · rilevato {new Date(probe.observedAt).toLocaleString("it-IT")}{probe.note ? ` · ${probe.note}` : ""}</span><button type="button" onClick={() => removeAvailabilityProbe(probe.id)} className="rounded-md border border-rose-200 px-2 py-1 font-black text-rose-700">Elimina</button></div>)}</div>
          <details data-audit-block="recensioni" open={workspaceSection==="recensioni"} className="my-4 rounded-2xl border border-[#E5DDF1] bg-white"><summary className="cursor-pointer select-none p-4 text-sm font-black text-[#23124A]">Recensioni online e qualità fotografica · apri/chiudi</summary><div className="px-4 pb-4"><h3 className="mt-6 text-lg font-black text-[#23124A]">Reputazione online e qualità fotografica</h3>
          <p className="mt-1 text-xs leading-5 text-[#50627F]">Velora distingue temi ricorrenti positivi e negativi, segnalazioni isolate ed esempi concreti del campione pubblico. Il punteggio fotografico automatico usa soltanto segnali frontend osservabili; luce, styling e composizione restano esplicitamente separati finché non vengono valutati visivamente.</p>

          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            {reviewPlatforms.map(p=>{
              const rating=reviewedRatings.find(r=>r.id===p.id);
              const total=p.review?.reviewCount??rating?.reviewCount;
              const sample=p.review?.sampleSize;
              return <div key={p.id} className="rounded-xl border border-[#E5DDF1] bg-[#FBF9FF] p-3">
                <div className="text-xs font-black text-[#23124A]">{p.label}</div>
                <div className="mt-1 text-xl font-black text-[#23124A]">{rating?rating.raw.toLocaleString("it-IT")+"/"+rating.scale:"n.d."}</div>
                <p className="text-xs text-[#50627F]">Recensioni pubblicate: {total??"n.d."} · Testi analizzati: {sample??"da acquisire"}
                {total&&sample!=null?" ("+Math.round(sample/total*100)+"%)":""}</p>
                <p className="text-xs text-[#50627F]">Punti di forza ricorrenti: {p.review?.strengths?.length??"n.d."} · Criticità ricorrenti: {p.review?.weaknesses?.length??"n.d."}</p>
                {p.review?.sampleQuality==="limited"&&<p className="mt-1 text-xs text-[#50627F]">Campione limitato: le ricorrenze possono non emergere nonostante recensioni positive esistenti.</p>}
                {!sample&&<p className="mt-1 text-xs text-[#50627F]">{p.id==="booking"?"Testi Booking non acquisiti":"Campione Google non acquisito"}{p.review?.status?" · "+p.review.status:""}</p>}
                {p.review?.evidence&&<p className="mt-1 text-[10px] text-[#50627F]">{p.review.evidence}</p>}
              </div>;
            })}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-5">
            {[
              ["Rating medio ponderato /10"+(reviewedRatings.length===1?" · solo "+reviewedRatings[0].label:""),averageRating===null?"n.d.":averageRating.toFixed(2)],
              ["Recensioni pubblicate",reviewTotal??"n.d."],
              ["Campione testuale",reviewSampleTotal],
              ["Forze ricorrenti",reviewSampleTotal?reputationStrengths.length:"n.d."],
              ["Criticità ricorrenti",reviewSampleTotal?reputationWeaknesses.length:"n.d."],
            ].map(([label,value])=><div key={label} className="rounded-xl border border-[#E5DDF1] bg-[#FBF9FF] p-3"><div className="text-[10px] font-black text-[#50627F]">{label}</div><div className="mt-1 text-lg font-black text-[#23124A]">{value}</div></div>)}
          </div>
          <p className="mt-2 text-[10px] text-[#50627F]">Rating ponderato sulle recensioni pubblicate delle piattaforme con rating e conteggio verificati; non è il voto ufficiale di una piattaforma. I campioni non sono rappresentativi di tutti gli ospiti.</p>
          <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
            {([["Punti di forza ricorrenti",reputationStrengths],["Criticità ricorrenti",reputationWeaknesses]] as const).map(([label,rows])=><div key={label} className="rounded-xl border border-[#E5DDF1] p-3">
              <h4 className="text-xs font-black text-[#23124A]">{label}</h4>
              {!rows.length&&<p className="mt-2 text-xs text-[#50627F]">Nessun tema ricorrente verificato nel campione disponibile.</p>}
              {rows.map(item=><div key={item.theme} className="mt-3 border-t border-[#E5DDF1] pt-2 text-xs text-[#50627F]">
                <b className="text-[#23124A]">{item.theme} · {item.count} ricorrenze</b><p>{item.sources.join(" · ")}{item.sources.length>1?" · Presente su entrambe le piattaforme":""}</p>
                {item.examples.map((example,i)=><p key={i} className="mt-1">“{example}”</p>)}
                {item.action&&<p className="mt-1 font-bold">Azione: {item.action}</p>}
              </div>)}
            </div>)}
          </div>
          <div className="mt-3 rounded-xl border border-[#E5DDF1] p-3 text-xs text-[#50627F]">
            <h4 className="font-black text-[#23124A]">Segnali isolati per piattaforma</h4>
            {reviewPlatforms.map(p=><div key={p.id} className="mt-2"><b>{p.label}</b>{(["positiveSignals","isolatedSignals"] as const).flatMap(kind=>(p.review?.[kind]||[]).map(item=><p key={kind+item.theme} className="mt-1">{kind==="positiveSignals"?"Positivo":"Da monitorare"} · {item.theme}{item.examples?.length?" · “"+item.examples[0]+"”":""}</p>))}</div>)}
          </div>
          <p className="mt-3 text-xs font-bold text-[#50627F]">Note operative Google (modificabili) e qualità fotografica</p>

          <div className="mt-4 grid grid-cols-1 gap-x-4 gap-y-4 lg:grid-cols-2">
            {([
              ["audit-google-strengths", "Punti di forza e segnali positivi isolati"],
              ["audit-google-weaknesses", "Criticità ricorrenti"],
              ["audit-google-isolated", "Segnalazioni isolate da monitorare"],
              ["audit-google-actions", "Azioni operative dalle recensioni"],
            ] as const).map(([id, label]) => (
              <label key={id} className="flex min-w-0 flex-col text-[11px] font-black text-[#23124A]">
                <span className="mb-1.5 block min-h-[16px]">{label}</span>
                <textarea
                  value={answers[id]?.note ?? ""}
                  onChange={(event) => updateAnswer(id, { note: event.target.value })}
                  placeholder="Tema, ricorrenza, esempi concreti e fonte"
                  className="min-h-[138px] w-full resize-y rounded-xl border border-[#E0D7EC] bg-[#FBF9FF] px-3 py-2.5 text-xs font-medium leading-5 text-[#23124A] placeholder:text-slate-400"
                />
              </label>
            ))}

            <label className="flex min-w-0 flex-col text-[11px] font-black text-[#23124A]">
              <span className="mb-1.5 block min-h-[16px]">Temi e aspetti ricorrenti</span>
              <textarea
                value={answers["audit-google-keywords"]?.note ?? ""}
                onChange={(event) => updateAnswer("audit-google-keywords", { note: event.target.value })}
                placeholder="Temi positivi e negativi ricorrenti, ricorrenza ed espressioni rilevate"
                className="min-h-[190px] w-full resize-y rounded-xl border border-[#E0D7EC] bg-[#FBF9FF] px-3 py-2.5 text-xs font-medium leading-5 text-[#23124A] placeholder:text-slate-400"
              />
            </label>

            <div className="flex min-w-0 flex-col">
              <div className="mb-1.5 min-h-[16px] text-[11px] font-black text-[#23124A]">Indice fotografico frontend / 10</div>
              <div className="min-h-[190px] rounded-xl border border-[#E5DDF1] bg-[#FBF9FF] p-3">
                <div className="flex flex-wrap items-start gap-3">
                  <input
                    aria-label="Indice fotografico frontend su 10"
                    type="number"
                    min="0"
                    max="10"
                    step="0.1"
                    value={answers["audit-photo-score"]?.current || ""}
                    onChange={(event) => updateAnswer("audit-photo-score", { current: Number(event.target.value) })}
                    className="w-24 rounded-lg border border-[#E0D7EC] bg-white px-2.5 py-2 text-sm font-black text-[#23124A]"
                  />
                  {browserPilotResult?.photoAudit?.status === "sampled" && <div className="grid min-w-[280px] flex-1 grid-cols-3 gap-2 text-center text-[10px]">
                    <div className="rounded-lg bg-white p-2"><b className="block text-sm text-[#23124A]">{browserPilotResult.photoAudit.imageCount ?? 0}</b>immagini</div>
                    <div className="rounded-lg bg-white p-2"><b className="block text-sm text-[#23124A]">{browserPilotResult.photoAudit.highResolutionCount ?? 0}</b>alta ris.</div>
                    <div className="rounded-lg bg-white p-2"><b className="block text-sm text-[#23124A]">{browserPilotResult.photoAudit.altTextCount ?? 0}</b>alt utili</div>
                  </div>}
                </div>
                <textarea
                  value={answers["audit-photo-score"]?.note ?? ""}
                  onChange={(event) => updateAnswer("audit-photo-score", { note: event.target.value })}
                  placeholder="Copertura, risoluzione, metadati, gap e interventi consigliati"
                  className="mt-2.5 min-h-[118px] w-full resize-y rounded-xl border border-[#E0D7EC] bg-white px-3 py-2.5 text-xs font-medium leading-5 text-[#23124A] placeholder:text-slate-400"
                />
              </div>
            </div>
          </div>
          </div></details><p className="mt-3 text-[10px] text-[#50627F]">Il PDF salvato nella scheda Sant'Antonio fotografa l'analisi pubblicata; modifiche locali a queste note non lo rigenerano automaticamente.</p>
        </section>

        {visibleData.filter(macro=>workspaceSection!=="macroarea" || macro.id===workspaceMacroId).map((macro) => (
          <section
            key={`audit-${macro.id}`}
            data-audit-block="macro"
            className="overflow-hidden rounded-[2rem] border border-[#E5DDF1] bg-white shadow-[0_14px_40px_rgba(35,18,74,0.05)]"
          >
            <details open={workspaceSection==="macroarea"}><summary className="cursor-pointer border-b border-[#EFE9F7] bg-[#FBF9FF] px-5 py-4 font-black text-[#23124A]">Macro-area osservabile · {macro.title}</summary><div className="border-b border-[#EFE9F7] bg-[#FBF9FF] px-5 py-4">
              <p className="text-[9px] font-black uppercase tracking-[0.2em] text-[#C8A96B]">
                Macro-area osservabile
              </p>
              <h3 className="mt-1 text-lg font-black text-[#23124A]">{macro.title}</h3>
            </div>

            <div className="space-y-5 p-4 md:p-5">
              {macro.categories.map((category) => (
                <div key={`audit-${category.id}`}>
                  <div className="mb-3 flex items-center gap-3">
                    <h4 className="text-xs font-black uppercase tracking-[0.12em] text-[#50627F]">
                      {category.title}
                    </h4>
                    <span className="h-px flex-1 bg-[#EFE9F7]" />
                    <span className="text-[10px] font-black text-[#50627F]">
                      {category.items.length} controlli
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                    {category.items.map((item) => {
                      const answer = answers[item.id] ?? emptyAnswer();
                      const sources = getExternalAuditSources(item.id);
                      const activeStatus = AUDIT_STATUS_OPTIONS.find(
                        (option) => option.value === answer.auditStatus
                      );

                      return (
                        <article
                          key={`audit-${item.id}`}
                          className="rounded-2xl border border-[#E5DDF1] bg-white p-4 transition hover:border-emerald-300 hover:shadow-sm"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-[9px] font-black uppercase tracking-[0.16em] text-[#C8A96B]">
                                Riscontro esterno
                              </p>
                              <h5 className="mt-1 text-sm font-black leading-5 text-[#23124A]">
                                {item.text}
                              </h5>
                            </div>
                            <span
                              className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-black ${
                                activeStatus?.className ?? "border-slate-200 bg-slate-50 text-slate-500"
                              }`}
                            >
                              {activeStatus?.shortLabel ?? "Da verificare"}
                            </span>
                          </div>

                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {sources.map((source) => (
                              <span
                                key={`${item.id}-${source}`}
                                className="rounded-full bg-[#F3EEF9] px-2.5 py-1 text-[9px] font-black text-[#50627F]"
                              >
                                {source}
                              </span>
                            ))}
                          </div>

                          <div className="mt-3 grid grid-cols-2 gap-2">
                            {AUDIT_STATUS_OPTIONS.map((status) => {
                              const active = answer.auditStatus === status.value;
                              return (
                                <button
                                  key={`${item.id}-${status.value}`}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() => updateAuditStatus(item.id, status.value)}
                                  className={`rounded-xl border px-2.5 py-2 text-[10px] font-black transition ${
                                    active
                                      ? status.className
                                      : "border-[#E5DDF1] bg-white text-[#50627F] hover:bg-[#FBF9FF]"
                                  }`}
                                >
                                  {status.shortLabel}
                                </button>
                              );
                            })}
                          </div>

                          <label className="mt-3 block">
                            <span className="text-[9px] font-black uppercase tracking-[0.14em] text-slate-500">
                              Prova concreta: URL, pagina o nota
                            </span>
                            <textarea
                              value={answer.note}
                              onChange={(event) => updateAnswer(item.id, { note: event.target.value })}
                              placeholder="Es. pagina camere, URL Booking, screenshot, esito del test..."
                              className="mt-1.5 min-h-[64px] w-full resize-y rounded-xl border border-[#E0D7EC] bg-[#FBF9FF] px-3 py-2 text-xs font-medium leading-5 text-[#23124A] outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                            />
                          </label>
                        </article>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </details>
</section>
        ))}

        {!visibleData.length && (
          <div data-audit-block="macro" className="rounded-[2rem] border border-dashed border-[#CFC1DF] bg-white p-8 text-center text-sm font-semibold text-[#50627F]">
            Nessuna voce corrisponde ai filtri selezionati.
          </div>
        )}
      </section>
    );
  }

  function renderQuickSections(
    data: AssessmentMacro[],
    startingNumber: number,
    isDeepDive = false
  ) {
    const numberById = new Map(
      flattenItems(data).map((row, index) => [row.item.id, startingNumber + index + 1])
    );

    return data.map((macro) => (
      <section key={`${isDeepDive ? "deep" : "core"}-${macro.id}`} className="flex flex-col gap-4">
        <div className={`rounded-[1.5rem] border px-5 py-4 ${isDeepDive ? "border-[#D8C8A5] bg-[#FFFBF2]" : "border-[#E5DDF1] bg-[#FBF9FF]"}`}>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#C8A96B]">
            {isDeepDive ? "Area di approfondimento" : "Area principale"}
          </p>
          <h3 className="mt-1 text-lg font-black text-[#23124A]">{macro.title}</h3>
        </div>

        {macro.categories.map((category) => (
          <div
            key={`${isDeepDive ? "deep" : "core"}-${category.id}`}
            className="overflow-hidden rounded-[2rem] border border-[#E5DDF1] bg-white shadow-[0_18px_50px_rgba(35,18,74,0.05)]"
          >
            <div className="border-b border-[#EFE9F7] bg-[#FBF9FF] px-6 py-5">
              <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="text-[11px] font-black uppercase tracking-[0.22em] text-[#C8A96B]">
                    Reparto selezionato
                  </p>
                  <h4 className="mt-1 text-xl font-black text-[#23124A]">
                    {category.title}
                  </h4>
                </div>
                <span className="w-fit rounded-full bg-white px-3 py-1 text-xs font-black text-[#50627F] ring-1 ring-[#E5DDF1]">
                  {category.items.length} {category.items.length === 1 ? "domanda" : "domande"}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 p-4">
              {category.items.map((item) =>
                renderQuestionCard(
                  item,
                  numberById.get(item.id),
                  isDeepDive,
                  macro,
                  category
                )
              )}
            </div>
          </div>
        ))}
      </section>
    ));
  }

  // Indici separati: non attribuiamo uno zero a un questionario mai compilato.
  function structureOpportunity(structure: AnalyzedStructure, source: "frontend" | "interview"): number | null {
    const data = source === "frontend" ? EXTERNAL_WEB_AUDIT_DATA : selectAssessmentItems(new Set(structure.customQuickItemIds?.length ? structure.customQuickItemIds : savedInterviewTemplate()));
    const rows = flattenItems(data);
    const valid = rows.map(({ item }) => structure.answers?.[item.id]).filter((a): a is Answer =>
      Boolean(a && a.importance > 0 && a.fit > 0)
    );
    return valid.length ? scoreAverage(valid.map((a) => getItemScore(a))) : null;
  }

  function openStructureAnalysis(structure: AnalyzedStructure, mode: "web-audit" | "quick-hotel-bb") {
    openStructure(structure);
    setAssessmentMode(mode);
    // Entry dalla scheda archivio: il radar e il punto di ingresso, non un singolo modulo.
    setWorkspaceSection("panoramica");
    const selected = mode === "web-audit" ? EXTERNAL_WEB_AUDIT_DATA
      : selectAssessmentItems(new Set(structure.customQuickItemIds?.length ? structure.customQuickItemIds : savedInterviewTemplate()));
    if (mode === "quick-hotel-bb") {
      const ids = structure.customQuickItemIds?.length ? structure.customQuickItemIds : savedInterviewTemplate();
      setCustomQuickItemIds(ids);
      setUseCustomQuickSelection(true);
    }
    setActiveMacroId(selected[0]?.id ?? "");
  }

  // Navigazione grafica del workspace: usa le funzioni e i moduli già esistenti.
  // Nessuna nuova chiave di storage; nessuna modifica a risposte, tariffe o scansioni.
  // Il radar non crea moduli nuovi: apre le viste del software già esistente.
  const radarSectors: VeloraRadarSector[] = [
    {id:"struttura",label:"Dati struttura",short:["Dati","struttura"],description:"Anagrafica, referente e dati della scheda",color:"#94a7ff"},
    {id:"intervista",label:"Intervista completa",short:["Intervista","completa"],description:"Questionario consulenziale, tutte le macroaree",color:"#be96fa",metric:`${flattenItems(ASSESSMENT_DATA).length}`},
    {id:"personalizza",label:"Personalizza intervista",short:["Personalizza","intervista"],description:"Seleziona domande e sottogruppi, salva la scelta",color:"#d29bff"},
    {id:"rapida",label:"Analisi rapida Hotel",short:["Analisi","rapida"],description:"30 domande principali e 20 approfondimenti",color:"#b68aff"},
    {id:"audit",label:"Audit Web & Frontend",short:["Audit","frontend"],description:"Checklist pubblica delle verifiche osservabili",color:"#4edac7"},
    {id:"macroaree",label:"Macroaree osservabili",short:["Macroaree","osservabili"],description:"Secondo radar con tutte le macroaree frontend",color:"#32c8b6",metric:`${EXTERNAL_WEB_AUDIT_DATA.length} aree`},
    {id:"bookingengine",label:"Booking engine",short:["Booking","engine"],description:"Fornitore e percorso di prenotazione diretta",color:"#62c2e7"},
    {id:"commerciale",label:"Audit commerciale diretto",short:["Audit","commerciale"],description:"Leonardo, prezzi e disponibilità del sito diretto",color:"#6ea8ef"},
    {id:"scraping",label:"Scraping OTA",short:["Scraping","OTA"],description:"Configurazione, specialisti e risultati acquisiti",color:"#51bcef"},
    {id:"mappa",label:"Mappa OTA e canali",short:["Mappa","OTA"],description:"Presenza schede e controlli dei portali",color:"#57d4df"},
    {id:"piani",label:"Piani tariffari e promozioni",short:["Piani","promo"],description:"Condizioni, sconti e piani di ogni canale",color:"#e0b967"},
    {id:"contenuti",label:"Contenuti OTA",short:["Contenuti","OTA"],description:"Nomi, foto, servizi e descrizioni rilevati",color:"#99b6e9"},
    {id:"asimmetrie",label:"Prezzi e asimmetrie",short:["Prezzi","asimmetrie"],description:"Confronto diretto MASTER e Booking reference",color:"#f0a76c"},
    {id:"tariffe",label:"Tariffe puntuali",short:["Tariffe","puntuali"],description:"Preventivi rilevati e dettagli dei soggiorni",color:"#e7c17a"},
    {id:"recensioni",label:"Recensioni e fotografie",short:["Recensioni","e foto"],description:"Rating, commenti, punti di forza e foto",color:"#e18bd9"},
    {id:"kpi",label:"Riepilogo KPI dell'audit",short:["Riepilogo","KPI"],description:"Indicatori reali della compilazione, non ricavi",color:"#75c7b4"},
    {id:"criticita",label:"Criticità e opportunità",short:["Criticità","rilevate"],description:"Problemi osservabili e priorità consulenziali",color:"#f18f98"},
    {id:"report",label:"Report e output",short:["Report","e output"],description:"Report attuale, PDF, CSV e JSON",color:"#ac9cf1"}
  ];
  // Primo livello: soltanto quattro scelte. Tutti i moduli originali
  // restano nel catalogo sopra e sono raggiungibili dai livelli successivi.
  const primaryRadarSectors: VeloraRadarSector[] = [
    {id:"auditradar",label:"AUDIT",short:["AUDIT"],description:"Scanner delle verifiche web, scraping OTA, prezzi, tariffe, rating, fotografie e criticità",color:"#42d7c6"},
    {id:"kpi",label:"KPI",short:["KPI"],description:"Riepilogo dei valori realmente calcolati nella struttura",color:"#6fb6ed"},
    {id:"report",label:"REPORT",short:["REPORT"],description:"Riscontri disponibili, generazione PDF ed esportazioni esistenti",color:"#b49af8"},
    {id:"macroaree",label:"AREE",short:["AREE"],description:"Le macroaree osservabili e gli strumenti dell'intervista consulenziale",color:"#e0ad70"}
  ];
  const auditRadarIds = new Set(["audit","bookingengine","commerciale","scraping","mappa","piani","contenuti","asimmetrie","tariffe","recensioni","criticita"]);
  const auditRadarSectors = radarSectors.filter(sector=>auditRadarIds.has(sector.id));
  const radarMacroLabels = [
    ["Marketing","posizionam."],["Modulistica","consulenza"],["Licenze e","adempimenti"],
    ["Onboarding","prodotto"],["Gestione","OTA"],["Revenue","management"],
    ["Sales","office"],["Legale","privacy"],["Controllo","qualità"],["Servizi","aggiuntivi"]
  ];
  const macroRadarSectors: VeloraRadarSector[] = EXTERNAL_WEB_AUDIT_DATA.map((macro,index)=>({
    id:"macro:"+macro.id,
    label:macro.title,
    short:radarMacroLabels[index] || [macro.title.slice(0,10),macro.title.slice(10,20)],
    description:`${flattenItems([macro]).length} controlli osservabili · apri l'area completa`,
    metric:`${flattenItems([macro]).length} voci`,
    color:["#70ddc3","#85c9fa","#aa9beb","#d9aaec","#64cadd","#e4b866","#f0a98b","#ca9ce9","#a5db98","#8bcbf0"][index%10]
  }));

  function navigateVelora(section: string, macroId = "") {
    if(section==="archivio") { openStructuresHome(); return; }
    if(section==="personalizza") { openInterviewCustomizer(); return; }
    if(section==="intervista" && assessmentMode!=="full") switchAssessmentMode("full");
    if(section==="rapida" && assessmentMode!=="quick-hotel-bb") switchAssessmentMode("quick-hotel-bb");
    const auditSections=new Set(["audit","macroarea","scraping","bookingengine","commerciale","mappa","piani","contenuti","asimmetrie","tariffe","recensioni","criticita","kpi"]);
    if(auditSections.has(section) && assessmentMode!=="web-audit") switchAssessmentMode("web-audit");
    if(section==="macroarea") {setWorkspaceMacroId(macroId);setSearchTerm("");setAuditSourceFilter("Tutte le fonti");}
    setWorkspaceSection(section);
    window.requestAnimationFrame(()=>window.scrollTo({top:0,behavior:"auto"}));
  }

  if (showStructures) {
    return (
      <VeloraWorkspace
        guideEnabled={guideEnabled}
        onGuideToggle={() => setGuideEnabled(current=>!current)}
        title="Archivio strutture"
        description="Accedi alle autovalutazioni registrate, ai report esistenti e ai nuovi audit."
        status={`${structures.length} strutture in archivio`}
        navigation={[
          {id:"archivio",label:"Archivio strutture",description:"Schede e storico",active:true,onClick:()=>window.scrollTo({top:0,behavior:"smooth"})},
          {id:"nuova",label:"Nuovo audit",description:"Avvia la verifica di una struttura",onClick:()=>document.getElementById("velora-new-audit")?.scrollIntoView({behavior:"smooth",block:"start"})},
          ...(activeStructureId?[{id:"torna",label:"Torna alla scheda",description:"Apri radar struttura",onClick:()=>{setWorkspaceSection("panoramica");setShowStructures(false);}}]:[])
        ]}
      >
      <main className="velora-core velora-core--archive min-h-screen bg-[#F7F4FB] px-4 py-8 text-[#23124A] md:px-6">
        <div className="mx-auto max-w-[1300px]">
          <section className="rounded-[2rem] border border-[#E5DDF1] bg-white p-6 shadow-[0_18px_50px_rgba(35,18,74,0.06)] md:p-8">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.22em] text-[#C8A96B]">Archivio consulenziale</p>
                <h1 className="mt-2 text-3xl font-black">Strutture analizzate</h1>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-[#50627F]">
                  Questa è la home dell'audit: da qui apri volontariamente una struttura, avvii una nuova analisi o consulti i report. Rientrando in Velora tornerai sempre a questo elenco.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex cursor-pointer items-center rounded-xl bg-[#23124A] px-5 py-3 text-sm font-black text-white hover:bg-[#372368]">
                  Importa audit JSON
                  <input type="file" accept=".json,application/json" onChange={importAuditDataset} className="sr-only" />
                </label>
                {activeStructureId && <button type="button" onClick={() => { setShowStructures(false); window.scrollTo({ top: 0, behavior: "auto" }); }} className="rounded-xl border border-[#E5DDF1] bg-[#FBF9FF] px-5 py-3 text-sm font-black hover:bg-[#F3EEF9]">
                  Torna alla scheda aperta
                </button>}
              </div>
            </div>
          </section>
          <section id="velora-new-audit" className="mt-5 rounded-[2rem] border border-[#C8A96B]/50 bg-[#FFFDF7] p-6 shadow-sm md:p-7">
            <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
              <div className="max-w-3xl">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#C8A96B]">Nuovo audit automatico</p>
                <h2 className="mt-1 text-2xl font-black text-[#23124A]">Parti dal sito ufficiale</h2>
                <p className="mt-2 text-sm leading-6 text-[#50627F]">
                  Velora online invia il sito all'agente gratuito sul tuo PC. Il database Excel, quando contiene la struttura, accelera il riconoscimento ma non e' obbligatorio: per strutture esterne al database Velora ricostruisce l'identita' dal sito ufficiale e usa quei segnali per cercare e verificare le schede OTA. OTA, recensioni e prezzi futuri restano separati finche' non vengono verificati.
                </p>
              </div>
              <div data-velora-local-agent-status data-connected={localPilotToken ? "yes" : "no"} className={"rounded-full px-3 py-1.5 text-xs font-black " + (localPilotToken ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800")}>
                {localPilotToken ? "Agente locale collegato" : "Agente locale da collegare"}
              </div>
            </div>

            <div className="mt-5 grid gap-3 lg:grid-cols-6">
              <label className="lg:col-span-2">
                <span className="text-[11px] font-black text-[#23124A]">Nome struttura <span className="font-semibold text-[#718096]">(opzionale)</span></span>
                <input value={autoAuditDraft.name} onChange={(event) => setAutoAuditDraft((current) => ({ ...current, name: event.target.value }))} placeholder="Es. Hotel Aurora" className="mt-1.5 h-11 w-full rounded-xl border border-[#E0D7EC] bg-white px-3 text-sm font-semibold outline-none focus:border-[#23124A]" />
              </label>
              <label className="lg:col-span-4">
                <span className="text-[11px] font-black text-[#23124A]">Sito ufficiale *</span>
                <input value={autoAuditDraft.website} onChange={(event) => setAutoAuditDraft((current) => ({ ...current, website: event.target.value }))} placeholder="https://www.struttura.it" className="mt-1.5 h-11 w-full rounded-xl border border-[#E0D7EC] bg-white px-3 text-sm font-semibold outline-none focus:border-[#23124A]" />
              </label>
              <label className="lg:col-span-2">
                <span className="text-[11px] font-black text-[#23124A]">Citta' <span className="font-semibold text-[#718096]">(opzionale)</span></span>
                <input value={autoAuditDraft.city} onChange={(event) => setAutoAuditDraft((current) => ({ ...current, city: event.target.value }))} className="mt-1.5 h-11 w-full rounded-xl border border-[#E0D7EC] bg-white px-3 text-sm font-semibold outline-none focus:border-[#23124A]" />
              </label>
              <label>
                <span className="text-[11px] font-black text-[#23124A]">Provincia</span>
                <input value={autoAuditDraft.province} maxLength={2} onChange={(event) => setAutoAuditDraft((current) => ({ ...current, province: event.target.value.toUpperCase() }))} placeholder="LE" className="mt-1.5 h-11 w-full rounded-xl border border-[#E0D7EC] bg-white px-3 text-sm font-semibold uppercase outline-none focus:border-[#23124A]" />
              </label>
              <label>
                <span className="text-[11px] font-black text-[#23124A]">Camere / unita'</span>
                <input value={autoAuditDraft.rooms} inputMode="numeric" onChange={(event) => setAutoAuditDraft((current) => ({ ...current, rooms: event.target.value.replace(/\D/g, "").slice(0, 4) }))} placeholder="Es. 12" className="mt-1.5 h-11 w-full rounded-xl border border-[#E0D7EC] bg-white px-3 text-sm font-semibold outline-none focus:border-[#23124A]" />
              </label>
              <div className="flex items-end gap-2 lg:col-span-2">
                {!localPilotToken && <button type="button" data-velora-local-agent-connect onClick={startAndConnectLocalAgent} title="Avvia da questa pagina l’agente installato sul PC e collegalo a Velora. Al primo utilizzo conferma l’apertura del protocollo nel browser." className="h-11 rounded-xl border border-[#C8A96B] bg-white px-4 text-xs font-black text-[#23124A] hover:bg-[#FFF8E8]">Avvia / Collega agente</button>}
                <button type="button" disabled={autoAuditRunning || !autoAuditDraft.website.trim()} onClick={() => void startAutomaticAudit()} className="h-11 flex-1 rounded-xl bg-[#23124A] px-5 text-sm font-black text-white hover:bg-[#372368] disabled:cursor-not-allowed disabled:opacity-50">
                  {autoAuditRunning ? "Analisi in corso..." : "Analizza struttura"}
                </button>
              </div>
            </div>
            {(autoAuditMessage || localPilotMessage) && <p className="mt-3 rounded-xl bg-white px-4 py-3 text-xs font-semibold leading-5 text-[#50627F] ring-1 ring-[#E5DDF1]" role="status">{autoAuditMessage || localPilotMessage}</p>}
          </section>

          <div className="mt-5 flex items-center justify-between gap-3 px-1">
            <div>
              <h2 className="text-lg font-black text-[#23124A]">Archivio strutture</h2>
              <p className="mt-1 text-xs text-[#64748B]">Audit preliminare e intervista consulenziale sempre distinti.</p>
            </div>
            <span className="shrink-0 rounded-full border border-[#E5DDF1] bg-white px-3 py-1.5 text-xs font-bold text-[#50627F]">{structures.length} strutture</span>
          </div>

          <div className="mt-3 grid gap-3">
            {structures.map((structure) => {
              const frontendScore = structureOpportunity(structure, "frontend");
              const interviewScore = structureOpportunity(structure, "interview");
              return (
                <article key={structure.id} className="rounded-[1.5rem] border border-[#E5DDF1] bg-white px-5 py-5 shadow-[0_4px_18px_rgba(35,18,74,0.035)] md:px-6">
                  <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(360px,430px)] xl:items-center">
                    <div className="min-w-0">
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-[#A9874A]">Struttura analizzata</p>
                      <h3 className="mt-1.5 break-words text-lg font-black leading-snug text-[#23124A]">{structure.name}</h3>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-[#64748B]">
                        <span>{structure.city || "Città da indicare"}{structure.province ? ` (${structure.province})` : ""}</span>
                        <span>{structure.rooms || "n.d."} camere / unità</span>
                        {structure.auditedAt && <span>Audit del {new Date(`${structure.auditedAt}T12:00:00`).toLocaleDateString("it-IT")}</span>}
                      </div>
                      <div className="mt-4 grid gap-2 sm:grid-cols-2">
                        <div className="flex min-h-[76px] items-center justify-between gap-3 rounded-xl border border-[#E8E4F1] bg-[#FAF9FC] px-3.5 py-3">
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-[#23124A]">Audit frontend</p>
                            <p className="mt-1 text-[11px] text-[#64748B]">Opportunità esterne</p>
                          </div>
                          <div className="shrink-0 text-right">
                            {frontendScore === null
                              ? <span className="text-xs font-bold text-[#64748B]">Da valutare</span>
                              : <span className="text-xl font-black tabular-nums text-[#23124A]">{frontendScore}<span className="ml-0.5 text-xs font-semibold text-[#64748B]">/100</span></span>}
                          </div>
                        </div>
                        <div className="flex min-h-[76px] items-center justify-between gap-3 rounded-xl border border-[#E8E4F1] bg-[#FAF9FC] px-3.5 py-3">
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-[#23124A]">Intervista</p>
                            <p className="mt-1 text-[11px] text-[#64748B]">Opportunità consulenziali</p>
                          </div>
                          <div className="shrink-0 text-right">
                            {interviewScore === null
                              ? <span className="text-xs font-bold text-[#64748B]">Da compilare</span>
                              : <span className="text-xl font-black tabular-nums text-[#23124A]">{interviewScore}<span className="ml-0.5 text-xs font-semibold text-[#64748B]">/100</span></span>}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="min-w-0 xl:pl-3">
                      <div className="grid gap-2 sm:grid-cols-2">
                        <button type="button" onClick={() => openStructureAnalysis(structure, "web-audit")} title="Apri il radar della struttura: da qui scegli audit frontend o qualsiasi altra area" className="min-h-11 rounded-xl bg-[#23124A] px-4 py-3 text-center text-xs font-black text-white transition hover:bg-[#372368]">
                          Apri audit frontend
                        </button>
                        <button type="button" onClick={() => openStructureAnalysis(structure, "quick-hotel-bb")} title="Apri il radar della struttura: da qui scegli intervista o qualsiasi altra area" className="min-h-11 rounded-xl border border-[#C8A96B] bg-white px-4 py-3 text-center text-xs font-black text-[#23124A] transition hover:bg-[#FFF8E8]">
                          {interviewScore === null ? "Compila intervista" : "Apri intervista"}
                        </button>
                      </div>
                      <div className="mt-3 flex min-h-8 flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#F0ECF5] pt-3 text-xs font-bold text-[#50627F]">
                        {structure.reportPath && <button type="button" onClick={() => openStoredReport(structure)} className="underline-offset-4 hover:text-[#23124A] hover:underline">
                          Report PDF
                        </button>}
                        {structure.website && <a href={structure.website} target="_blank" rel="noreferrer" className="underline-offset-4 hover:text-[#23124A] hover:underline">Sito web</a>}
                        {structure.id === santantonioAudit.id && <button type="button" onClick={restoreOriginalAudit} className="underline-offset-4 hover:text-[#23124A] hover:underline">
                          Ripristina audit
                        </button>}
                        <button
                          type="button"
                          onClick={() => deleteStructure(structure)}
                          title={`Elimina ${structure.name}`}
                          aria-label={`Elimina ${structure.name}`}
                          className="ml-auto inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-transparent text-[#9E5560] transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 fill-none stroke-current" strokeWidth="1.8">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13M10 11v5m4-5v5" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          <p className="mt-5 text-xs leading-5 text-[#50627F]">Le modifiche e le nuove strutture restano salvate in questo browser. Per l&apos;audit automatico il software online usa l&apos;agente gratuito sullo stesso PC; i dati non verificabili restano marcati come tali.</p>
        </div>
      </main>
      </VeloraWorkspace>
    );
  }

  if (isCustomizingInterview) {
    const normalizedCustomizerSearch = customizerSearch.trim().toLowerCase();
    const selectedDraftSet = new Set(customQuickDraftIds);

    return (
      <VeloraWorkspace
        guideEnabled={guideEnabled}
        onGuideToggle={() => setGuideEnabled(current=>!current)}
        title="Personalizzazione intervista"
        description="Configura macroaree, sottogruppi e domande; salva con il comando esistente."
        structureName={interviewTarget?.name || ownerInfo.propertyName || ""}
        status={`${customQuickDraftIds.length} domande selezionate`}
        navigation={[
          {id:"personalizza",label:"Personalizza intervista",description:"Configurazione in corso",active:true,onClick:()=>window.scrollTo({top:0,behavior:"smooth"})},
          {id:"torna",label:"Torna senza salvare",description:"Annulla le modifiche non confermate",onClick:()=>{setIsCustomizingInterview(false);setWorkspaceSection("panoramica");}}
        ]}
      >
      <main className="velora-core velora-core--customizer min-h-screen bg-[#F7F4FB] px-4 py-5 text-[#23124A] md:px-6">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-5">
          <section className="rounded-[2rem] border border-[#E5DDF1] bg-white p-5 shadow-[0_18px_50px_rgba(35,18,74,0.07)] md:p-6">
            <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
              <div className="max-w-4xl">
                <p className="text-[11px] font-black uppercase tracking-[0.24em] text-[#C8A96B]">
                  Configuratore consulenziale
                </p>
                <h1 className="mt-2 text-3xl font-black tracking-tight text-[#23124A] md:text-4xl">
                  Personalizza intervista consulenziale
                </h1>
                <p className="mt-3 max-w-3xl text-sm leading-6 text-[#50627F]">
                  Seleziona soltanto le voci utili per la struttura che visiterai. Ogni macro-area
                  è organizzata in un box compatto per consentire una consultazione e una scelta rapide.
                </p>
                <div className="mt-4">
                  <GuideToggle
                    enabled={guideEnabled}
                    onToggle={() => setGuideEnabled((current) => !current)}
                  />
                </div>
              </div>

              <div className="grid min-w-[280px] grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[#E5DDF1] bg-[#FBF9FF] p-4">
                  <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#C8A96B]">
                    Selezionate
                  </p>
                  <p className="mt-1 text-3xl font-black text-[#23124A]">
                    {customQuickDraftIds.length}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E5DDF1] bg-white p-4">
                  <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#C8A96B]">
                    Disponibili
                  </p>
                  <p className="mt-1 text-3xl font-black text-[#23124A]">
                    {flattenItems(ASSESSMENT_DATA).length}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-5 rounded-2xl border border-[#C8A96B] bg-[#FFF9EB] p-4">
              <label htmlFor="interview-target" className="block text-xs font-black">Struttura a cui associare l'intervista *</label>
              <select id="interview-target" className="mt-2 h-12 w-full rounded-xl border bg-white px-3 text-sm font-bold" value={interviewTargetId} onChange={(event) => setInterviewTargetId(event.target.value)}>
                <option value="">Seleziona una struttura analizzata</option>
                {structures.map((item) => <option key={item.id} value={item.id}>{item.name} — {item.city || "Località non indicata"}</option>)}
              </select>
              <p className="mt-2 text-xs text-[#50627F]">Le domande costituiscono un modello generale riutilizzabile. Al salvataggio, le selezioni vengono anche associate alla struttura indicata.</p>
            </div>
            <div className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_auto_auto]">
              <label className="flex flex-col gap-2">
                <FieldLabel>Cerca voce o reparto</FieldLabel>
                <input
                  value={customizerSearch}
                  onChange={(event) => setCustomizerSearch(event.target.value)}
                  placeholder="Es. pricing, Booking, foto, qualità..."
                  className="h-11 rounded-2xl border border-[#E0D7EC] bg-[#FBF9FF] px-4 text-sm font-semibold text-[#23124A] outline-none transition placeholder:text-slate-400 focus:border-[#23124A] focus:ring-4 focus:ring-[#23124A]/10"
                />
              </label>

              <button
                type="button"
                onClick={() => setCustomQuickDraftIds(DEFAULT_CUSTOM_QUICK_ITEM_IDS)}
                className="self-end rounded-2xl border border-[#C8A96B] bg-[#FFF8E8] px-4 py-3 text-xs font-black text-[#23124A] transition hover:bg-[#F9EAC8]"
              >
                Ripristina modello 30 + 20
              </button>
              <button
                type="button"
                onClick={() => setCustomQuickDraftIds([])}
                className="self-end rounded-2xl border border-[#E5DDF1] bg-white px-4 py-3 text-xs font-black text-[#50627F] transition hover:bg-[#FBF9FF]"
              >
                Deseleziona tutto
              </button>
            </div>
          </section>

          <div className="flex flex-col gap-3">
            {ASSESSMENT_DATA.map((macro) => {
              const macroItemIds = flattenItems([macro]).map((row) => row.item.id);
              const selectedInMacro = macroItemIds.filter((id) => selectedDraftSet.has(id)).length;
              const allMacroSelected =
                macroItemIds.length > 0 && selectedInMacro === macroItemIds.length;
              const visibleCategories = macro.categories
                .map((category) => ({
                  ...category,
                  items: category.items.filter((item) => {
                    if (!normalizedCustomizerSearch) return true;
                    return `${macro.title} ${category.title} ${item.text}`
                      .toLowerCase()
                      .includes(normalizedCustomizerSearch);
                  }),
                }))
                .filter((category) => category.items.length > 0);

              if (!visibleCategories.length && !generalMacroQuestion(macro).text.toLowerCase().includes(normalizedCustomizerSearch)) return null;

              return (
                <section
                  key={`customizer-${macro.id}`}
                  className="overflow-hidden rounded-[1.75rem] border border-[#E5DDF1] bg-white shadow-[0_12px_34px_rgba(35,18,74,0.045)]"
                >
                  <div className="flex flex-col gap-2 border-b border-[#EFE9F7] bg-[#FBF9FF] px-4 py-3 md:flex-row md:items-center md:justify-between">
                    <div>
                      <p className="text-[9px] font-black uppercase tracking-[0.2em] text-[#C8A96B]">
                        Macro-area
                      </p>
                      <h2 className="mt-0.5 text-sm font-black text-[#23124A] md:text-base">
                        {macro.title}
                      </h2>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="rounded-full bg-white px-3 py-1.5 text-[11px] font-black text-[#50627F] ring-1 ring-[#E5DDF1]">
                        {selectedInMacro}/{macroItemIds.length} selezionate
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleCustomMacro(macro)}
                        className="rounded-xl border border-[#C8A96B]/60 bg-white px-3 py-1.5 text-[10px] font-black text-[#23124A] transition hover:bg-[#FFF8E8]"
                      >
                        {allMacroSelected ? "Deseleziona area" : "Seleziona area"}
                      </button>
                    </div>
                  </div>
                  <div className="px-4 pt-3">
                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#C8A96B] bg-[#FFF9EB] p-3">
                      <input type="checkbox" className="mt-1 accent-[#23124A]"
                        checked={selectedDraftSet.has(GENERAL_MACRO_PREFIX + macro.id)}
                        onChange={() => toggleCustomQuestion(GENERAL_MACRO_PREFIX + macro.id)} />
                      <span>
                        <span className="block text-xs font-black text-[#23124A]">Domanda generale dell'intera macro-area</span>
                        <span className="mt-1 block text-xs leading-5 text-[#50627F]">{generalMacroQuestion(macro).text}</span>
                        <span className="block text-[10px] text-[#50627F]">Una sola domanda, selezionabile indipendentemente dalle singole voci.</span>
                      </span>
                    </label>
                  </div>


                  <div className="space-y-3 p-3 md:p-4">
                    {visibleCategories.map((category) => (
                      <div key={`customizer-${category.id}`}>
                        <div className="mb-1.5 flex items-center gap-3">
                          <label className="flex cursor-pointer items-center gap-2 rounded-md bg-[#FFF9EB] px-2 py-1" title={generalCategoryQuestion(category).text}>
  <input type="checkbox" checked={selectedDraftSet.has(GENERAL_CATEGORY_PREFIX+category.id)} onChange={() => toggleCustomQuestion(GENERAL_CATEGORY_PREFIX+category.id)} className="accent-[#23124A]" />
  <span className="text-[10px] font-black uppercase tracking-[0.1em] text-[#50627F]">{category.title}</span>
  <span className="text-[9px] text-[#94703B]">Domanda generale</span>
</label>
                          <span className="h-px flex-1 bg-[#EFE9F7]" />
                        </div>
                        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6">
                          {category.items.map((item) => {
                            const selected = selectedDraftSet.has(item.id);
                            return (
                              <label
                                key={`customizer-${item.id}`}
                                data-guide={guideEnabled ? getGuideText(macro, category, item) : undefined}
                                className={`flex min-h-[42px] items-start gap-2 rounded-lg border px-2.5 py-2 transition ${
                                  guideEnabled ? "cursor-help" : "cursor-pointer"
                                } ${
                                  selected
                                    ? "border-[#C8A96B] bg-[#FFF8E8] shadow-sm"
                                    : "border-[#E8E2F0] bg-white hover:border-[#CFC1DF] hover:bg-[#FBF9FF]"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={selected}
                                  onChange={() => toggleCustomQuestion(item.id)}
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-[#CFC1DF] accent-[#23124A]"
                                />
                                <span
                                  className={`text-[11px] font-semibold leading-[1.25] text-[#23124A] ${
                                    guideEnabled
                                      ? "underline decoration-emerald-500/70 decoration-dotted underline-offset-2"
                                      : ""
                                  }`}
                                >
                                  {item.text}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>

          <section className="sticky bottom-4 z-20 rounded-[1.5rem] border border-[#D8C8A5] bg-white/95 p-4 shadow-[0_18px_55px_rgba(35,18,74,0.16)] backdrop-blur md:px-5">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-sm font-black text-[#23124A]">
                  {customQuickDraftIds.length} domande formeranno la nuova Analisi rapida
                </p>
                <p className="mt-1 text-xs font-semibold text-[#50627F]">
                  Il modello generale viene salvato e associato alla struttura selezionata, senza cancellare le risposte precedenti.
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {setIsCustomizingInterview(false);setWorkspaceSection("panoramica");}}
                  className="rounded-xl border border-[#E5DDF1] bg-white px-5 py-3 text-sm font-black text-[#50627F] transition hover:bg-[#FBF9FF]"
                >
                  Annulla
                </button>
                <button
                  type="button"
                  onClick={confirmCustomInterview}
                  className="rounded-xl bg-[#23124A] px-6 py-3 text-sm font-black text-white shadow-sm transition hover:bg-[#2F1A63]"
                >
                  Salva modifiche e apri intervista
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>
      </VeloraWorkspace>
    );
  }


  return (
    <VeloraWorkspace
        guideEnabled={guideEnabled}
        onGuideToggle={() => setGuideEnabled(current=>!current)}
      title="Autovalutazione struttura ricettiva"
      description="Intervista consulenziale, analisi rapida e scraping OTA in un unico percorso operativo."
      structureName={ownerInfo.propertyName || activeAuditData.name}
      status={localPilotRunning?"Scraping in corso":localPilotToken?"Agente locale collegato":"Modalità consulenziale"}
      navigation={[
        {id:"archivio",label:"Archivio strutture",description:"Schede, salvataggi e storico",onClick:()=>navigateVelora("archivio")},
        {id:"panoramica",label:"Panoramica",description:"Radar principale · 4 sezioni",active:workspaceSection==="panoramica" || workspaceSection==="kpi",onClick:()=>navigateVelora("panoramica")},
        {id:"struttura",label:"Dati struttura",description:"Anagrafica e referente",active:workspaceSection==="struttura",onClick:()=>navigateVelora("struttura")},
        {id:"intervista",label:"Intervista completa",description:"Tutte le domande e macroaree",active:workspaceSection==="intervista",onClick:()=>navigateVelora("intervista")},
        {id:"personalizza",label:"Personalizza intervista",description:"Scelta e salvataggio domande",onClick:()=>navigateVelora("personalizza")},
        {id:"rapida",label:"Analisi rapida Hotel",description:"Percorso breve e approfondimenti",active:workspaceSection==="rapida",onClick:()=>navigateVelora("rapida")},
        {id:"audit",label:"Audit e scraping",description:"Radar delle verifiche e agenti",active:["auditradar","audit","bookingengine","commerciale","scraping","mappa","piani","contenuti","asimmetrie","tariffe","recensioni","criticita"].includes(workspaceSection),onClick:()=>navigateVelora("auditradar")},
        {id:"scraping",label:"Scraping OTA",description:"Agenti, tariffe e verifiche",active:["scraping","commerciale","asimmetrie","tariffe"].includes(workspaceSection),onClick:()=>navigateVelora("scraping")},
        {id:"report",label:"Report e output",description:"PDF, CSV e JSON attuali",active:workspaceSection==="report",onClick:()=>navigateVelora("report")}
      ]}
    >
    {(workspaceSection==="panoramica" || workspaceSection==="macroaree" || workspaceSection==="auditradar") ? (
      <div className="velora-radar-hierarchy">
        {workspaceSection==="macroaree" && (
          <nav className="velora-radar-hierarchy__shortcuts" aria-label="Strumenti dell'intervista consulenziale">
            <span>STRUMENTI CONSULENZIALI</span>
            <button type="button" onClick={()=>navigateVelora("struttura")}>Dati struttura</button>
            <button type="button" onClick={()=>navigateVelora("intervista")}>Intervista completa</button>
            <button type="button" onClick={()=>navigateVelora("personalizza")}>Personalizza intervista</button>
            <button type="button" onClick={()=>navigateVelora("rapida")}>Analisi rapida Hotel</button>
          </nav>
        )}
        <VeloraRadar
          key={workspaceSection}
          mode={workspaceSection==="macroaree"?"macro":workspaceSection==="auditradar"?"audit":"main"}
          title={workspaceSection==="macroaree"
            ?"Radar delle macroaree osservabili"
            :workspaceSection==="auditradar"
              ?"Radar Audit · controlli e scraping"
              :"Radar Velora · 4 aree principali"}
          description={workspaceSection==="macroaree"
            ?"Seleziona una delle 10 macroaree per aprire i controlli registrati. In alto trovi intervista, personalizzazione e analisi rapida."
            :workspaceSection==="auditradar"
              ?"Scegli la verifica da consultare: sito diretto, booking engine, OTA, tariffe, recensioni, fotografie e criticità."
              :"Seleziona AUDIT, KPI, REPORT o AREE. I contenuti operativi rimangono nelle rispettive sezioni."}
          structureName={ownerInfo.propertyName || activeAuditData.name}
          sectors={workspaceSection==="macroaree"?macroRadarSectors:workspaceSection==="auditradar"?auditRadarSectors:primaryRadarSectors}
          metrics={workspaceSection==="macroaree"
            ? [{label:"Macroaree osservabili",value:String(EXTERNAL_WEB_AUDIT_DATA.length)},
               {label:"Controlli della checklist",value:String(flattenItems(EXTERNAL_WEB_AUDIT_DATA).length)}]
            :workspaceSection==="auditradar"
              ? [{label:"Moduli dell'audit",value:String(auditRadarSectors.length)},
                 {label:"Tariffe registrate",value:String(rateQuotes.length)}]
              : []}
          onSelect={(id)=>{
            if(id.startsWith("macro:")) navigateVelora("macroarea",id.slice(6));
            else navigateVelora(id);
          }}
          onBack={workspaceSection==="macroaree" || workspaceSection==="auditradar"?()=>navigateVelora("panoramica"):undefined}
        />
      </div>
    ) : (
    <main data-velora-view={workspaceSection} className="velora-core velora-core--assessment min-h-screen bg-[#F7F4FB] px-6 py-6 text-[#23124A]">
      <div className="mx-auto flex max-w-[1500px] flex-col gap-6">
        <div className="velora-area-head">
          <div>
            <p>VELORA / MODULO OPERATIVO</p>
            <h2>{workspaceSection==="macroarea"
              ? EXTERNAL_WEB_AUDIT_DATA.find(macro=>macro.id===workspaceMacroId)?.title || "Macroarea osservabile"
              : radarSectors.find(sector=>sector.id===workspaceSection)?.label || "Autovalutazione"}</h2>
            <span>{workspaceSection==="macroarea"
              ? "Controlli osservabili e riscontri della macroarea selezionata"
              : radarSectors.find(sector=>sector.id===workspaceSection)?.description || "Dati e strumenti già registrati in Velora"}</span>
          </div>
          <div className="velora-area-head__actions">
            {workspaceSection==="macroarea" && <button type="button" onClick={()=>navigateVelora("macroaree")}>← Tutte le macroaree</button>}
            {["audit","bookingengine","commerciale","scraping","mappa","piani","contenuti","asimmetrie","tariffe","recensioni","criticita"].includes(workspaceSection) &&
              <button type="button" onClick={()=>navigateVelora("auditradar")}>← Radar Audit</button>}
            {workspaceSection==="scraping" && <button type="button" onClick={()=>navigateVelora("tariffe")}>€ Vedi tariffe OTA</button>}
            {workspaceSection==="tariffe" && <button type="button" onClick={()=>navigateVelora("scraping")}>◉ Torna agli agenti</button>}
            <button type="button" onClick={()=>navigateVelora("panoramica")}>◎ Radar principale</button>
          </div>
        </div>
        <section id="velora-overview" className="flex flex-col gap-3 rounded-[1.5rem] border border-[#E5DDF1] bg-white px-5 py-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#C8A96B]">Archivio consulenziale</p>
            <p className="mt-1 text-sm font-bold text-[#23124A]">
              {activeStructureId ? `Scheda aperta: ${ownerInfo.propertyName || "struttura senza nome"}` : `${structures.length} strutture in archivio`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {activeStructureId && <button type="button"
              onClick={()=>document.getElementById("velora-structure-profile")?.scrollIntoView({behavior:"smooth",block:"start"})}
              className="rounded-xl border border-[#C8A96B] bg-[#FFF9EC] px-4 py-2 text-xs font-black text-[#23124A]">
              Modifica anagrafica struttura
            </button>}
            {activeStructureId && structures.find((item) => item.id === activeStructureId)?.reportPath && (
              <button type="button" onClick={() => openStoredReport(structures.find((item) => item.id === activeStructureId)!)} className="rounded-xl border border-[#C8A96B] bg-[#FFF8E8] px-5 py-3 text-sm font-black hover:bg-[#FFF1CF]">
                Apri report PDF originale
              </button>
            )}
            <button type="button" onClick={openStructuresHome} className="rounded-xl bg-[#23124A] px-5 py-3 text-sm font-black text-white hover:bg-[#372368]">
              Strutture analizzate
            </button>
          </div>
        </section>
        <section id="velora-analysis-modes" className="rounded-[2rem] border border-[#E5DDF1] bg-white p-5 shadow-[0_18px_50px_rgba(35,18,74,0.06)]">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <p className="text-[11px] font-black uppercase tracking-[0.22em] text-[#C8A96B]">
                Formato di analisi
              </p>
              <h2 className="mt-1 text-xl font-black text-[#23124A]">
                Scegli il livello di approfondimento
              </h2>
              <p className="mt-1 text-sm text-[#50627F]">
                Le risposte restano collegate: puoi passare da un formato all’altro senza perdere dati.
              </p>
              <div className="mt-3">
                <GuideToggle
                  enabled={guideEnabled}
                  onToggle={() => setGuideEnabled((current) => !current)}
                />
              </div>
            </div>

            <div className="grid w-full grid-cols-1 gap-3 md:grid-cols-2 xl:w-auto xl:min-w-[1180px] xl:grid-cols-4">
              <button
                type="button"
                aria-pressed={assessmentMode === "full"}
                onClick={() => switchAssessmentMode("full")}
                className={`rounded-2xl border px-5 py-4 text-left transition ${
                  assessmentMode === "full"
                    ? "border-[#23124A] bg-[#23124A] text-white shadow-sm"
                    : "border-[#E5DDF1] bg-[#FBF9FF] text-[#23124A] hover:bg-[#F3EEF9]"
                }`}
              >
                <span className="block text-sm font-black">Analisi completa</span>
                <span className={`mt-1 block text-xs font-semibold ${assessmentMode === "full" ? "text-white/75" : "text-[#50627F]"}`}>
                  Tutte le {flattenItems(ASSESSMENT_DATA).length} voci disponibili
                </span>
              </button>

              <button
                type="button"
                aria-pressed={assessmentMode === "web-audit"}
                onClick={() => switchAssessmentMode("web-audit")}
                className={`rounded-2xl border px-5 py-4 text-left transition ${
                  assessmentMode === "web-audit"
                    ? "border-emerald-500 bg-emerald-50 text-[#23124A] shadow-sm ring-2 ring-emerald-500/20"
                    : "border-emerald-200 bg-white text-[#23124A] hover:bg-emerald-50"
                }`}
              >
                <span className="flex items-center justify-between gap-3 text-sm font-black">
                  Audit Web &amp; Frontend
                  <span className="rounded-full bg-emerald-500 px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] text-white">
                    {flattenItems(EXTERNAL_WEB_AUDIT_DATA).length}
                  </span>
                </span>
                <span className="mt-1 block text-xs font-semibold text-[#50627F]">
                  Checklist autonoma su prove pubbliche
                </span>
              </button>

              <button
                type="button"
                aria-pressed={assessmentMode === "quick-hotel-bb"}
                onClick={() => switchAssessmentMode("quick-hotel-bb")}
                className={`rounded-2xl border px-5 py-4 text-left transition ${
                  assessmentMode === "quick-hotel-bb"
                    ? "border-[#C8A96B] bg-[#FFF8E8] text-[#23124A] shadow-sm ring-2 ring-[#C8A96B]/20"
                    : "border-[#C8A96B]/40 bg-white text-[#23124A] hover:bg-[#FFF8E8]"
                }`}
              >
                <span className="flex items-center justify-between gap-3 text-sm font-black">
                  Analisi rapida Hotel / B&amp;B
                  <span className="rounded-full bg-[#C8A96B] px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] text-[#23124A]">
                    {useCustomQuickSelection ? customQuickItemIds.length : "30 + 20"}
                  </span>
                </span>
                <span className="mt-1 block text-xs font-semibold text-[#50627F]">
                  {useCustomQuickSelection
                    ? `${customQuickItemIds.length} domande scelte dal consulente`
                    : "30 principali, più 20 approfondimenti opzionali"}
                </span>
              </button>

              <button
                type="button"
                onClick={openInterviewCustomizer}
                className={`rounded-2xl border px-5 py-4 text-left transition ${
                  useCustomQuickSelection
                    ? "border-[#23124A] bg-[#F3EEF9] text-[#23124A] shadow-sm ring-2 ring-[#23124A]/10"
                    : "border-[#E5DDF1] bg-white text-[#23124A] hover:bg-[#FBF9FF]"
                }`}
              >
                <span className="flex items-center justify-between gap-3 text-sm font-black">
                  Personalizza intervista
                  <span className="rounded-full bg-[#23124A] px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] text-white">
                    Configura
                  </span>
                </span>
                <span className="mt-1 block text-xs font-semibold text-[#50627F]">
                  Scegli le voci adatte alla singola consulenza
                </span>
              </button>
            </div>
          </div>

          {isQuickHotelBb && (
            <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-[#E8D8B3] bg-[#FFFBF2] p-4 md:flex-row md:items-center md:justify-between">
              <p className="text-sm font-semibold text-[#50627F]">
                {useCustomQuickSelection
                  ? `Modello personalizzato attivo: ${customQuickItemIds.length} domande selezionate.`
                  : "Esporta il modello completo: 30 domande principali e 20 approfondimenti opzionali."}
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                {useCustomQuickSelection && (
                  <button
                    type="button"
                    onClick={restorePresetQuickInterview}
                    className="rounded-xl border border-[#C8A96B]/60 bg-white px-4 py-2.5 text-xs font-black text-[#23124A] transition hover:bg-[#FFF8E8]"
                  >
                    Torna al modello 30 + 20
                  </button>
                )}
                <button
                  type="button"
                  onClick={generateQuickTemplatePdf}
                  className="rounded-xl bg-[#23124A] px-4 py-2.5 text-xs font-black text-white transition hover:bg-[#2F1A63]"
                >
                  Esporta modello PDF
                </button>
                <button
                  type="button"
                  onClick={exportQuickTemplateCsv}
                  className="rounded-xl border border-[#C8A96B]/60 bg-white px-4 py-2.5 text-xs font-black text-[#23124A] transition hover:bg-[#FFF8E8]"
                >
                  Esporta modello CSV
                </button>
              </div>
            </div>
          )}
        </section>

        <section id="velora-kpi-summary" className="overflow-hidden rounded-[2rem] border border-[#E5DDF1] bg-white shadow-[0_18px_50px_rgba(35,18,74,0.08)]">
          <div className="border-b border-[#EFE9F7] bg-gradient-to-r from-white via-[#FBF8FF] to-[#F3EEF9] px-6 py-6">
            <div className="flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
              <div className="max-w-4xl">
                <p className="text-[12px] font-black uppercase tracking-[0.28em] text-[#C8A96B]">
                  Velora Consulting
                </p>
                <h1 className="mt-3 text-4xl font-black tracking-tight text-[#23124A]">
                  {isWebAudit
                    ? "Audit Web & Frontend struttura ricettiva"
                    : isQuickHotelBb
                    ? useCustomQuickSelection
                      ? "Analisi rapida personalizzata"
                      : "Analisi rapida Hotel / B&B"
                    : "Autovalutazione struttura ricettiva"}
                </h1>
                <p className="mt-3 max-w-3xl text-sm leading-7 text-[#50627F]">
                  {isWebAudit
                    ? "Checklist di elementi verificabili autonomamente su sito, booking engine, OTA, Google, recensioni, social e test di contatto. Ogni valutazione deve essere accompagnata da un riscontro concreto."
                    : isQuickHotelBb
                    ? useCustomQuickSelection
                      ? `Percorso consulenziale dinamico con ${customQuickItemIds.length} domande selezionate per questa specifica intervista.`
                      : `Percorso guidato con 30 domande principali${showQuickDeepDive ? " e 20 approfondimenti aperti" : ""}, focalizzato su posizionamento, revenue, vendita, gestione delegata e qualità del servizio.`
                    : "Questionario diagnostico per capire i bisogni reali della struttura, le aree scoperte e dove Velora può generare valore concreto prima di proporre un intervento consulenziale o operativo."}
                </p>
              </div>

              <div
                className={`min-w-[260px] rounded-[1.5rem] border px-5 py-4 shadow-sm ${globalLabel.className}`}
              >
                <p className="text-[11px] font-black uppercase tracking-[0.18em]">
                  {isWebAudit ? "Indice criticità esterna" : "Indice opportunità"}
                </p>
                <div className="mt-2 flex items-end gap-2">
                  <span className="text-5xl font-black leading-none">{globalScore}</span>
                  <span className="pb-1 text-sm font-black">/100</span>
                </div>
                <p className="mt-2 text-sm font-bold">{globalLabel.label}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 p-6 md:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-[1.5rem] border border-[#E5DDF1] bg-[#FBF9FF] p-5">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-[#C8A96B]">
                Compilazione
              </p>
              <p className="mt-2 text-3xl font-black text-[#23124A]">{progressPct}%</p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#E8E0F2]">
                <div
                  className="h-full rounded-full bg-[#23124A]"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <p className="mt-2 text-xs font-semibold text-[#50627F]">
                {answeredCount} su {allRows.length} {isWebAudit ? "riscontri verificati" : "voci operative"}
              </p>
            </div>

            <div className="rounded-[1.5rem] border border-[#E5DDF1] bg-white p-5">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-[#C8A96B]">
                Macro-aree
              </p>
              <p className="mt-2 text-3xl font-black text-[#23124A]">
                {assessmentData.length}
              </p>
              <p className="mt-2 text-xs font-semibold text-[#50627F]">
                {isWebAudit
                  ? "aree con evidenze osservabili"
                  : isQuickHotelBb
                    ? "settori essenziali selezionati"
                    : "mappa completa dei bisogni"}
              </p>
            </div>

            <div className="rounded-[1.5rem] border border-[#E5DDF1] bg-white p-5">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-[#C8A96B]">
                Priorità alte
              </p>
              <p className="mt-2 text-3xl font-black text-[#23124A]">
                {topOpportunities.filter((row) => row.score >= 70).length}
              </p>
              <p className="mt-2 text-xs font-semibold text-[#50627F]">
                {isWebAudit ? "criticità pubbliche rilevate" : "prime aree da valutare"}
              </p>
            </div>

            <div className="flex flex-col justify-center gap-2 rounded-[1.5rem] border border-[#E5DDF1] bg-white p-5">
              <button
                type="button"
                onClick={generatePrintableReport}
                className="rounded-2xl bg-[#23124A] px-4 py-3 text-sm font-black text-white shadow-sm transition hover:bg-[#2F1A63]"
              >
                {isWebAudit ? "Genera report consulenziale frontend" : "Genera report PDF"}
              </button>

              <button
                type="button"
                onClick={exportJson}
                className="rounded-2xl border border-[#23124A]/20 bg-white px-4 py-3 text-sm font-black text-[#23124A] transition hover:bg-slate-50"
              >
                Esporta JSON
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={exportCsv}
                  className="rounded-2xl border border-[#E5DDF1] bg-[#FBF9FF] px-4 py-3 text-sm font-black text-[#23124A] transition hover:bg-[#F3EEF9]"
                >
                  CSV
                </button>
                <button
                  type="button"
                  onClick={resetAssessment}
                  className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-black text-red-700 transition hover:bg-red-100"
                >
                  Azzera
                </button>
              </div>
            </div>
          </div>
        </section>

        <section id="velora-structure-profile" className="scroll-mt-8 rounded-[2rem] border border-[#E5DDF1] bg-white p-6 shadow-[0_18px_50px_rgba(35,18,74,0.06)]">
          <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-[12px] font-black uppercase tracking-[0.28em] text-[#C8A96B]">
                Profilo preliminare
              </p>
              <h2 className="mt-2 text-2xl font-black text-[#23124A]">
                Dati struttura e referente
              </h2>
            </div>
            <p className="max-w-xl text-sm leading-6 text-[#50627F]">
              Questi dati servono a contestualizzare la diagnosi e saranno utili per report,
              sintesi consulenziale e futuro collegamento con Floppy.
            </p>
          </div>
          <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
            Nome operativo trasmesso agli agenti: <b>{activeAuditData.name}</b>.
            Le correzioni sono salvate automaticamente nella struttura aperta, senza cambiarne l'ID e senza cancellare i prezzi.
            Un risultato già acquisito con il vecchio nome conserva il proprio stato di validazione; per convalidarlo serve una nuova verifica dell'identità.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {[
              ["propertyName", "Nome struttura", "Es. Hotel Riviera"],
              ["ownerName", "Proprietario / referente", "Nome e cognome"],
              ["consultantName", "Consulente", "Nome e cognome del consulente"],
              ["location", "Località", "Città / zona"],
              ["city", "Città", "Es. Alberobello"],
              ["province", "Provincia", "Es. BA"],
              ["propertyType", "Tipologia", "Hotel, B&B, appartamenti..."],
              ["rooms", "Camere / unità", "Es. 18 camere"],
              ["channels", "Canali attivi", "Booking, Airbnb, sito..."],
              ["objective", "Obiettivo principale", "Es. più margine, più direct..."],
            ].map(([key, label, placeholder]) => (
              <label key={key} className="flex flex-col gap-2">
                <FieldLabel>{label}</FieldLabel>
                <input
                  value={ownerInfo[key as keyof OwnerInfo]}
                  onChange={(event) =>
                    updateOwnerInfo(key as keyof OwnerInfo, event.target.value)
                  }
                  placeholder={placeholder}
                  className="h-12 rounded-2xl border border-[#E0D7EC] bg-white px-4 text-sm font-semibold text-[#23124A] outline-none transition placeholder:text-slate-400 focus:border-[#23124A] focus:ring-4 focus:ring-[#23124A]/10"
                />
              </label>
            ))}
          </div>
        </section>

        <div id="velora-assessment-content" className="velora-workspace-anchor">
        {isWebAudit ? (
          renderExternalWebAudit()
        ) : isQuickHotelBb ? (
          <section className="flex flex-col gap-6">
            {useCustomQuickSelection ? (
              <>
                <div className="rounded-[2rem] border border-[#D8C8A5] bg-[#FFFBF2] p-6 shadow-[0_18px_50px_rgba(35,18,74,0.06)]">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="max-w-4xl">
                      <p className="text-[12px] font-black uppercase tracking-[0.28em] text-[#C8A96B]">
                        Percorso consulenziale personalizzato
                      </p>
                      <h2 className="mt-2 text-2xl font-black text-[#23124A]">
                        {customQuickItemIds.length} domande selezionate per questa intervista
                      </h2>
                      <p className="mt-2 text-sm leading-7 text-[#50627F]">
                        Le domande sono ordinate per macro-area e reparto. Puoi modificare la
                        selezione in qualsiasi momento senza perdere le risposte già compilate.
                      </p>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <button
                        type="button"
                        onClick={openInterviewCustomizer}
                        className="rounded-2xl bg-[#23124A] px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-[#2F1A63]"
                      >
                        Modifica selezione
                      </button>
                      <span className="flex items-center justify-center rounded-full bg-[#C8A96B] px-4 py-2 text-xs font-black uppercase tracking-[0.14em] text-[#23124A]">
                        {assessmentData.length} macro-aree
                      </span>
                    </div>
                  </div>
                </div>

                {renderQuickSections(customQuickData, 0)}
              </>
            ) : (
              <>
            <div className="rounded-[2rem] border border-[#E5DDF1] bg-white p-6 shadow-[0_18px_50px_rgba(35,18,74,0.06)]">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="max-w-4xl">
                  <p className="text-[12px] font-black uppercase tracking-[0.28em] text-[#C8A96B]">
                    Percorso guidato senza sidebar
                  </p>
                  <h2 className="mt-2 text-2xl font-black text-[#23124A]">
                    30 domande principali già selezionate
                  </h2>
                  <p className="mt-2 text-sm leading-7 text-[#50627F]">
                    Tutte le domande sono mostrate qui in sequenza. La selezione privilegia
                    posizionamento, vendita diretta, distribuzione, revenue, controllo del
                    gestore e qualità del servizio; la burocrazia è limitata alla verifica CIN/CIR.
                  </p>
                </div>
                <span className="w-fit rounded-full bg-[#23124A] px-4 py-2 text-xs font-black uppercase tracking-[0.14em] text-white">
                  Parte 1 · 30 domande
                </span>
              </div>
            </div>

            {renderQuickSections(QUICK_HOTEL_BB_CORE_DATA, 0)}

            <div className="rounded-[2rem] border border-[#D8C8A5] bg-[#FFFBF2] p-6 shadow-[0_18px_50px_rgba(35,18,74,0.05)]">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="max-w-3xl">
                  <p className="text-[11px] font-black uppercase tracking-[0.22em] text-[#C8A96B]">
                    Secondo livello opzionale
                  </p>
                  <h2 className="mt-1 text-xl font-black text-[#23124A]">
                    Vuoi approfondire la diagnosi?
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-[#50627F]">
                    Apri altre 20 domande mirate su forecast, margini, pricing competitivo,
                    standard del brand, SLA del gestore e opportunità commerciali.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowQuickDeepDive((current) => !current)}
                  className="rounded-2xl bg-[#C8A96B] px-5 py-4 text-sm font-black text-[#23124A] shadow-sm transition hover:bg-[#D5B97F]"
                >
                  {showQuickDeepDive
                    ? "Nascondi le 20 domande di approfondimento"
                    : "Apri altre 20 domande di approfondimento"}
                </button>
              </div>
            </div>

            {showQuickDeepDive && (
              <div className="flex flex-col gap-6">
                <div className="rounded-[2rem] border border-[#D8C8A5] bg-white p-6">
                  <p className="text-[12px] font-black uppercase tracking-[0.28em] text-[#C8A96B]">
                    Parte 2
                  </p>
                  <h2 className="mt-2 text-2xl font-black text-[#23124A]">
                    20 domande di approfondimento
                  </h2>
                  <p className="mt-2 text-sm leading-7 text-[#50627F]">
                    Questo secondo livello completa l’analisi senza modificare le risposte già date.
                  </p>
                </div>
                {renderQuickSections(QUICK_HOTEL_BB_DEEP_DIVE_DATA, 30, true)}
              </div>
            )}
              </>
            )}
          </section>
        ) : (
        <section className="grid grid-cols-1 gap-6 xl:grid-cols-[360px_1fr]">
          <aside data-velora-macro-sidebar className="h-fit rounded-[2rem] border border-[#E5DDF1] bg-white p-5 shadow-[0_18px_50px_rgba(35,18,74,0.06)] xl:sticky xl:top-6">
            <div>
              <p className="text-[12px] font-black uppercase tracking-[0.28em] text-[#C8A96B]">
                Navigazione
              </p>
              <h2 className="mt-2 text-xl font-black text-[#23124A]">Macro-aree</h2>
            </div>

            <div className="mt-4 flex flex-col gap-3">
              <label className="flex flex-col gap-2">
                <FieldLabel>Cerca voce</FieldLabel>
                <input
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Es. pricing, OTA, pulizie..."
                  className="h-11 rounded-2xl border border-[#E0D7EC] bg-[#FBF9FF] px-4 text-sm font-semibold text-[#23124A] outline-none transition placeholder:text-slate-400 focus:border-[#23124A] focus:ring-4 focus:ring-[#23124A]/10"
                />
              </label>

              <label className="flex items-center gap-3 rounded-2xl border border-[#E5DDF1] bg-[#FBF9FF] px-4 py-3 text-sm font-bold text-[#50627F]">
                <input
                  type="checkbox"
                  checked={showOnlyPriority}
                  onChange={(event) => setShowOnlyPriority(event.target.checked)}
                  className="h-4 w-4 rounded border-[#E0D7EC]"
                />
                Mostra solo priorità medie/alte
              </label>
            </div>

            <div data-velora-macro-list className="mt-5 flex max-h-[62vh] flex-col gap-2 overflow-y-auto pr-1">
              {macroScores.map((macro) => {
                const label = getScoreLabel(macro.score);
                const active = macro.id === activeMacroId;

                return (
                  <button
                    key={macro.id}
                    type="button"
                    data-velora-macro-option
                    onClick={() => setActiveMacroId(macro.id)}
                    className={`rounded-2xl border p-4 text-left transition ${
                      active
                        ? "border-[#23124A] bg-[#23124A] text-white shadow-sm"
                        : "border-[#E5DDF1] bg-white text-[#23124A] hover:bg-[#FBF9FF]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span data-velora-macro-title className="text-sm font-black leading-5">{macro.title}</span>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-black ring-1 ${
                          active
                            ? "bg-white/15 text-white ring-white/20"
                            : label.pillClassName
                        }`}
                      >
                        {macro.score}
                      </span>
                    </div>
                    <p
                      data-velora-macro-progress
                      className={`mt-2 text-xs font-semibold ${
                        active ? "text-white/75" : "text-[#50627F]"
                      }`}
                    >
                      {macro.answeredItems}/{macro.totalItems} compilate
                    </p>
                  </button>
                );
              })}
            </div>
          </aside>

          <section className="flex min-w-0 flex-col gap-5">
            <div className="rounded-[2rem] border border-[#E5DDF1] bg-white p-6 shadow-[0_18px_50px_rgba(35,18,74,0.06)]">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <p className="text-[12px] font-black uppercase tracking-[0.28em] text-[#C8A96B]">
                    Area attiva
                  </p>
                  <h2 className="mt-2 text-2xl font-black text-[#23124A]">
                    {activeMacro?.title}
                  </h2>
                  <p className="mt-2 max-w-3xl text-sm leading-7 text-[#50627F]">
                    Valuta ogni voce su tre dimensioni: importanza per la struttura,
                    livello attuale di presidio e fit Velora. Il punteggio cresce quando
                    una voce è importante, poco presidiata e adatta al nostro intervento.
                  </p>
                </div>

                <div className="rounded-2xl border border-[#E5DDF1] bg-[#FBF9FF] px-5 py-4">
                  <p className="text-[11px] font-black uppercase tracking-[0.18em] text-[#C8A96B]">
                    Score area
                  </p>
                  <p className="mt-1 text-3xl font-black text-[#23124A]">
                    {activeMacroScore?.score ?? 0}
                  </p>
                </div>
              </div>
            </div>

            {activeMacro?.categories.map((category) => {
              const normalizedSearch = searchTerm.trim().toLowerCase();

              const visibleItems = category.items.filter((item) => {
                const score = getItemScore(answers[item.id]);
                const matchesPriority = !showOnlyPriority || score >= 40;
                const matchesSearch =
                  !normalizedSearch ||
                  item.text.toLowerCase().includes(normalizedSearch) ||
                  category.title.toLowerCase().includes(normalizedSearch) ||
                  activeMacro.title.toLowerCase().includes(normalizedSearch);

                return matchesPriority && matchesSearch;
              });

              if (!visibleItems.length) return null;

              return (
                <div
                  key={category.id}
                  className="overflow-hidden rounded-[2rem] border border-[#E5DDF1] bg-white shadow-[0_18px_50px_rgba(35,18,74,0.05)]"
                >
                  <div className="border-b border-[#EFE9F7] bg-[#FBF9FF] px-6 py-5">
                    <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                      <div>
                        <p className="text-[11px] font-black uppercase tracking-[0.22em] text-[#C8A96B]">
                          Sottosezione
                        </p>
                        <h3 className="mt-1 text-xl font-black text-[#23124A]">
                          {category.title}
                        </h3>
                      </div>
                      <span className="w-fit rounded-full bg-white px-3 py-1 text-xs font-black text-[#50627F] ring-1 ring-[#E5DDF1]">
                        {visibleItems.length} voci
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 p-4">
                    {visibleItems.map((item) => {
                      const answer = answers[item.id] ?? emptyAnswer();
                      const score = getItemScore(answer);
                      const label = getScoreLabel(score);

                      return (
                        <article
                          key={item.id}
                          className="rounded-[1.5rem] border border-[#E5DDF1] bg-white p-5 transition hover:border-[#D4C7E6] hover:shadow-[0_14px_34px_rgba(35,18,74,0.06)]"
                        >
                          <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                            <div className="min-w-0">
                              <p className="text-[11px] font-black uppercase tracking-[0.18em] text-[#C8A96B]">
                                Voce consulenziale
                              </p>
                              <h4
                                data-guide={guideEnabled ? getGuideText(activeMacro, category, item) : undefined}
                                className={`mt-1 text-base font-black leading-6 text-[#23124A] ${
                                  guideEnabled
                                    ? "cursor-help underline decoration-emerald-500/70 decoration-dotted underline-offset-4"
                                    : ""
                                }`}
                              >
                                {item.text}
                              </h4>
                            </div>

                            <div
                              data-velora-priority={label.shortLabel.toLowerCase()}
              className={`flex w-fit shrink-0 items-center gap-3 rounded-2xl border px-4 py-3 ${label.className}`}
                            >
                              <span className="text-2xl font-black leading-none">{score}</span>
                              <span className="text-xs font-black uppercase tracking-[0.12em]">
                                {label.shortLabel}
                              </span>
                            </div>
                          </div>

                          <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
                            <label className="flex min-w-0 flex-col gap-2">
                              <FieldLabel>Importanza</FieldLabel>
                              <select
                                value={answer.importance}
                                onChange={(event) =>
                                  updateAnswer(item.id, {
                                    importance: Number(event.target.value),
                                  })
                                }
                                className="h-12 w-full rounded-2xl border border-[#E0D7EC] bg-[#FBF9FF] px-4 text-sm font-bold text-[#23124A] outline-none transition focus:border-[#23124A] focus:ring-4 focus:ring-[#23124A]/10"
                              >
                                {scoreOptions.map((option) => (
                                  <option key={option.value} value={option.value}>
                                    {option.label}
                                  </option>
                                ))}
                              </select>
                            </label>

                            <label className="flex min-w-0 flex-col gap-2">
                              <FieldLabel>Stato attuale</FieldLabel>
                              <select
                                value={answer.current}
                                onChange={(event) =>
                                  updateAnswer(item.id, { current: Number(event.target.value) })
                                }
                                className="h-12 w-full rounded-2xl border border-[#E0D7EC] bg-[#FBF9FF] px-4 text-sm font-bold text-[#23124A] outline-none transition focus:border-[#23124A] focus:ring-4 focus:ring-[#23124A]/10"
                              >
                                {currentOptions.map((option) => (
                                  <option key={option.value} value={option.value}>
                                    {option.label}
                                  </option>
                                ))}
                              </select>
                            </label>

                            <label className="flex min-w-0 flex-col gap-2">
                              <FieldLabel>Fit Velora</FieldLabel>
                              <select
                                value={answer.fit}
                                onChange={(event) =>
                                  updateAnswer(item.id, { fit: Number(event.target.value) })
                                }
                                className="h-12 w-full rounded-2xl border border-[#E0D7EC] bg-[#FBF9FF] px-4 text-sm font-bold text-[#23124A] outline-none transition focus:border-[#23124A] focus:ring-4 focus:ring-[#23124A]/10"
                              >
                                {scoreOptions.map((option) => (
                                  <option key={option.value} value={option.value}>
                                    {option.label}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>

                          <label className="mt-4 flex flex-col gap-2">
                            <FieldLabel>Note, criticità, evidenze</FieldLabel>
                            <textarea
                              value={answer.note}
                              onChange={(event) =>
                                updateAnswer(item.id, { note: event.target.value })
                              }
                              placeholder="Scrivi qui ciò che emerge dal colloquio: problemi reali, evidenze, rischi, margini di miglioramento o motivi per cui Velora può/non può portare valore..."
                              className="min-h-[96px] w-full resize-y rounded-2xl border border-[#E0D7EC] bg-white px-4 py-3 text-sm font-medium leading-6 text-[#23124A] outline-none transition placeholder:text-slate-400 focus:border-[#23124A] focus:ring-4 focus:ring-[#23124A]/10"
                            />
                          </label>
                        </article>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </section>
        </section>
        )}
        </div>

        <section id="velora-opportunities" className="rounded-[2rem] border border-[#E5DDF1] bg-white p-6 shadow-[0_18px_50px_rgba(35,18,74,0.06)]">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-[12px] font-black uppercase tracking-[0.28em] text-[#C8A96B]">
                Output consulenziale
              </p>
              <h2 className="mt-2 text-2xl font-black text-[#23124A]">
                {isWebAudit ? "Criticità visibili dall’esterno" : "Prime opportunità consulenziali"}
              </h2>
              <p className="mt-2 text-sm leading-6 text-[#50627F]">
                {isWebAudit
                  ? "Le voci non trovate o solo parzialmente riscontrate indicano i primi punti da approfondire con la struttura o correggere sui canali pubblici."
                  : "Le voci con punteggio più alto indicano dove Velora può generare più valore o dove serve una valutazione più approfondita."}
              </p>
            </div>

            <span className="w-fit rounded-full bg-[#FBF9FF] px-4 py-2 text-xs font-black uppercase tracking-[0.14em] text-[#50627F] ring-1 ring-[#E5DDF1]">
              Top 12
            </span>
          </div>

          <div className="mt-6 overflow-hidden rounded-3xl border border-[#E5DDF1]">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-[#FBF9FF] text-[11px] uppercase tracking-[0.16em] text-[#50627F]">
                <tr>
                  <th className="px-4 py-4 font-black">Area</th>
                  <th className="px-4 py-4 font-black">Categoria</th>
                  <th className="px-4 py-4 font-black">Voce</th>
                  <th className="px-4 py-4 text-right font-black">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9F7] bg-white">
                {topOpportunities.length ? (
                  topOpportunities.map((row) => {
                    const label = getScoreLabel(row.score);

                    return (
                      <tr key={row.item.id} className="align-top">
                        <td className="px-4 py-4 font-black text-[#23124A]">
                          {row.macro.title}
                        </td>
                        <td className="px-4 py-4 font-semibold text-[#50627F]">
                          {row.category.title}
                        </td>
                        <td className="px-4 py-4 font-semibold text-[#50627F]">
                          {row.item.text}
                        </td>
                        <td className="px-4 py-4 text-right">
                          <span
                            data-velora-score-badge={label.shortLabel.toLowerCase()}
                            title={label.label}
                            aria-label={`${row.score} punti, ${label.label}`}
                            className={`inline-flex min-w-12 justify-center rounded-full px-3 py-1 text-sm font-black ring-1 ${label.pillClassName}`}
                          >
                            {row.score}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-8 text-center text-sm font-semibold text-[#50627F]"
                    >
                      {isWebAudit
                        ? "Verifica almeno alcune voci per evidenziare le criticità esterne."
                        : "Compila almeno alcune voci per generare le priorità."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {workspaceSection==="report" && (
          <section className="velora-report-preview" aria-label="Riepilogo dei dati presenti nel report">
            <div className="velora-report-preview__heading">
              <div>
                <p>REPORT / DATI DISPONIBILI</p>
                <h2>Quadro riepilogativo della struttura</h2>
                <span>Informazioni già registrate nelle diverse aree di Velora. Il modello PDF definitivo verrà ottimizzato successivamente.</span>
              </div>
              {activeStructureId && structures.find(item=>item.id===activeStructureId)?.reportPath && (
                <button type="button"
                  onClick={()=>openStoredReport(structures.find(item=>item.id===activeStructureId)!)}
                  className="velora-report-preview__stored">Apri PDF archiviato</button>
              )}
            </div>
            <div className="velora-report-preview__grid">
              <div>
                <span>Struttura esaminata</span>
                <strong>{ownerInfo.propertyName || activeAuditData.name}</strong>
              </div>
              <div>
                <span>Riscontri frontend registrati</span>
                <strong>{flattenItems(EXTERNAL_WEB_AUDIT_DATA).filter(({item})=>{
                  const answer=answers[item.id];
                  return Boolean(answer && answer.importance>0 && answer.fit>0);
                }).length} / {flattenItems(EXTERNAL_WEB_AUDIT_DATA).length}</strong>
              </div>
              <div>
                <span>Risposte intervista registrate</span>
                <strong>{flattenItems(ASSESSMENT_DATA).filter(({item})=>{
                  const answer=answers[item.id];
                  return Boolean(answer && answer.importance>0 && answer.fit>0);
                }).length} / {flattenItems(ASSESSMENT_DATA).length}</strong>
              </div>
              <div>
                <span>Tariffe memorizzate</span>
                <strong>{rateQuotes.length}</strong>
              </div>
              <div>
                <span>Osservazioni OTA disponibili</span>
                <strong>{browserPilotResult?.propertyId===activeAuditData.id
                  ? browserPilotResult.observations.length
                  : 0}</strong>
              </div>
            </div>
            <p className="velora-report-preview__note">Il generatore PDF sottostante è quello già presente in Velora e usa la modalità di valutazione corrente. Il report unico di tutte le sezioni verrà progettato a parte, senza modificare gli archivi.</p>
          </section>
        )}

        <section id="velora-report-actions" className="rounded-[2rem] border border-[#E5DDF1] bg-white p-6 shadow-[0_18px_50px_rgba(35,18,74,0.06)]">
          <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
            <div className="max-w-3xl">
              <p className="text-[12px] font-black uppercase tracking-[0.28em] text-[#C8A96B]">
                Azioni finali standalone
              </p>
              <h2 className="mt-2 text-2xl font-black text-[#23124A]">
                Esporta, salva o azzera l’autovalutazione
              </h2>
              <p className="mt-2 text-sm leading-6 text-[#50627F]">
                Questa versione è indipendente dal gestionale Velora: puoi generare il report
                PDF, esportare i dati in CSV per Excel, salvare il file JSON tecnico oppure
                azzerare la compilazione e iniziare una nuova diagnosi.
              </p>
            </div>

            <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 xl:w-auto xl:min-w-[560px]">
              <button
                type="button"
                onClick={generatePrintableReport}
                className="rounded-2xl bg-[#23124A] px-5 py-4 text-sm font-black text-white shadow-sm transition hover:bg-[#2F1A63]"
              >
                {isWebAudit ? "Genera report consulenziale frontend" : "Genera report PDF"}
              </button>

              <button
                type="button"
                onClick={exportCsv}
                className="rounded-2xl border border-[#23124A]/20 bg-[#FBF9FF] px-5 py-4 text-sm font-black text-[#23124A] transition hover:bg-[#F3EEF9]"
              >
                Esporta CSV
              </button>

              <button
                type="button"
                onClick={exportJson}
                className="rounded-2xl border border-[#C8A96B]/50 bg-[#FFF8E8] px-5 py-4 text-sm font-black text-[#23124A] transition hover:bg-[#F7EBC9]"
              >
                Esporta JSON
              </button>

              <button
                type="button"
                onClick={resetAssessment}
                className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-black text-red-700 transition hover:bg-red-100"
              >
                Azzera modulo
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
    )}
    </VeloraWorkspace>
  );
}
