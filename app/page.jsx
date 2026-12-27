import Lobby from "../components/home/Lobby";
import { getProjects } from "@/lib/actions";

export const revalidate = 3600; // Cache for 1 hour

export default async function Home() {
  const projects = await getProjects().catch(() => []);
  return <Lobby projects={projects} />;
}
