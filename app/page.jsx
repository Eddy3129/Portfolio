import Lobby from "../components/home/Lobby";
import Ride from "../components/home/Ride";
import { getProjects } from "@/lib/actions";

export const revalidate = 3600; // Cache for 1 hour

export default async function Home() {
  const projects = await getProjects().catch(() => []);
  return (
    <>
      <Ride />
      <Lobby projects={projects} />
    </>
  );
}
