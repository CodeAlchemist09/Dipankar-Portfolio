import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AnimatePresence, MotionConfig, motion, useScroll, useSpring } from "framer-motion";
import Lenis from "lenis";

import { ContentProvider } from "./hooks/useFirestoreContent";
import { Preloader } from "./components/Preloader";
import { Cursor } from "./components/Cursor";
import { Nav } from "./components/Nav";
import { Hero } from "./components/Hero";
import { Marquee } from "./components/Marquee";
import { Profile } from "./components/Profile";
import { Experience } from "./components/Experience";
import { CaseStudies } from "./components/CaseStudies";
import { Artifacts } from "./components/Artifacts";
import { Skills } from "./components/Skills";
import { Education } from "./components/Education";
import { Certifications } from "./components/Certifications";
import { Awards } from "./components/Awards";
import { Contact } from "./components/Contact";
import { usePageViewTracker, useSectionViews } from "./hooks/useAnalytics";
import { useSpotlight } from "./hooks/useSpotlight";
import { SceneBoundary } from "./components/three/SceneBoundary";

const Backdrop = lazy(() => import("./components/three/Backdrop"));
const AdminApp = lazy(() => import("./components/admin/AdminApp").then((m) => ({ default: m.AdminApp })));

function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 });
  return (
    <motion.div
      aria-hidden="true"
      className="fixed inset-x-0 top-0 z-[81] h-0.5 origin-left bg-gradient-to-r from-gold2 via-gold to-cool"
      style={{ scaleX }}
    />
  );
}

function Portfolio() {
  const [loading, setLoading] = useState(true);

  usePageViewTracker();
  useSectionViews(!loading);
  useSpotlight();

  /* Lenis smooth scrolling */
  useEffect(() => {
    const lenis = new Lenis({ lerp: 0.095, smoothWheel: true });
    (window as unknown as { __lenis?: Lenis }).__lenis = lenis;
    let raf = requestAnimationFrame(function loop(time) {
      lenis.raf(time);
      raf = requestAnimationFrame(loop);
    });
    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
    };
  }, []);

  /* lock scroll while preloading */
  useEffect(() => {
    document.documentElement.style.overflow = loading ? "hidden" : "";
    const lenis = (window as unknown as { __lenis?: Lenis }).__lenis;
    if (loading) lenis?.stop();
    else lenis?.start();
  }, [loading]);

  const finish = useCallback(() => setLoading(false), []);

  return (
    <MotionConfig reducedMotion="user">
    <div className="grain min-h-screen bg-ink text-cream">
      <SceneBoundary>
        <Suspense fallback={null}>
          <Backdrop ready={!loading} />
        </Suspense>
      </SceneBoundary>
      <ScrollProgress />
      <Cursor />
      <AnimatePresence>{loading && <Preloader onFinish={finish} />}</AnimatePresence>

      <Nav />
      <main className="relative z-10">
        <Hero ready={!loading} />
        <Marquee />
        <Profile />
        <Experience />
        <CaseStudies />
        <Artifacts />
        <Skills />
        <Education />
        <Certifications />
        <Awards />
        <Contact />
      </main>
    </div>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <ContentProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/admin/*" element={<Suspense fallback={<div className="min-h-screen bg-ink" />}><AdminApp /></Suspense>} />
          <Route path="*" element={<Portfolio />} />
        </Routes>
      </BrowserRouter>
    </ContentProvider>
  );
}
