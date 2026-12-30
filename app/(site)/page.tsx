import type { Metadata } from "next";
import { CMSRoute } from "@/components/cms/CMSRoute";
import { cmsMetadata } from "@/lib/cms/metadata";
import JsonLd from "@/components/JsonLd";
import ApproachSection from "@/components/home/ApproachSection";
import BlogInsights from "@/components/home/BlogInsights";
import DoctorSpotlight from "@/components/home/DoctorSpotlight";
import Faq from "@/components/home/Faq";
import Hero from "@/components/home/Hero";
import PotsAssessmentPopup from "@/components/home/PotsAssessmentPopup";
import ProcessSteps from "@/components/home/ProcessSteps";
import ServicesSection from "@/components/home/ServicesSection";
import SpecialtiesSection from "@/components/home/SpecialtiesSection";
import Testimonials from "@/components/home/Testimonials";
import TikTokSection from "@/components/home/TikTokSection";
import WellnessProducts from "@/components/home/WellnessProducts";
import WhyChooseUs from "@/components/home/WhyChooseUs";
import { buildMetadata, getPageContent } from "@/lib/content";
import { getDisplayedGoogleReviews, withGoogleReviewsSchema } from "@/lib/google-reviews";
import { withUnifiedMedicalClinic } from "@/lib/organization-jsonld";

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  return cmsMetadata("/", () => buildMetadata("home"));
}

export default async function Home() {
  const page = getPageContent("home");
  const googleReviews = await getDisplayedGoogleReviews();

  return (
    <CMSRoute path="/">
      <>
        {page && (
          <JsonLd
            blocks={withUnifiedMedicalClinic(withGoogleReviewsSchema(page.jsonLd, googleReviews))}
          />
        )}

        <PotsAssessmentPopup />

        <Hero />
        <ApproachSection />
        <ServicesSection />
        <SpecialtiesSection />
        <ProcessSteps />
        <DoctorSpotlight />
        <WhyChooseUs />
        <WellnessProducts />
        <BlogInsights />
        <TikTokSection />
        <Faq />
        <Testimonials
          items={googleReviews.reviews}
          rating={googleReviews.meta.rating}
          reviewCount={googleReviews.meta.reviewCount}
          reviewsUrl={googleReviews.meta.reviewsUrl}
        />
      </>
    </CMSRoute>
  );
}
