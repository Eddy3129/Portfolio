// Each work in three short lines, for a visitor with a minute: the problem, what was built, and what came of it.
// Every line is condensed from the project's own CMS text; `result` is left out where that text claims none.
export const BRIEFS = [
  { title: "SnapSolve", slug: "snapsolve", problem: "City repairs have no open way to be reported and ranked.", built: "On-chain petitions that neighbours back with a stake.", result: "Top 10, Make It Challenge Hackathon, and a $100 grant" },
  { title: "MyTaxMate", slug: "mytaxmate", problem: "It is hard to tell which receipts count for Malaysian tax relief.", built: "An app that scans receipts, finds the reliefs and answers questions." },
  { title: "Give Protocol", slug: "give-protocol", problem: "Backing a cause usually means giving up your capital.", built: "Stake assets, donate the yield, keep the principal.", result: "2nd in the Morph Buildathon Consumer Track, and a $3k BGA grant" },
  { title: "Vouchie", slug: "vouchie", problem: "Personal goals are easy to drop when nothing is at stake.", built: "Lock USDC on a goal. Friends verify it, contracts settle it.", result: "Live on Base, built for Farcaster" },
  { title: "FinIntel", slug: "finintel", problem: "Analysts watch news, filings and announcements by hand.", built: "AI agents that analyse market news and filings, with traceable citations.", result: "2nd Runner-Up, AmBank HackLab 2.0" },
  { title: "CareerOS", slug: "careeros", problem: "Candidates need the right role; employers need to keep them.", built: "One profile that drives matching, career paths and retention." },
  { title: "Emergency Intelligence", slug: "emergency-intelligence", problem: "Calls, ambulance routes and hospital readiness sit apart.", built: "One live view to prioritise calls and speed up dispatch.", result: "Top 10 finalist, DGX Spark Hackathon" },
];
export const briefOf = (title = "") => BRIEFS.find((b) => title.startsWith(b.title));
// the collection as it is hung: in the order the works were made. Plinths, links and page all count from this
export const hang = (projects) => [...projects].sort((a, b) => new Date(a.date) - new Date(b.date));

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
export const pageOf = (name) => { const slug = briefOf(name)?.slug; return slug ? `/projects?work=${slug}` : "/projects"; };
export const shortName = (title = "") => briefOf(title)?.title ?? title.split(/\s[-–]\s|[:(]/)[0].trim();
