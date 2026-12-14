// Switching light/dark redraws every screen, which would close the side menu the
// switch was made from. The switch notes which view to reopen; the redrawn menu
// picks it up. Forgotten after a moment if nothing was redrawn.
export type MenuView = 'account' | 'settings';

let reopenOn: MenuView | null = null;

export function reopenMenuAfterRedraw(view: MenuView): void {
  reopenOn = view;
  setTimeout(() => {
    reopenOn = null;
  }, 1500);
}

export function pendingReopen(): MenuView | null {
  return reopenOn;
}

export function takeReopen(): MenuView | null {
  const view = reopenOn;
  reopenOn = null;
  return view;
}
