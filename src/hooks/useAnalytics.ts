import { useEffect, useRef } from "react";
import { collection, addDoc, query, where, getDocs, getCountFromServer, orderBy, limit, Timestamp } from "firebase/firestore";
import { db } from "../lib/firebase";

/* ------------------------------------------------------------------ types */
export interface AnalyticsEvent {
  type: "pageview" | "section_view" | "click";
  section?: string;
  label?: string;
  timestamp: Timestamp;
  referrer: string;
  userAgent: string;
  screenWidth: number;
  screenHeight: number;
  language: string;
  path: string;
}

export interface AnalyticsSummary {
  totalPageViews: number;
  todayPageViews: number;
  weekPageViews: number;
  monthPageViews: number;
  sectionViews: Record<string, number>;
  devices: { mobile: number; tablet: number; desktop: number };
  browsers: Record<string, number>;
  referrers: Record<string, number>;
  recentEvents: AnalyticsEvent[];
  dailyViews: Record<string, number>;
  hourlyViews: number[];
  weekdayViews: number[];
}

const COLLECTION = "analytics";

/* ------------------------------------------------ track a single event */
async function trackEvent(event: Omit<AnalyticsEvent, "timestamp" | "referrer" | "userAgent" | "screenWidth" | "screenHeight" | "language" | "path">) {
  try {
    await addDoc(collection(db, COLLECTION), {
      ...event,
      timestamp: Timestamp.now(),
      referrer: document.referrer || "direct",
      userAgent: navigator.userAgent,
      screenWidth: window.screen.width,
      screenHeight: window.screen.height,
      language: navigator.language,
      path: window.location.pathname,
    });
  } catch {
    // silently fail — analytics should never break the site
  }
}

/* ----------------------------------------------- classify device type */
function getDeviceType(ua: string): "mobile" | "tablet" | "desktop" {
  if (/tablet|ipad/i.test(ua)) return "tablet";
  if (/mobile|iphone|android.*mobile/i.test(ua)) return "mobile";
  return "desktop";
}

/* ----------------------------------------------- classify browser */
function getBrowser(ua: string): string {
  if (/edg\//i.test(ua)) return "Edge";
  if (/chrome/i.test(ua) && !/edg/i.test(ua)) return "Chrome";
  if (/firefox/i.test(ua)) return "Firefox";
  if (/safari/i.test(ua) && !/chrome/i.test(ua)) return "Safari";
  if (/opera|opr/i.test(ua)) return "Opera";
  return "Other";
}

/* ------------------------------------------------- page view tracker hook */
export function usePageViewTracker() {
  const tracked = useRef(false);

  useEffect(() => {
    if (tracked.current) return;
    tracked.current = true;
    trackEvent({ type: "pageview" });
  }, []);
}

/* ------------------------------------------------- section view tracker */
export const TRACKED_SECTIONS: { id: string; label: string }[] = [
  { id: "home", label: "Hero" },
  { id: "about", label: "Story" },
  { id: "experience", label: "Journey" },
  { id: "work", label: "Case Studies" },
  { id: "artifacts", label: "Artifacts" },
  { id: "skills", label: "Skills" },
  { id: "education", label: "Education" },
  { id: "certifications", label: "Certifications" },
  { id: "awards", label: "Awards" },
  { id: "contact", label: "Contact" },
];

/** Records each section once per visit, when it reaches the middle of the screen. */
export function useSectionViews(active: boolean) {
  const seen = useRef(new Set<string>());

  useEffect(() => {
    if (!active) return;
    // A middle-of-screen band works for sections of any height; a visibility
    // ratio would never be reached by sections much taller than the screen.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = entry.target.id;
          if (!entry.isIntersecting || seen.current.has(id)) continue;
          seen.current.add(id);
          observer.unobserve(entry.target);
          trackEvent({ type: "section_view", section: id });
        }
      },
      { rootMargin: "-45% 0px -45% 0px" }
    );
    for (const { id } of TRACKED_SECTIONS) {
      const el = document.getElementById(id);
      if (el && !seen.current.has(id)) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [active]);
}

export function dayKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/* ----------------------------------------------- fetch analytics summary */
export async function fetchAnalyticsSummary(): Promise<AnalyticsSummary> {
  const col = collection(db, COLLECTION);
  const snap = await getDocs(query(col, orderBy("timestamp", "desc"), limit(10000)));
  // counted on the server so the total stays right beyond the 10,000 newest events
  const total = await getCountFromServer(query(col, where("type", "==", "pageview")));

  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfWeek = new Date(startOfDay);
  startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const summary: AnalyticsSummary = {
    totalPageViews: 0,
    todayPageViews: 0,
    weekPageViews: 0,
    monthPageViews: 0,
    sectionViews: {},
    devices: { mobile: 0, tablet: 0, desktop: 0 },
    browsers: {},
    referrers: {},
    recentEvents: [],
    dailyViews: {},
    hourlyViews: Array(24).fill(0),
    weekdayViews: Array(7).fill(0),
  };

  snap.forEach((doc) => {
    const data = doc.data() as AnalyticsEvent;
    const ts = data.timestamp?.toDate?.() ?? new Date();

    if (data.type === "pageview") {
      summary.totalPageViews++;
      const day = dayKey(ts);
      summary.dailyViews[day] = (summary.dailyViews[day] || 0) + 1;
      summary.hourlyViews[ts.getHours()]++;
      summary.weekdayViews[ts.getDay()]++;
      if (ts >= startOfDay) summary.todayPageViews++;
      if (ts >= startOfWeek) summary.weekPageViews++;
      if (ts >= startOfMonth) summary.monthPageViews++;

      // device & browser
      const device = getDeviceType(data.userAgent || "");
      summary.devices[device]++;
      const browser = getBrowser(data.userAgent || "");
      summary.browsers[browser] = (summary.browsers[browser] || 0) + 1;

      // referrer
      const ref = data.referrer || "direct";
      const refDomain = ref === "direct" ? "Direct" : (() => {
        try { return new URL(ref).hostname; } catch { return ref; }
      })();
      summary.referrers[refDomain] = (summary.referrers[refDomain] || 0) + 1;
    }

    if (data.type === "section_view" && data.section) {
      summary.sectionViews[data.section] = (summary.sectionViews[data.section] || 0) + 1;
    }

    if (summary.recentEvents.length < 50) {
      summary.recentEvents.push(data);
    }
  });

  summary.totalPageViews = total.data().count;
  return summary;
}
