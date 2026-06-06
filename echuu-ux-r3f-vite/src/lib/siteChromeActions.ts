export type SiteChromeActions = {
  onAbout?: () => void;
  onProfile?: () => void;
};

let currentActions: SiteChromeActions = {};

export function registerSiteChromeActions(actions: SiteChromeActions) {
  currentActions = actions;
}

export function getSiteChromeActions() {
  return currentActions;
}
