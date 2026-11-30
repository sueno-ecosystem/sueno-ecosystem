"use client";

import { useEffect } from "react";
import { initAnalytics, stopSessionRecording, track } from "@/lib/analytics";

export function ThanksTracker() {
  useEffect(() => {
    initAnalytics();
    stopSessionRecording();
    track("thanks_view");
  }, []);

  return null;
}
