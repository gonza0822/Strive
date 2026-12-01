interface AppShellBridge {
  isDesktop: boolean;
}

interface Window {
  appShell?: AppShellBridge;
}
