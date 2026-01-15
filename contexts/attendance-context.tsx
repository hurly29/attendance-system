"use client"

import type React from "react"
import { createContext, useContext, useEffect, useState } from "react"
import { database } from "@/lib/firebase"
import { ref, onValue, off } from "firebase/database"

interface AttendanceLog {
  id: string
  name: string
  uid: string
  type: "STUDENT" | "FACULTY"
  status: "PRESENT" | "LATE" | "ABSENT" | "EXTREMELY_LATE" | "INVALID" | "NO_CLASS"
  timestamp: string
  userId?: string
  subject?: string
  subjectName?: string
  classSection?: string
  section?: string
}

interface AttendanceContextType {
  attendanceLogs: AttendanceLog[]
  loading: boolean
}

const AttendanceContext = createContext<AttendanceContextType | undefined>(undefined)

export function AttendanceProvider({ children }: { children: React.ReactNode }) {
  const [attendanceLogs, setAttendanceLogs] = useState<AttendanceLog[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const logsRef = ref(database, "attendance_logs")
    const unsubscribe = onValue(logsRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val()
        const logsArray = Object.keys(data)
          .map((key) => ({
            id: key,
            ...data[key],
          }))
          .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        setAttendanceLogs(logsArray)
      } else {
        setAttendanceLogs([])
      }
      setLoading(false)
    })

    return () => {
      off(logsRef)
      unsubscribe()
    }
  }, [])

  const value = {
    attendanceLogs,
    loading,
  }

  return <AttendanceContext.Provider value={value}>{children}</AttendanceContext.Provider>
}

export function useAttendance() {
  const context = useContext(AttendanceContext)
  if (context === undefined) {
    throw new Error("useAttendance must be used within an AttendanceProvider")
  }
  return context
}