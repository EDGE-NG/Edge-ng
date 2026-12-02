"use client";

import { useRouter } from "next/navigation";

export default function GoBackButton() {
  const router = useRouter();

  function goBack() {
    const { navigation } = window as Window & { navigation?: { canGoBack: boolean } };
    if (navigation?.canGoBack ?? window.history.length > 1) {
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
