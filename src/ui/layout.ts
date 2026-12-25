/** Layout rules kept free of the DOM so they can be tested. */
export const SHEET = ['collapsed', 'half', 'full'] as const;
export type SheetState = (typeof SHEET)[number];
export const DRAG_THRESHOLD = 40;

/** A drag towards opening is positive. A long drag skips a step. */
export function dragSheet(state: SheetState, opening: number): SheetState {
  if (Math.abs(opening) < DRAG_THRESHOLD) return state;
  const steps = Math.abs(opening) > 260 ? 2 : 1;
  const i = SHEET.indexOf(state) + Math.sign(opening) * steps;
  return SHEET[Math.max(0, Math.min(2, i))]!;
}
export const tapSheet = (state: SheetState): SheetState => (state === 'collapsed' ? 'half' : state === 'half' ? 'full' : 'collapsed');

export interface Panels { nav: boolean; info: boolean; events: boolean; section: string | null }
export type PanelAction = { type: 'toggleNav' } | { type: 'toggleInfo' } | { type: 'toggleEvents' } | { type: 'open'; section: string } | { type: 'closeSection' } | { type: 'select' };

/** Under this width the section drawer and the country panel take turns, so the map stays large. */
export const BOTH_PANELS_FROM = 1600;

export function panels(state: Panels, action: PanelAction, width: number): Panels {
  const narrow = width < BOTH_PANELS_FROM;
  switch (action.type) {
    case 'toggleNav': return { ...state, nav: !state.nav };
    case 'toggleInfo': return { ...state, info: !state.info, section: narrow && !state.info ? null : state.section };
    case 'toggleEvents': return { ...state, events: !state.events };
    case 'open': return { ...state, section: action.section, info: narrow ? false : state.info, nav: narrow ? false : state.nav };
    case 'closeSection': return { ...state, section: null };
    case 'select': return { ...state, info: true, section: narrow ? null : state.section };
  }
}
