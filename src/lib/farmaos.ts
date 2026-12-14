'use client'

// Connector to the Farmaos agenda. For the hackathon it is a DEMO adapter: it
// calls no external system and returns a synthetic reference, so no real patient
// data ever leaves this app. A real connector would implement the same interface
// on the server (an /api route holding the Farmaos credentials), never in the browser.

export type FarmaosBooking = {
  requestId: number
  scheduledFor: string // ISO date-time
  location: string
  procedure: string
  careTeam: { role: string; name: string }[]
}

export type FarmaosResult = { ref: string; mode: 'demo' }

export interface FarmaosConnector {
  book(booking: FarmaosBooking): Promise<FarmaosResult>
}

export const demoFarmaos: FarmaosConnector = {
  async book(booking) {
    const random = crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().padStart(6, '0').slice(0, 6)
    return { ref: `FMOS-DEMO-${booking.requestId}-${random}`, mode: 'demo' }
  },
}

export const farmaos: FarmaosConnector = demoFarmaos
