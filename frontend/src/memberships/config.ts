/** Memberships have no backend yet. Mock rows are off unless this is exactly `true`. */
export function membershipsEnabled(): boolean {
  return String(process.env.NEXT_PUBLIC_USE_MEMBERSHIPS_MOCKS) === 'true';
}
