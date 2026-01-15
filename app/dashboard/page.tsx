"use client"

import { useState, useEffect, useMemo } from "react"
import { ProtectedRoute } from "@/components/protected-route"
import { DashboardLayout } from "@/components/dashboard-layout"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Users, CheckCircle, AlertCircle, Activity } from "lucide-react"
import { database } from "@/lib/firebase"
import { ref, onValue, off } from "firebase/database"
import { AttendanceTable } from "@/components/attendance-table"

import { useAttendance } from "@/contexts/attendance-context"
import { calculateAttendanceStatus } from "@/lib/utils"

interface AttendanceLog {
  id: string
  name: string
  uid: string
  type: "STUDENT" | "FACULTY"
  status: "PRESENT" | "LATE"
  timestamp: string
  userId?: string
  subjectName?: string
  classSection?: string
}

interface Schedule {
  id: string
  subjectCode: string
  classSection: string
  dayOfWeek: string
  startTime: string
  endTime: string
  lateThresholdMinutes: number
}

interface Student {
  name: string
  section: string
  uid: string
  role: string
}

interface Faculty {
  name: string
  department: string
  uid: string
  role: string
}

export default function DashboardPage() {
  const { attendanceLogs } = useAttendance()
  const [totalRegistered, setTotalRegistered] = useState(0)
  const [presentToday, setPresentToday] = useState(0)
  const [abnormalEntries, setAbnormalEntries] = useState(0)
  const [schedules, setSchedules] = useState<Schedule[]>([])
  const [students, setStudents] = useState<Record<string, Student>>({})
  const [faculty, setFaculty] = useState<Record<string, Faculty>>({})

  useEffect(() => {
    // Count total registered users
    const studentsRef = ref(database, "students")
    const facultyRef = ref(database, "faculty")

    let studentCount = 0
    let facultyCount = 0

    const studentsListener = onValue(studentsRef, (snapshot) => {
      const data = snapshot.val() || {}
      studentCount = Object.keys(data).length
      setStudents(data)
      setTotalRegistered(studentCount + facultyCount)
    })

    const facultyListener = onValue(facultyRef, (snapshot) => {
      const data = snapshot.val() || {}
      facultyCount = Object.keys(data).length
      setFaculty(data)
      setTotalRegistered(studentCount + facultyCount)
    })

    const schedulesRef = ref(database, "schedules")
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

  const joinedLogs = useMemo(() => {
    const seen = new Set<string>();
    return attendanceLogs
      .map(log => {
        let name = "Unknown";
        let type: "STUDENT" | "FACULTY" = "STUDENT";
        let classSection = "N/A";
        let subjectName = "N/A";

        // Find user
        const student = students[log.uid];
        if (student) {
          name = student.name;
          type = "STUDENT";
          classSection = student.section;
        } else {
          const fac = faculty[log.uid];
          if (fac) {
            name = fac.name;
            type = "FACULTY";
            classSection = fac.department;
          }
        }

        // Find subject and recalculate status
        if (classSection !== "N/A") {
          const logDate = new Date(log.timestamp);
          const dayOfWeek = logDate.toLocaleDateString('en-US', { weekday: 'long' });
          const logTime = logDate.toTimeString().slice(0, 5); // HH:MM
          const matchingSchedule = schedules.find(s =>
            s.dayOfWeek?.toLowerCase() === dayOfWeek.toLowerCase() &&
            s.classSection === classSection &&
            s.startTime <= logTime &&
            logTime <= s.endTime
          );
          if (matchingSchedule) {
            subjectName = matchingSchedule.subjectCode;
            // Recalculate status
            const { status: calculatedStatus } = calculateAttendanceStatus({ section: classSection }, [matchingSchedule], log.timestamp);
            log.status = calculatedStatus;
          }
        }

        return {
          ...log,
          name,
          type,
          classSection,
          subjectName,
        };
      })
      .filter(log => {
        const dateStr = new Date(log.timestamp).toDateString();
        const key = `${log.uid}-${log.subjectName || log.subject}-${dateStr}`;
        if (seen.has(key)) {
          return false;
        }
        seen.add(key);
        return true;
      });
  }, [attendanceLogs, students, faculty, schedules]);


  useEffect(() => {
    // Calculate metrics
    const today = new Date().toISOString().split("T")[0]
    const todayLogs = joinedLogs.filter((log) => {
      if (!log.timestamp) return false
      const timestampStr = new Date(log.timestamp).toISOString()
      return timestampStr.startsWith(today)
    })

    // Count unique present today
    const uniquePresent = new Set(todayLogs.map((log) => log.uid))
    setPresentToday(uniquePresent.size)

    // Count abnormal (LATE) entries
    const lateCount = todayLogs.filter((log) => log.status === "LATE").length
    setAbnormalEntries(lateCount)
  }, [joinedLogs])




  return (
    <ProtectedRoute>
      <DashboardLayout>
        <div className="space-y-6">
          <div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
              <p className="text-muted-foreground">Real-time attendance monitoring and analytics</p>
            </div>

          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Registered</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{totalRegistered}</div>
                <p className="text-xs text-muted-foreground">Students + Faculty</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Present Today</CardTitle>
                <CheckCircle className="h-4 w-4 text-green-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{presentToday}</div>
                <p className="text-xs text-muted-foreground">Unique scans today</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Abnormal Entries</CardTitle>
                <AlertCircle className="h-4 w-4 text-red-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{abnormalEntries}</div>
                <p className="text-xs text-muted-foreground">Late arrivals today</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Scans</CardTitle>
                <Activity className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{attendanceLogs.length}</div>
                <p className="text-xs text-muted-foreground">All time records</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Live Attendance Feed</CardTitle>
                <CardDescription>Real-time updates from IoT devices - auto-refreshes on new scans</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <AttendanceTable
                logs={joinedLogs}
              />
            </CardContent>
          </Card>
        </div>
      </DashboardLayout>
    </ProtectedRoute>
  )
}
