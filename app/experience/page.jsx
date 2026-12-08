import Cinema from "../../components/experience/Cinema";
import { getExperiences } from "@/lib/actions";

export const revalidate = 3600; // Cache for 1 hour

export default async function ExperiencePage() {
  const experiences = await getExperiences();
  return <Cinema experiences={experiences} />;
}
