import { NextRequest, NextResponse } from 'next/server'
import { processRFIDTap } from '@/lib/utils'
import { database } from '@/lib/firebase'

export async function POST(request: NextRequest) {
  try {
    const { uid, timestamp, subject, section } = await request.json()

    if (!uid || !timestamp) {
      return NextResponse.json({ error: 'uid and timestamp are required' }, { status: 400 })
    }

    const result = await processRFIDTap(uid, timestamp, database, subject, section)

    return NextResponse.json(result)
  } catch (error) {
    console.error('Error processing RFID tap:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}