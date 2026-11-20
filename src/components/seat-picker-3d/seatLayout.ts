/*
 * The Sunday mock room, from founders-seat-picker-pack/seatLayout.json, extended to 10 seats.
 * Units: metres. side -1 = left row (IDP-board wall), +1 = right row (results wall), as seen
 * standing at the entrance, facing the blinds. Rows count from the entrance (row 0) to the blinds.
 * Seat numbers MUST match the red number tabs on the real partitions; check them in the room.
 * Seat 10 is the fifth place in the right row; the proctor desk sits at the entrance end.
 */
export type SeatSide = -1 | 1;
export type SeatSpot = { id: number; side: SeatSide; row: number };

export const ROOM = { W: 4.0, L: 6.8, H: 2.6 } as const;
export const ROW_GAP = 0.9;
export const ROWS_PER_SIDE = 5;
export const rowZ = (row: number) => 1.8 - row * ROW_GAP;

export const SEATS: SeatSpot[] = [
  { id: 1, side: -1, row: 0 },
  { id: 2, side: -1, row: 1 },
  { id: 3, side: -1, row: 2 },
  { id: 4, side: -1, row: 3 },
  { id: 5, side: -1, row: 4 },
  { id: 6, side: 1, row: 0 },
  { id: 7, side: 1, row: 1 },
  { id: 8, side: 1, row: 2 },
  { id: 9, side: 1, row: 3 },
  { id: 10, side: 1, row: 4 },
];

export const seatSpot = (id: number) => SEATS.find((s) => s.id === id);
