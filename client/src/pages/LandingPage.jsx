import LandingNavbar from '../components/landing/LandingNavbar';
import HeroSection from '../components/landing/HeroSection';
import FeaturesSection from '../components/landing/FeaturesSection';
import HowItWorksSection from '../components/landing/HowItWorksSection';
import ProductPreviewSection from '../components/landing/ProductPreviewSection';
import BenefitsSection from '../components/landing/BenefitsSection';
import FinalCtaSection from '../components/landing/FinalCtaSection';
import LandingFooter from '../components/landing/LandingFooter';

const LandingPage = ({ user }) => {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-cyan-950 selection:text-cyan-300">
      {/* Sticky Navigation Bar */}
      <LandingNavbar user={user} />

      <main>
        {/* Hero Section with Product Preview Composition */}
        <HeroSection user={user} />

        {/* 4 Feature Cards */}
        <FeaturesSection user={user} />

        {/* 3-Step Process (Timeline) */}
        <HowItWorksSection />

        {/* Interactive Mock Dashboard Preview */}
        <ProductPreviewSection />

        {/* Key Benefits */}
        <BenefitsSection />

        {/* Final Conversion CTA */}
        <FinalCtaSection user={user} />
      </main>

      {/* Footer */}
      <LandingFooter />
    </div>
  );
};

export default LandingPage;
