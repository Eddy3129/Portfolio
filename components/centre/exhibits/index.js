// Every built maquette, by the start of its project's title, with the scale it stands at on the turntable.
// Works not listed here stand draped in the hall.
import { briefOf } from "@/lib/centre/briefs";
import SnapSolveStreet from "./SnapSolveStreet";
import GiveProtocolMill from "./GiveProtocolMill";
import MyTaxMateLine from "./MyTaxMateLine";
import VouchieVault from "./VouchieVault";
import FinIntelFloor from "./FinIntelFloor";
import CareerOSCore from "./CareerOSCore";
import EmergencyDispatch from "./EmergencyDispatch";

export const MODELS = [
  ["SnapSolve", SnapSolveStreet, 0.84],
  ["MyTaxMate", MyTaxMateLine, 0.84],
  ["Give Protocol", GiveProtocolMill, 0.84],
  ["Vouchie", VouchieVault, 0.84],
  ["FinIntel", FinIntelFloor, 0.84],
  ["CareerOS", CareerOSCore, 0.84],
  ["Emergency Intelligence", EmergencyDispatch, 0.84],
];
export const modelOf = (title = "") => MODELS.find(([p]) => title.startsWith(p));

// Who each work was made with or for, from the project's own CMS text (empty when there isn't one)
export const ENTITIES = [
  ["SnapSolve", "Make It Challenge Hackathon"],
  ["MyTaxMate", "Alibaba Cloud AI Hackathon"],
  ["Give Protocol", "BGA Incubation Program"],
  ["Vouchie", "Farcaster · Base"],
  ["FinIntel", "AmBank HackLab 2.0"],
  ["CareerOS", "Talentbank Hackathon"],
  ["Emergency Intelligence", "NVIDIA DGX Spark Hackathon"],
];
export const entityOf = (title = "") => ENTITIES.find(([p]) => title.startsWith(p))?.[1] ?? "";
// the short name a label carries: its brief's, or the title up to its first colon, dash or bracket
export const shortName = (title = "") => briefOf(title)?.title ?? title.split(/\s[-–]\s|[:(]/)[0].trim();
