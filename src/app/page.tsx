import type { Metadata } from "next";

import { Coverage } from "@/components/home/coverage";
import { Faq } from "@/components/home/faq";
import { FinalCta } from "@/components/home/final-cta";
import { Hero } from "@/components/home/hero";
import { HeroEstimateSection } from "@/components/home/hero-estimate-section";
import { MovingShowcase } from "@/components/home/moving-showcase";
import { Process } from "@/components/home/process";
import { ServicesOverview } from "@/components/home/services-overview";
import { Testimonials } from "@/components/home/testimonials";
import { WhyChoose } from "@/components/home/why-choose";
import { siteConfig } from "@/config/site";
import { faqs } from "@/content/faqs";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: `${siteConfig.name} | ${siteConfig.tagline}`,
  description: siteConfig.description,
  path: "/",
});

const baseUrl = siteConfig.url.replace(/\/$/, "");

/** Structured data limited to facts the business has actually supplied. */
const websiteSchema = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: siteConfig.name,
  alternateName: siteConfig.shortName,
  url: `${baseUrl}/`,
};

const organisationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: siteConfig.legalName,
  url: baseUrl,
  logo: {
    "@type": "ImageObject",
    url: `${baseUrl}/icons/icon-512x512.png`,
    width: 512,
    height: 512,
  },
  description: siteConfig.description,
};

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: {
      "@type": "Answer",
      text: item.answer,
    },
  })),
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organisationSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <Hero />
      <HeroEstimateSection />
      <ServicesOverview />
      <MovingShowcase />
      <WhyChoose />
      <Process />
      <Testimonials />
      <Coverage />
      <Faq />
      <FinalCta />
    </>
  );
}
