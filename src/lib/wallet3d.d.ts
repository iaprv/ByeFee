export interface WalletSelectedApp {
  name: string;
  color: string;
  position: number;
  total: number;
}

export interface WalletOptions {
  onOpenChange?: (isOpen: boolean) => void;
  onSelect?: (selected: WalletSelectedApp | null) => void;
  onExpandChange?: (expanded: boolean) => void;
  onAdd?: (appName?: string) => void;
}

export interface WalletController {
  setUserApps: (names: string[]) => void;
  toggle: () => void;
  resetView: () => void;
  next: () => void;
  prev: () => void;
  clear: () => void;
  dispose: () => void;
}

export function mountWallet(container: HTMLElement, options?: WalletOptions): WalletController;
