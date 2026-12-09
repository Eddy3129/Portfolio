import FrontDesk from "@/components/contact/FrontDesk";

// the phone keyboard resizes the page instead of covering it, so the letter's bottom sheet stays above it
export const viewport = { interactiveWidget: "resizes-content" };

export default function ContactPage() {
  return <FrontDesk />;
}
