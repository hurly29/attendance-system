import { NextResponse } from 'next/server'
import { database } from '@/lib/firebase'
import { ref, get } from 'firebase/database'
import { sendEmailNotification } from '@/lib/utils' // Use the helper you already made

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { uid, status, subject } = body

    if (!uid) return NextResponse.json({ error: 'Missing Data' }, { status: 400 })

    console.log(`📧 TRIGGER: Sending email for ${uid} (${status})`)

    // 1. Look up the User (Check Students first)
    const studentsRef = ref(database, 'students')
    const studentsSnap = await get(studentsRef)
    let userProfile = null

    if (studentsSnap.exists()) {
      const students = studentsSnap.val()
      // FIX: Check for 'rfidUid' OR 'uid' to match your database structure
      userProfile = Object.values(students).find((s: any) => 
        (s.rfidUid === uid) || (s.uid === uid)
      ) as any
    }

    if (!userProfile) {
        // 2. Check Faculty if not found in students
        const facultyRef = ref(database, 'faculty')
        const facultySnap = await get(facultyRef)
        if (facultySnap.exists()) {
            const faculty = facultySnap.val()
            // FIX: Check for 'rfidUid' OR 'uid'
            userProfile = Object.values(faculty).find((f: any) => 
              (f.rfidUid === uid) || (f.uid === uid)
            ) as any
        }
    }

    // Validation: Did we find the user AND do they have an email?
    if (!userProfile || !userProfile.universityEmail) {
        console.log("❌ Email failed: User profile or email not found.")
        if (userProfile) console.log("   (User found, but universityEmail field is missing)");
        return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // 🔍 DEBUG LOG: Use this to check if the email is correct in your terminal
    console.log("🔍 DEBUG EMAIL TO:", userProfile.universityEmail);

    // 3. Prepare Date/Time strings
    const now = new Date()
    const dateStr = now.toLocaleDateString('en-US', { timeZone: 'Asia/Manila' })
    const timeStr = now.toLocaleTimeString('en-US', { timeZone: 'Asia/Manila' })

    // 4. Send the Email
    await sendEmailNotification(
        userProfile.universityEmail,
        userProfile.name,
        status,
        subject,
        dateStr,
        timeStr
    )

    return NextResponse.json({ success: true })

  } catch (error) {
    console.error("❌ API ERROR:", error)
    return NextResponse.json({ error: 'Server Error' }, { status: 500 })
  }
}