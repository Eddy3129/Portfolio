// Every built maquette, by the start of its project's title, with the scale it stands at on the turntable.
// Works not listed here stand draped in the hall.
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
