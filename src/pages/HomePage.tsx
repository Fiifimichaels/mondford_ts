import React from 'react'
import HeroSection from '../components/HeroSection'
import SEO from '../components/SEO'

const StatsSection = React.lazy(() => import('../components/StatsSection'))
const FeaturesSection = React.lazy(() => import('../components/FeaturesSection'))
const TravelSimplified = React.lazy(() => import('../components/TravelSimplified'))
const ServicesSummary = React.lazy(() => import('../components/ServicesSummary'))
const TerminalsSummary = React.lazy(() => import('../components/TerminalsSummary'))
const ContactSummary = React.lazy(() => import('../components/ContactSummary'))
const OrgsSummary = React.lazy(() => import('../components/OrgsSummary'))
const CTASection = React.lazy(() => import('../components/CTASection'))

function HomePage() {
  return (
    <>
      <SEO title="Book Bus Tickets Online in Ghana" description="Book intercity bus tickets, send parcels, and hire coaches across Ghana. Serving Accra, Kumasi, Takoradi, Tamale, Cape Coast &amp; 15+ cities. Free WiFi, AC, 24/7 support." path="/" />
      <HeroSection />
      <React.Suspense fallback={null}>
        <StatsSection />
        <ServicesSummary />
        <FeaturesSection />
        <TravelSimplified />
        <TerminalsSummary />
        <OrgsSummary />
        <ContactSummary />
        <CTASection />
      </React.Suspense>
    </>
  )
}

export default HomePage
