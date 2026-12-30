"use client";

import React, { useSyncExternalStore } from "react";

/**
 * Contact number link shared by all NASS sites.
 * - Mobile phones: opens the dialler (tel:).
 * - Every other device (desktop, laptop, tablet): opens a WhatsApp chat (wa.me).
 *
 * Server markup uses tel: so the link still works before JavaScript loads;
 * it switches to WhatsApp after hydration on non-phone devices.
 */

const PHONE_UA = /iPhone|iPod|Android.+Mobile|Windows Phone|BlackBerry|IEMobile|Opera Mini/i;

function isPhone(): boolean {
  const uaData = (navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData;
  if (typeof uaData?.mobile === "boolean") return uaData.mobile;
  return PHONE_UA.test(navigator.userAgent);
}

const noopSubscribe = () => () => {};

interface PhoneLinkProps {
  /** Number as displayed, in international format, e.g. "+971 50 650 9704". */
  phone: string;
  className?: string;
  children?: React.ReactNode;
}

export function PhoneLink({ phone, className = "", children }: PhoneLinkProps) {
  const phoneDevice = useSyncExternalStore(noopSubscribe, isPhone, () => true);
  const digits = phone.replace(/[^\d]/g, "");

  if (phoneDevice) {
    return (
      <a href={`tel:+${digits}`} aria-label={`Call ${phone}`} className={className}>
        {children ?? phone}
      </a>
    );
  }

  return (
    <a
      href={`https://wa.me/${digits}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Message ${phone} on WhatsApp (opens in a new tab)`}
      className={className}
    >
      {children ?? phone}
    </a>
  );
}
