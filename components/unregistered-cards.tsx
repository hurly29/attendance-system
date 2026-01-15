"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { CreditCard, UserPlus, Clock, Trash2 } from "lucide-react"
import { database } from "@/lib/firebase"
import { ref, onValue, off, remove, push } from "firebase/database"
import { useAttendance } from "@/contexts/attendance-context"
import { calculateAttendanceStatus } from "@/lib/utils"

interface UnregisteredCard {
  uid: string
  timestamp: string
}

interface Student {
  id: string
  name: string
  studentId: string
  section: string
  universityEmail: string
  uid: string
  role: string
}

interface Faculty {
  id: string
  name: string
  department: string
  universityEmail: string
  uid: string
  schedule?: string
  role: string
}

interface DaySchedule {
  dayOfWeek: string
  startTime: string
  endTime: string
}

interface Schedule {
  id: string
  subjectCode: string
  classSection: string
  lateThresholdMinutes: number
  scheduleDays?: DaySchedule[]
  // Legacy fields
  dayOfWeek?: string
  startTime?: string
  endTime?: string
}

interface UnregisteredCardsProps {
  onRegisterClick: (uid: string) => void
}

export function UnregisteredCards({ onRegisterClick }: UnregisteredCardsProps) {
  const { attendanceLogs } = useAttendance()
  const [unregisteredCards, setUnregisteredCards] = useState<UnregisteredCard[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [faculty, setFaculty] = useState<Faculty[]>([])
  const [schedules, setSchedules] = useState<Schedule[]>([])

  useEffect(() => {
    const studentsRef = ref(database, "students")
    const facultyRef = ref(database, "faculty")
    const schedulesRef = ref(database, "schedules")

    const studentsListener = onValue(studentsRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val()
        const studentsArray = Object.keys(data).map((key) => ({
          id: key,
          ...data[key],
        }))
        setStudents(studentsArray)
      } else {
        setStudents([])
      }
    })

    const facultyListener = onValue(facultyRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val()
        const facultyArray = Object.keys(data).map((key) => ({
          id: key,
          ...data[key],
        }))
        setFaculty(facultyArray)
      } else {
        setFaculty([])
      }
    })

    const schedulesListener = onValue(schedulesRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val()
        const schedulesArray = Object.keys(data).map((key) => ({
          id: key,
          ...data[key],
        }))
        setSchedules(schedulesArray)
      } else {
        setSchedules([])
      }
    })

    return () => {
      off(studentsRef)
      off(facultyRef)
      off(schedulesRef)
    }
  }, [])

  useEffect(() => {
    const unregisteredRef = ref(database, "unregister")

    const listener = onValue(unregisteredRef, async (snapshot) => {
      setUnregisteredCards([])
      if (snapshot.exists()) {
        const data = snapshot.val()
        const uids = Object.keys(data)
        for (const uid of uids) {
          const timestamp = data[uid].timestamp || new Date().toISOString()
          await processCard(uid, timestamp)
        }
      }
    })

    return () => {
      off(unregisteredRef)
    }
  }, [students, faculty, schedules])

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)

    if (diffMins < 1) return "Just now"
    if (diffMins < 60) return `${diffMins}m ago`
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`
    return date.toLocaleDateString()
  }

  const handleDelete = async (uid: string) => {
    try {
      await remove(ref(database, `unregister/${uid}`))
    } catch (error) {
      console.error("Error deleting card:", error)
    }
  }

  const processCard = async (uid: string, timestamp: string) => {
    const allUsers = [...students, ...faculty]
    const user = allUsers.find(u => u.uid === uid)
    if (user) {
      // Check if already logged within 1 minute to prevent duplicates
      const scanTime = new Date(timestamp).getTime()
      const isDuplicate = attendanceLogs.some(log =>
        log.uid === uid && Math.abs(new Date(log.timestamp).getTime() - scanTime) < 60000
      )
      if (isDuplicate) {
        // remove from unregister without logging
        await remove(ref(database, `unregister/${uid}`))
        return
      }

      // log to attendance
      const scanDate = new Date(timestamp)
      const currentDay = scanDate.toLocaleString('en-US', { weekday: 'long' })
      const currentTimeString = scanDate.toTimeString().slice(0, 5) // HH:MM format

      const { status, subjectName, classSection } = calculateAttendanceStatus(user, schedules, timestamp)

      const attendanceLog = {
        name: user.name,
        uid: uid,
        type: 'section' in user ? 'STUDENT' : 'FACULTY',
        status,
        timestamp,
        userId: user.id,
        subjectName,
        classSection
      }
      await push(ref(database, 'attendance_logs'), attendanceLog)
      // remove from unregister
      await remove(ref(database, `unregister/${uid}`))
    } else {
      // add to unregistered
      setUnregisteredCards(prev => {
        if (!prev.find(c => c.uid === uid)) {
          return [...prev, { uid, timestamp }].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        }
        return prev
      })
    }
  }

  if (unregisteredCards.length === 0) {
    return null
  }

  return (
    <Card className="border-orange-200 dark:border-orange-800 bg-gradient-to-br from-orange-50 to-amber-50 dark:from-orange-950/20 dark:to-amber-950/20">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-orange-500/10">
              <CreditCard className="h-5 w-5 text-orange-600 dark:text-orange-400" />
            </div>
            <div>
              <CardTitle className="text-orange-900 dark:text-orange-100">Pending Registrations</CardTitle>
              <CardDescription className="text-orange-700 dark:text-orange-300">
                Unregistered RFID cards detected by IoT device
              </CardDescription>
            </div>
          </div>
          <Badge variant="secondary" className="bg-orange-500 text-white">
            {unregisteredCards.length} {unregisteredCards.length === 1 ? "card" : "cards"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {unregisteredCards.map((card) => (
            <div
              key={card.uid}
              className="flex items-center justify-between p-3 rounded-lg bg-white dark:bg-gray-800 border border-orange-200 dark:border-orange-700 hover:shadow-md transition-shadow"
            >
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-full bg-orange-100 dark:bg-orange-900/30">
                  <CreditCard className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                </div>
                <div>
                  <p className="font-mono text-sm font-semibold text-gray-900 dark:text-gray-100">{card.uid}</p>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs">New Scan</Badge>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      <span>Detected {formatTimestamp(card.timestamp)}</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={() => onRegisterClick(card.uid)}
                  className="bg-orange-500 hover:bg-orange-600 text-white"
                >
                  <UserPlus className="mr-2 h-4 w-4" />
                  Register This
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => handleDelete(card.uid)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
