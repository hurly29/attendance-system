import { NextRequest, NextResponse } from 'next/server'
import { updateAttendanceLogWithSchedule } from '@/lib/utils'
import { database } from '@/lib/firebase'

export async function POST(request: NextRequest) {
  try {
    const { logId } = await request.json()

    if (!logId) {
      return NextResponse.json({ error: 'logId is required' }, { status: 400 })
    }

    await updateAttendanceLogWithSchedule(logId, database)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error updating attendance log:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}