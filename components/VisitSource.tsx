"use client";

import { useEffect } from "react";
import { rememberVisitSource } from "@/lib/visitSource";

/** Notes how the visitor arrived, so an enquiry can say how they found us. */
export function VisitSource() {
  useEffect(rememberVisitSource, []);
  return null;
}
