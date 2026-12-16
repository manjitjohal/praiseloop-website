import type { Metadata } from "next";
import MarketingPage from "@/components/marketing/MarketingPage";
import SeeYourTeam from "@/components/see-your-team/SeeYourTeam";

/**
 * The paid-ad landing page: the /see-your-team tool with nothing to wander off
 * to (logo-only header, legal-only footer, no demo link during the questions).
 * Not in the sitemap and not indexed, so it doesn't compete with
 * /see-your-team in search. Ad links can preset `?c=AED` and `?ind=recruitment`
 * (or software, property, automotive).
 */

const TITLE = "How much revenue is slipping through your sales team?";

export const metadata: Metadata = {
  title: `${TITLE} · PraiseLoop`,
  description: "Six quick questions. An estimate of what underperformance could be costing you, and how to address it. 60 seconds, no email needed.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/see-your-team" },
  openGraph: {
    title: TITLE,
    description: "Six quick questions, an estimate of what's at risk, and what PraiseLoop would look for in your team.",
    siteName: "PraiseLoop",
    type: "website",
  },
};

export default function RevenueCheckPage() {
  return (
    <MarketingPage cta={null} campaign>
      <SeeYourTeam campaign />
    </MarketingPage>
  );
}
