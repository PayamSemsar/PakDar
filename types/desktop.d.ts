export {};

type DesktopInfo = {
  mode: "server" | "client";
  serverUrl: string;
  lan: Array<{ address: string; url: string }>;
};

declare global {
  interface Window {
    pakdarDesktop?: {
      getInfo: () => Promise<DesktopInfo>;
      setServerUrl: (url: string) => Promise<void>;
      useLocalServer: () => Promise<void>;
    };
  }
}
