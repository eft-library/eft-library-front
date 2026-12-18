"use client";

import { useEffect, useRef, useState } from "react";
import { Download, X } from "lucide-react";

import { ModalDialog } from "@/components/ui/modal-dialog";
import type { Locale } from "@/i18n/config";

interface InstallPromptEvent extends Event {
  prompt(): Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface InstallNavigator extends Navigator {
  install?: () => Promise<unknown>;
  standalone?: boolean;
}

const copy = {
  ko: {
    title: "앱 설치",
    description: "EFT Library를 홈 화면이나 작업 표시줄에서 바로 실행하세요.",
    ios: "공유 메뉴에서 ‘홈 화면에 추가’를 선택하세요.",
    mac: "Safari의 파일 메뉴에서 ‘Dock에 추가’를 선택하세요.",
    browser:
      "브라우저 메뉴에서 앱 설치 또는 홈 화면에 추가를 선택하세요. 해당 메뉴가 없으면 설치를 지원하는 브라우저에서 열어 주세요.",
    close: "닫기",
  },
  en: {
    title: "Install app",
    description: "Open EFT Library directly from your home screen or taskbar.",
    ios: "Open the Share menu and choose Add to Home Screen.",
    mac: "In Safari, open the File menu and choose Add to Dock.",
    browser:
      "Look for Install app or Add to Home Screen in your browser menu. If unavailable, open the site in a browser that supports installation.",
    close: "Close",
  },
  ja: {
    title: "アプリをインストール",
    description: "ホーム画面やタスクバーから EFT Library を直接起動できます。",
    ios: "共有メニューから「ホーム画面に追加」を選択してください。",
    mac: "Safari のファイルメニューから「Dock に追加」を選択してください。",
    browser:
      "ブラウザーのメニューからアプリのインストール、またはホーム画面に追加を選択してください。表示されない場合は対応ブラウザーで開いてください。",
    close: "閉じる",
  },
} satisfies Record<Locale, Record<string, string>>;

export function AppInstallButton({ locale }: { locale: Locale }) {
  const labels = copy[locale];
  const deferredPrompt = useRef<InstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [guide, setGuide] = useState<string | null>(null);

  useEffect(() => {
    const mode = window.matchMedia("(display-mode: standalone)");
    const nav = navigator as InstallNavigator;
    const updateVisibility = () => setVisible(!mode.matches && !nav.standalone);
    const onPrompt = (event: Event) => {
      event.preventDefault();
      deferredPrompt.current = event as InstallPromptEvent;
      updateVisibility();
    };
    const onInstalled = () => {
      deferredPrompt.current = null;
      setVisible(false);
      setGuide(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    mode.addEventListener("change", updateVisibility);
    updateVisibility();
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      mode.removeEventListener("change", updateVisibility);
    };
  }, []);

  function showGuide() {
    const { userAgent, maxTouchPoints } = navigator;
    const ios =
      /iPhone|iPad|iPod/.test(userAgent) ||
      (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
    const macSafari =
      /Macintosh/.test(userAgent) &&
      /Safari/.test(userAgent) &&
      !/Chrome|Chromium|Edg|Firefox/.test(userAgent);
    setGuide(ios ? labels.ios : macSafari ? labels.mac : labels.browser);
  }

  async function install() {
    const nav = navigator as InstallNavigator;
    setBusy(true);
    try {
      if (typeof nav.install === "function") {
        await nav.install();
        deferredPrompt.current = null;
        setVisible(false);
      } else if (deferredPrompt.current) {
        const prompt = deferredPrompt.current;
        deferredPrompt.current = null;
        const result = await prompt.prompt();
        if (result.outcome === "accepted") setVisible(false);
      } else {
        showGuide();
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        showGuide();
      }
    } finally {
      setBusy(false);
    }
  }

  if (!visible) return null;

  return (
    <>
      <button
        type="button"
        aria-label={labels.title}
        title={labels.title}
        disabled={busy}
        onClick={() => void install()}
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface-elevated text-foreground transition hover:border-accent hover:text-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-95 disabled:opacity-50 dark:hover:text-accent"
      >
        <Download aria-hidden="true" className="size-4" />
      </button>
      {guide && (
        <ModalDialog
          label={labels.title}
          onDismiss={() => setGuide(null)}
          dismissOnBackdrop
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">{labels.title}</h2>
            <button
              type="button"
              aria-label={labels.close}
              onClick={() => setGuide(null)}
              className="rounded-md p-2 hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-accent"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>
          <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">
            {labels.description}
          </p>
          <p className="mt-4 rounded-lg border border-line bg-surface-elevated p-3 text-sm">
            {guide}
          </p>
        </ModalDialog>
      )}
    </>
  );
}
