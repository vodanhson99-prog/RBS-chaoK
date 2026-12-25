export async function pickupSettings(): Promise<{ publicBase?: string; printingEnabled?: boolean }> {
  try {
    const res = await fetch('/api/health', { cache: 'no-store' })
    if (res.ok) return (await res.json()) ?? {}
  } catch { /* Pickup still works with the current host and no payment option. */ }
  return {}
}
