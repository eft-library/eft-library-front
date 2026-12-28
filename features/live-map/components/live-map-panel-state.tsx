"use client";

import { createContext, useCallback, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";

type Panel = "party" | "recruitment" | "view-settings" | "drawing";

const PanelContext = createContext<[Panel | null, Dispatch<SetStateAction<Panel | null>>] | null>(null);

export function LiveMapPanelProvider({ children }: { children: ReactNode }) {
  const state = useState<Panel | null>(null);

  return <PanelContext.Provider value={state}>{children}</PanelContext.Provider>;
}

export function useLiveMapPanel(panel: Panel) {
  const state = useContext(PanelContext);
  if (!state) throw new Error("LiveMapPanelProvider is missing");
  const [activePanel, setActivePanel] = state;

  const setOpen = useCallback((open: boolean) => {
    setActivePanel((current) => open ? panel : current === panel ? null : current);
  }, [panel, setActivePanel]);

  return { open: activePanel === panel, setOpen, activePanel };
}
