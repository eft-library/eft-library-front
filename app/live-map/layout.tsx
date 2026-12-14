import type { ReactNode } from "react";
import { LiveMapPanelProvider } from "@/features/live-map/components/live-map-panel-state";
import { LocationSignInNotice } from "@/features/live-map/components/location-sign-in-notice";
import { LiveMapPartyProvider } from "@/features/live-map/party/use-live-map-party";
import { LiveMapChatProvider } from "@/features/live-map/chat/use-live-map-chat";

export default function LiveMapLayout({ children }: { children: ReactNode }) {
  return (
    <LiveMapPanelProvider>
      <LiveMapPartyProvider>
        <LiveMapChatProvider>
          {children}
          <LocationSignInNotice />
        </LiveMapChatProvider>
      </LiveMapPartyProvider>
    </LiveMapPanelProvider>
  );
}
