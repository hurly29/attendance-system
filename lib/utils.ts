import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { ref, get, set, push, update } from 'firebase/database'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Normalize section string by removing spaces and hyphens
export function normalizeSection(section: string): string {
  return section.replace(/[\s-]/g, '').toLowerCase()
}

export function timeToMinutes(timeStr: string): number {
  const [hour, min] = timeStr.split(':').map(Number)
  return hour * 60 + min
}

export function findSchedule(userSection: string, schedules: any[], timestamp: string | number) {
  const logSection = userSection

  // Convert timestamp to day and time in Asia/Manila timezone
  const logDate = new Date(timestamp)
  const currentDay = logDate.toLocaleString('en-US', { weekday: 'long', timeZone: 'Asia/Manila' })
  const currentTimeString = logDate.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Manila' })

  console.log("Checking Log:", { currentDay, currentTimeString, section: logSection })

  for (const schedule of schedules) {
    console.log('SCHEDULE DATA:', schedule.scheduleDays) // Debug log

    // Strict section matching
    if (logSection.replace(/[\s-]/g, '') !== schedule.classSection.replace(/[\s-]/g, '')) continue

    // Handle scheduleDays as array of objects { dayOfWeek, startTime, endTime }
    if (Array.isArray(schedule.scheduleDays)) {
      for (const item of schedule.scheduleDays) {
        console.log("Matching against Schedule:", { subject: schedule.subjectCode, startTime: item.startTime, endTime: item.endTime })

        if (item.dayOfWeek?.toLowerCase() === currentDay.toLowerCase()) {
           const startTime = normalizeTimeTo24(item.startTime)
            const endTime = normalizeTimeTo24(item.endTime)

           if (!startTime || !endTime) continue

           // Check if current time is within
           const [startHour, startMin] = startTime.split(':').map(Number)
           const [endHour, endMin] = endTime.split(':').map(Number)
           const [currentHour, currentMinute] = currentTimeString.split(':').map(Number)

           const startMinutes = startHour * 60 + startMin
           const endMinutes = endHour * 60 + endMin
           const currentMinutes = currentHour * 60 + currentMinute

           if (currentMinutes >= startMinutes && currentMinutes <= endMinutes) {
             return {
               subjectCode: schedule.subjectCode,
               classSection: schedule.classSection,
               startTime,
               endTime,
               lateThreshold: schedule.lateThresholdMinutes || 12
             }
           }
         }
      }
    }
  }

  return null
}

export function calculateAttendanceStatus(
  user: any,
  schedules: any[],
  timestamp: string
) {
  let status: 'PRESENT' | 'LATE' | 'ABSENT' | 'INVALID' = 'PRESENT'
  let subjectName: string = 'No Class'
  let classSection: string = user.section || 'N/A'

  // Extract current day and time from timestamp
  const logDate = new Date(timestamp)
  const currentDay = logDate.toLocaleString('en-US', { weekday: 'long', timeZone: 'Asia/Manila' })
  const currentTimeString = logDate.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Manila' })

  if ('section' in user) { // Students
    const matchingSchedule = findSchedule(user.section, schedules, timestamp)

    if (matchingSchedule) {
      const startTime = matchingSchedule.startTime
      const endTime = matchingSchedule.endTime
      const lateThreshold = matchingSchedule.lateThreshold

      if (!startTime || !endTime) {
        status = 'INVALID'
        subjectName = 'Invalid Schedule'
        classSection = user.section || 'N/A'
      } else {
        // Check if current time is within class time
        const [startHour, startMinute] = startTime.split(':').map(Number)
        const [endHour, endMinute] = endTime.split(':').map(Number)
        const [currentHour, currentMinute] = currentTimeString.split(':').map(Number)

        const startMinutes = startHour * 60 + startMinute
        const endMinutes = endHour * 60 + endMinute
        const currentMinutes = currentHour * 60 + currentMinute

        subjectName = matchingSchedule.subjectCode
        classSection = matchingSchedule.classSection

        if (currentMinutes >= startMinutes && currentMinutes <= endMinutes) {
          // Within class time
          const minutesLate = currentMinutes - startMinutes

          if (minutesLate <= lateThreshold) {
            status = 'PRESENT'
          } else {
            status = 'LATE'
          }
        } else {
          // Outside class time
          status = 'INVALID'
        }
      }
    } else {
      subjectName = 'No Class Scheduled'
      classSection = user.section || 'N/A'
      status = 'ABSENT'
    }
  } else { // Faculty
    if (user.schedule) {
      const parsed = parseScheduleString(user.schedule)
      if (parsed) {
        const { day, startTime, endTime } = parsed
        if (day.toLowerCase() === currentDay.toLowerCase()) {
          const [startHour, startMin] = startTime.split(':').map(Number)
          const [endHour, endMin] = endTime.split(':').map(Number)
          const [currentHour, currentMinute] = currentTimeString.split(':').map(Number)

          const startMinutes = startHour * 60 + startMin
          const endMinutes = endHour * 60 + endMin
          const currentMinutes = currentHour * 60 + currentMinute

          if (currentMinutes >= startMinutes && currentMinutes <= endMinutes) {
            status = 'PRESENT'
            subjectName = 'Faculty Schedule'
            classSection = user.department || 'N/A'
          } else {
            status = 'INVALID'
            subjectName = 'Outside Schedule'
            classSection = user.department || 'N/A'
          }
        } else {
          status = 'INVALID'
          subjectName = 'Wrong Day'
          classSection = user.department || 'N/A'
        }
      } else {
        status = 'PRESENT'
        subjectName = 'Unparseable Schedule'
        classSection = user.department || 'N/A'
      }
    } else {
      status = 'PRESENT'
      subjectName = 'No Schedule'
      classSection = user.department || 'N/A'
    }
  }

  return { status, subjectName, classSection }
}

// Helper function to parse time string like "8:47 PM" to 24-hour format
function parseTimeTo24Hour(timeStr: string): string {
  const [time, period] = timeStr.trim().split(' ')
  const [hours, minutes] = time.split(':').map(Number)
  let hour24 = hours
  if (period.toUpperCase() === 'PM' && hours !== 12) {
    hour24 = hours + 12
  } else if (period.toUpperCase() === 'AM' && hours === 12) {
    hour24 = 0
  }
  return `${hour24.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`
}

// Helper function to parse days_times string like "Sunday: 8:47 PM - 9:00 PM"
function parseScheduleString(daysTimes: string): { day: string, startTime: string, endTime: string } | null {
  const match = daysTimes.match(/^(\w+):\s*([\d:]+ \w+)\s*-\s*([\d:]+ \w+)$/)
  if (!match) return null
  const [, day, startTimeStr, endTimeStr] = match
  return {
    day,
    startTime: parseTimeTo24Hour(startTimeStr),
    endTime: parseTimeTo24Hour(endTimeStr)
  }
}

// Function to determine attendance status
function determineAttendanceStatus(logTimestamp: string, schedule: any): { status: string, subject: string } | null {
  const parsed = parseScheduleString(schedule.days_times)
  if (!parsed) return null

  const { day, startTime, endTime } = parsed
  const lateWindow = schedule.late_window || 15

  // Create Date objects for comparison (using the same date as log)
  const logDate = new Date(logTimestamp)
  const logDay = logDate.toLocaleString('en-US', { weekday: 'long' })

  if (logDay !== day) return null // Wrong day

  const [startHour, startMin] = startTime.split(':').map(Number)
  const [endHour, endMin] = endTime.split(':').map(Number)
  const [logHour, logMin] = [logDate.getHours(), logDate.getMinutes()]

  const startMinutes = startHour * 60 + startMin
  const endMinutes = endHour * 60 + endMin
  const logMinutes = logHour * 60 + logMin

  // Check if within class duration
  if (logMinutes < startMinutes || logMinutes > endMinutes) {
    return null // Outside class time
  }

  // Determine status
  const deltaMinutes = logMinutes - startMinutes
  let status: string
  if (deltaMinutes <= 0) {
    status = 'Present'
  } else if (deltaMinutes <= lateWindow) {
    status = 'Late'
  } else {
    status = 'EXTREMELY_LATE'
  }

  return { status, subject: schedule.subject }
}

export async function updateAttendanceLogWithSchedule(logId: string, database: any) {
  const logRef = ref(database, `attendance_logs/${logId}`)
  const logSnap = await get(logRef)
  if (!logSnap.exists()) return

  const log = logSnap.val()
  const timestamp = log.timestamp
  const uid = log.uid

  // Get User Section
  const studentsRef = ref(database, 'students')
  const studentsSnap = await get(studentsRef)
  const students = studentsSnap.exists() ? studentsSnap.val() : {}

  let studentSection = null
  for (const studentId in students) {
    if (students[studentId].uid === uid) {
      studentSection = students[studentId].section
      break
    }
  }

  if (!studentSection) {
    await update(logRef, { subject: 'N/A', status: 'NO_CLASS' })
    return
  }

  // Normalize Section Names
  const normalizedSection = normalizeSection(studentSection)

  // Sync Timezones
  const logDate = new Date(timestamp)
  const currentDay = logDate.toLocaleString('en-US', { weekday: 'long', timeZone: 'Asia/Manila' })
  const currentTimeString = logDate.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Manila' })

  // Match Schedule
  const schedulesRef = ref(database, 'schedules')
  const schedulesSnap = await get(schedulesRef)
  if (!schedulesSnap.exists()) {
    await update(logRef, { subject: 'N/A', status: 'NO_CLASS' })
    return
  }

  const schedulesData = schedulesSnap.val()
  let matchedSchedule = null

  for (const key in schedulesData) {
    const schedule = schedulesData[key]
    if (normalizeSection(schedule.classSection) === normalizedSection) {
      if (schedule.scheduleDays && Array.isArray(schedule.scheduleDays)) {
        for (const daySchedule of schedule.scheduleDays) {
          if (daySchedule.dayOfWeek.toLowerCase() === currentDay.toLowerCase()) {
            const startTime24 = normalizeTimeTo24(daySchedule.startTime)
            const endTime24 = normalizeTimeTo24(daySchedule.endTime)
            if (currentTimeString >= startTime24 && currentTimeString <= endTime24) {
              matchedSchedule = {
                subjectCode: schedule.subjectCode,
                lateThresholdMinutes: schedule.lateThresholdMinutes || 12,
                startTime: startTime24
              }
              break
            }
          }
        }
      }
      if (matchedSchedule) break
    }
  }

  // Real-time Status Calculation
  if (matchedSchedule) {
    const { subjectCode, lateThresholdMinutes, startTime } = matchedSchedule

    const [startHour, startMin] = startTime.split(':').map(Number)
    const [currentHour, currentMin] = currentTimeString.split(':').map(Number)
    const startMinutes = startHour * 60 + startMin
    const currentMinutes = currentHour * 60 + currentMin

    let status
    if (currentMinutes <= startMinutes) {
      status = 'Present'
    } else if (currentMinutes > startMinutes && currentMinutes <= startMinutes + lateThresholdMinutes) {
      status = 'Late'
    } else {
      status = 'EXTREMELY_LATE'
    }

    // Immediate Dashboard Update
    await update(logRef, { subject: subjectCode, status })
  } else {
    await update(logRef, { subject: 'N/A', status: 'NO_CLASS' })
  }
}

// Helper function to normalize time to 24-hour format
function normalizeTimeTo24(timeStr: string): string {
  if (!timeStr) return ''
  if (timeStr.includes('AM') || timeStr.includes('PM')) {
    const [time, period] = timeStr.trim().split(' ')
    const [hours, minutes] = time.split(':').map(Number)
    let hour24 = hours
    if (period.toUpperCase() === 'PM' && hours !== 12) {
      hour24 = hours + 12
    } else if (period.toUpperCase() === 'AM' && hours === 12) {
      hour24 = 0
    }
    return `${hour24.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`
  } else {
    return timeStr
  }
}

// Helper function to parse time string like "21:40" or "2:00 PM" into minutes
function parseTime(timeString: string): number {
  const normalized = normalizeTimeTo24(timeString)
  const [hours, minutes] = normalized.split(':').map(Number)
  return hours * 60 + minutes
}

// inside lib/utils.ts

export async function sendEmailNotification(
  email: string, 
  name: string, 
  status: string, 
  subject: string, 
  date: string, 
  time: string
) {
  const endpoint = "https://api.emailjs.com/api/v1.0/email/send";
  
  const data = {
    service_id: "service_9md7uwr",
    template_id: "template_l3qp0wp",
    user_id: "ZKRfIOrSTpiZjPvP4", // Public Key (Since you unchecked Private Key)
    template_params: {
      // 1. "Shotgun" approach: Send email in every common variable name
      to_email: email,      // Custom name
      email: email,         // Standard default
      user_email: email,    // Common alternative
      reply_to: email,      // Required by some templates
      
      // 2. Other details
      name: name,
      status: status,
      subject: subject,
      date: date,
      time: time
    }
  };

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
    
    if (response.ok) {
      console.log("✅ EMAIL SENT to:", email);
    } else {
      const errorText = await response.text();
      console.error("❌ EMAIL FAILED:", errorText);
    }
  } catch (error) {
    console.error("❌ EMAIL ERROR:", error);
  }
}

export async function processRFIDTap(uid: string, timestamp: string, database: any, subject?: string, section?: string) {
  // Step 1: Fetch User (Student or Faculty)
  const studentsRef = ref(database, 'students')
  const studentsSnap = await get(studentsRef)
  let user = null
  if (studentsSnap.exists()) {
    const students = studentsSnap.val()
    user = Object.values(students).find((s: any) => s.uid === uid) as any
  }
  if (!user) {
    const facultyRef = ref(database, 'faculty')
    const facultySnap = await get(facultyRef)
    if (facultySnap.exists()) {
      const faculty = facultySnap.val()
      user = Object.values(faculty).find((f: any) => f.uid === uid) as any
    }
  }
  if (!user) {
    // Unknown UID
    const unregisterRef = ref(database, `unregister/${uid}`)
    await set(unregisterRef, { timestamp })
    return { success: false, message: 'Unknown UID' }
  }
  console.log("User Found:", user.name)

  // Step 2: Parse ISO Timestamp
  const logDate = new Date(timestamp)
  const currentDay = logDate.toLocaleString('en-US', { weekday: 'long', timeZone: 'Asia/Manila' })
  const currentTime = logDate.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Manila' })

  // Step 3: Find Active Schedule
  const schedulesRef = ref(database, 'schedules')
  const schedulesSnap = await get(schedulesRef)
  if (!schedulesSnap.exists()) {
    // Save with NO_CLASS
    const attendanceRef = ref(database, 'attendance_logs')
    const newLogRef = push(attendanceRef)
    await set(newLogRef, {
      uid,
      status: 'NO_CLASS',
      timestamp,
      subject: 'N/A',
      subjectName: 'N/A',
      section: user.section || user.department
    })
    return { success: true, status: 'NO_CLASS', subjectName: 'N/A', classSection: user.section || user.department }
  }
  const schedulesData = schedulesSnap.val()
  let matchedSchedule = null
  const userSection = user.section || user.department
  for (const key in schedulesData) {
    const schedule = schedulesData[key]
    if (normalizeSection(schedule.classSection) === normalizeSection(userSection)) {
      if (schedule.scheduleDays && Array.isArray(schedule.scheduleDays)) {
        for (const daySchedule of schedule.scheduleDays) {
          if (daySchedule.dayOfWeek === currentDay) {
            const startTime24 = normalizeTimeTo24(daySchedule.startTime)
            const endTime24 = normalizeTimeTo24(daySchedule.endTime)
            if (currentTime >= startTime24 && currentTime <= endTime24) {
              matchedSchedule = {
                subjectCode: schedule.subjectCode,
                lateThresholdMinutes: schedule.lateThresholdMinutes || 12,
                startTime: startTime24,
                endTime: endTime24
              }
              break
            }
          }
        }
      }
      if (matchedSchedule) break
    }
  }

  // Step 3.5: Check for duplicate attendance for the current subject
  if (matchedSchedule) {
    const todayStr = logDate.toDateString()
    const attendanceRef = ref(database, 'attendance_logs')
    const attendanceSnap = await get(attendanceRef)
    if (attendanceSnap.exists()) {
      const logs = attendanceSnap.val()
      const existingLog = Object.values(logs).find((log: any) =>
        log.uid === uid &&
        log.subject !== 'N/A' &&
        (log.subject === matchedSchedule.subjectCode || log.subjectName === matchedSchedule.subjectCode) &&
        new Date(log.timestamp).toDateString() === todayStr
      ) as any
      if (existingLog) {
        return { success: false, message: 'Already logged in for this subject today.' }
      }
    }
  }

  // Step 4: Calculate Status
  let status = 'NO_CLASS'
  let subjectName = 'N/A'
  let classSection = userSection
  if ('section' in user) { // Students
    if (matchedSchedule) {
      subjectName = matchedSchedule.subjectCode
      const startMins = parseTime(matchedSchedule.startTime)
      const currentMins = parseTime(currentTime)
      if (currentMins <= startMins) {
        status = 'PRESENT'
      } else if (currentMins <= startMins + matchedSchedule.lateThresholdMinutes) {
        status = 'LATE'
      } else {
        status = 'EXTREMELY_LATE'
      }
    } else {
      status = 'NO_CLASS'
      subjectName = 'No Class Scheduled'
    }
  } else { // Faculty
    if (user.schedule) {
      const parsed = parseScheduleString(user.schedule)
      if (parsed) {
        const { day, startTime, endTime } = parsed
        if (day.toLowerCase() === currentDay.toLowerCase()) {
          const [startHour, startMin] = startTime.split(':').map(Number)
          const [endHour, endMin] = endTime.split(':').map(Number)
          const [currentHour, currentMinute] = currentTime.split(':').map(Number)

          const startMinutes = startHour * 60 + startMin
          const endMinutes = endHour * 60 + endMin
          const currentMinutes = currentHour * 60 + currentMinute

          if (currentMinutes >= startMinutes && currentMinutes <= endMinutes) {
            status = 'PRESENT'
            subjectName = 'Faculty Schedule'
          } else {
            status = 'INVALID'
            subjectName = 'Outside Schedule'
          }
        } else {
          status = 'INVALID'
          subjectName = 'Wrong Day'
        }
      } else {
        status = 'PRESENT'
        subjectName = 'Unparseable Schedule'
      }
    } else {
      status = 'PRESENT'
      subjectName = 'No Schedule'
    }
  }

  // Adjust status for email
  if (status === 'NO_CLASS' || status === 'INVALID') {
    status = 'ABSENT'
  }

  // Step 5: Determine final subject and section
  const finalSubject = subject || subjectName
  const finalSection = section || classSection

  // Step 6: Write to Database
  const attendanceRef = ref(database, 'attendance_logs')
  const newLogRef = push(attendanceRef)
  await set(newLogRef, {
    uid,
    status,
    timestamp,
    subject: finalSubject,
    subjectName: finalSubject, // For backward compatibility
    section: finalSection,
    endTime: matchedSchedule ? matchedSchedule.endTime : null
  })

  // Step 7: Send Email Notification if LATE or ABSENT
  if ((status === 'LATE' || status === 'ABSENT') && user.universityEmail) {
    const date = logDate.toLocaleDateString('en-US', { timeZone: 'Asia/Manila' })
    const time = logDate.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Manila' })
    await sendEmailNotification(user.universityEmail, user.name, status, finalSubject, date, time)
  }

  return { success: true, status, subjectName: finalSubject, classSection: finalSection }
}
