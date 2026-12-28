// How a line is read aloud, where that isn't how it is written: marks, versions and initials. Only the recordings use
// this (scripts/voice.mjs); what is on the screen stays as it was written.
const SAID = [
  [/UEC \(A-Level Equivalent\) Earned/, "U.E.C., A-Level equivalent: earned"], [/5 A1, 2 A2, and 2 B3/, "five A ones, two A twos, and two B threes"],
  [/SPM \(O-Level Equivalent\) Achieved/, "S.P.M., O-Level equivalent: achieved"], [/5 A\+, 3 A, and 2 A-/, "five A pluses, three As, and two A minuses"],
  [/80-member/, "eighty-member"], [/3\.86/, "three point eight six"], [/University \((\w+)\)/g, "University, $1,"], [/OnTrack!/, "OnTrack"],
  [/Laravel \(PHP\), Vue\.js, and MySQL/, "Laravel, Vue J.S., and My S.Q.L."], [/ \((CEX|BGA)\)/g, ""], [/Web3/g, "Web three"], [/42KL/g, "Forty-two K.L."],
  [/NGOs/g, "N.G.O.s"], [/MVP/g, "M.V.P."], [/Season 2/g, "Season two"], [/TOKEN2049/g, "Token twenty forty-nine"], [/BGAwards/g, "B.G. Awards"], [/UNDP/g, "U.N.D.P."],
  [/2nd Runner-Up/g, "second runner-up"], [/2\.0/g, "two point oh"], [/Statement 1/g, "Statement one"], [/ETL/g, "E.T.L."], [/LLM/g, "L.L.M."],
  [/As a FDE/, "As an F.D.E."], [/SOTA/g, "state-of-the-art"], [/PLCs and IPCs/, "P.L.C.s and I.P.C.s"], [/\bAI\b/g, "A.I."], [/CGPA/g, "C.G.P.A."], [/ - /g, ", "],
  [/weiqi/g, "way-chee"], [/SnapSolve/g, "Snap Solve"], [/MyTaxMate/g, "My Tax Mate"], [/FinIntel/g, "Fin Intel"], [/CareerOS/g, "Career O.S."], [/USDC/g, "U.S.D.C."],
  [/,\./g, "."], [/\.\.(?=\s|$)/g, "."], // last: a stop after initials needs no second
];
export const spoken = (line) => SAID.reduce((s, [from, to]) => s.replace(from, to), line);
