"use client";

import { useRouter } from "next/navigation";

export default function GoBackButton() {
  const router = useRouter();

  function goBack() {
    const { navigation } = window as Window & { navigation?: { canGoBack: boolean } };
    const sameOriginReferrer = document.referrer.startsWith(`${window.location.origin}/`);
    if (navigation?.canGoBack ?? (sameOriginReferrer && window.history.length > 1)) {
      router.back();
    } else {
      router.replace("/app");
    }
  }

  return (
    <button type="button" className="btn system-page-button" onClick={goBack}>
      Go back
    </button>
  );
}
