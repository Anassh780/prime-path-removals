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
import {
  hasAddress,
  hasEmail,
  hasHours,
  hasPhone,
  siteConfig,
} from "@/config/site";
import { faqs } from "@/content/faqs";
import { services } from "@/content/services";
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

const movingCompanySchema = {
  "@context": "https://schema.org",
  "@type": "MovingCompany",
  name: siteConfig.legalName,
  url: `${baseUrl}/`,
  logo: {
    "@type": "ImageObject",
    url: `${baseUrl}/icons/icon-512x512.png`,
    width: 512,
    height: 512,
  },
  description: siteConfig.description,
  ...(hasPhone ? { telephone: siteConfig.contact.phone } : {}),
  ...(hasEmail ? { email: siteConfig.contact.email } : {}),
  ...(hasAddress ? { address: siteConfig.contact.address } : {}),
  ...(hasHours ? { openingHours: siteConfig.contact.hours } : {}),
  hasOfferCatalog: {
    "@type": "OfferCatalog",
    name: "Removal and moving services",
    itemListElement: services.map((service) => ({
      "@type": "Offer",
      itemOffered: {
        "@type": "Service",
        name: service.title,
        description: service.summary,
        url: `${baseUrl}/services/${service.slug}`,
      },
    })),
  },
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
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(movingCompanySchema),
        }}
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
