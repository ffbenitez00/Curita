import { useEffect } from 'react';
import { useLocation } from 'react-router';

import { Audiences } from '@/components/landing/Audiences';
import { Features } from '@/components/landing/Features';
import { FinalCta } from '@/components/landing/FinalCta';
import { Hero } from '@/components/landing/Hero';
import { HowItWorks } from '@/components/landing/HowItWorks';

function Home() {
  const { hash } = useLocation();

  useEffect(() => {
    if (!hash) {
      return;
    }
    const target = document.getElementById(hash.slice(1));
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [hash]);

  return (
    <>
      <Hero />
      <Features />
      <Audiences />
      <HowItWorks />
      <FinalCta />
    </>
  );
}

export default Home;
