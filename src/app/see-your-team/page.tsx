import type { Metadata } from "next";
import MarketingPage from "@/components/marketing/MarketingPage";
import SeeYourTeam from "@/components/see-your-team/SeeYourTeam";

const TITLE = "How much revenue is slipping through your sales team?";
const DESCRIPTION =
  "Six quick questions about how your sales team sells. See what a slipping rep could be putting at risk, what PraiseLoop would look for, and a 14-day coaching plan. No email needed for your results.";

export const metadata: Metadata = {
  title: `${TITLE} · PraiseLoop`,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: "Six quick questions, an estimate of what's at risk, and what PraiseLoop would look for in your team.",
    siteName: "PraiseLoop",
    type: "website",
  },
};

export default function SeeYourTeamPage() {
  return (
    <MarketingPage cta={null}>
      <SeeYourTeam />
    </MarketingPage>
  );
}
