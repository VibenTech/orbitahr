/**
 * The one look for every side panel (sheets, drawers, the notification and
 * assistant panels): card background, a soft shadow, and the corners on the
 * open edge rounded. Change it here and every panel follows.
 */
export const SIDE_PANEL_SURFACE = "bg-card shadow-premium-lg border-border";
/** Opens from the right: its left edge faces the page. */
export const SIDE_PANEL_RIGHT = `${SIDE_PANEL_SURFACE} border-l rounded-l-2xl overflow-hidden`;
/** Opens from the left: its right edge faces the page. */
export const SIDE_PANEL_LEFT = `${SIDE_PANEL_SURFACE} border-r rounded-r-2xl overflow-hidden`;
