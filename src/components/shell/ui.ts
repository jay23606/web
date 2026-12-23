// Class names and helpers shared by the dialogs.
// a dialog's button row: it sticks to the bottom of the scrolling body (whose bottom padding is 18px), so Save and
// Cancel stay in reach in a form longer than the window
export const ACTIONS = 'sticky bottom-[-18px] z-[1] -mb-[18px] mt-[6px] pt-3 pb-[18px] bg-panel flex flex-wrap justify-end items-center gap-2'
export const ROW = 'flex items-center gap-2.5 my-2 text-body max-[760px]:flex-wrap'
export const TH = 'text-left px-1.5 py-1 border-b border-rule font-medium text-small text-ink-2'
export const TD = 'px-1.5 py-1 border-b border-hair align-top'
export const msg = (e: unknown) => (e instanceof Error ? e.message : String(e))
// a table on a phone: every row (CARD) is a block, its first and last cell on lines of their own, the others side by side
export const CARDS = 'max-[760px]:block max-[760px]:[&_tbody]:block max-[760px]:[&_thead]:hidden'
export const CARD = 'max-[760px]:block max-[760px]:border-b max-[760px]:border-rule max-[760px]:py-1 max-[760px]:[&>td]:inline-block max-[760px]:[&>td]:border-b-0 max-[760px]:[&>td:first-child]:block max-[760px]:[&>td:last-child]:block'
