"use client"

import { useState, useEffect, useMemo } from "react"
import { ProtectedRoute } from "@/components/protected-route"
import { DashboardLayout } from "@/components/dashboard-layout"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { database } from "@/lib/firebase"
import { ref, onValue, off, remove } from "firebase/database"
import { useAttendance } from "@/contexts/attendance-context"
import { AttendanceTable } from "@/components/attendance-table"
import { AttendanceStats } from "@/components/attendance-stats"

interface AttendanceLog {
  id: string
  uid: string
  status: "PRESENT" | "LATE" | "ABSENT" | "EXTREMELY_LATE" | "INVALID" | "NO_CLASS"
  timestamp: string
  subject?: string 
  subjectName?: string // Added legacy support
  section?: string
  day_of_week?: string
}

interface JoinedAttendanceLog extends AttendanceLog {
  name: string
  classSection: string
  subject: string 
  type: "STUDENT" | "FACULTY"
}

type Schedule = {
  id: string
  subjectCode: string
  classSection: string
  lateThresholdMinutes: number
  scheduleDays: Array<{
    dayOfWeek: string
    startTime: string
    endTime: string
  }>
}

export default function AttendanceMonitorPage() {
  const { attendanceLogs } = useAttendance()
  const [dateFilteredLogs, setDateFilteredLogs] = useState<AttendanceLog[]>([])
  const [filters, setFilters] = useState({
    type: "ALL",
    dateFilter: "TODAY",
    subject: "ALL",
  })
  const [selectedLogs, setSelectedLogs] = useState<Set<string>>(new Set())
  const [students, setStudents] = useState<Record<string, any>>({})
  const [faculty, setFaculty] = useState<Record<string, any>>({})
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [schedules, setSchedules] = useState<Schedule[]>([])

  useEffect(() => {
    // Fetch students, faculty, schedules
    const studentsRef = ref(database, "students")
    const facultyRef = ref(database, "faculty")
    const schedulesRef = ref(database, "schedules")

    const studentsListener = onValue(studentsRef, (snapshot) => {
      setStudents(snapshot.val() || {})
    })

    const facultyListener = onValue(facultyRef, (snapshot) => {
      setFaculty(snapshot.val() || {})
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

  // Reset subject filter when switching to faculty
  useEffect(() => {
    if (filters.type === "FACULTY" && filters.subject !== "ALL") {
      setFilters(prev => ({ ...prev, subject: "ALL" }))
    }
  }, [filters.type])

  // First, filter by date only
  useEffect(() => {
    let filtered = [...attendanceLogs]

    // Filter by date
    const now = new Date()

    if (filters.dateFilter === "TODAY") {
      const todayStr = now.toDateString()
      filtered = filtered.filter((log) => new Date(log.timestamp).toDateString() === todayStr)
    } else if (filters.dateFilter === "WEEK") {
      const weekAgo = new Date(now)
      weekAgo.setDate(now.getDate() - 7)
      filtered = filtered.filter((log) => new Date(log.timestamp) >= weekAgo)
    } else if (filters.dateFilter === "MONTH") {
      const monthAgo = new Date(now)
      monthAgo.setDate(now.getDate() - 30)
      filtered = filtered.filter((log) => new Date(log.timestamp) >= monthAgo)
    }

    // Sort by newest first
    filtered.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    setDateFilteredLogs(filtered)
  }, [attendanceLogs, filters.dateFilter])

  const joinedLogs = useMemo(() => {
    return dateFilteredLogs.map(log => {
      let name = "Unknown";
      let type: "STUDENT" | "FACULTY" = "STUDENT";
      let classSection = "N/A";
      
      // 1. Determine Identity & Type
      const student = students[log.uid];
      const fac = faculty[log.uid];

      if (student) {
        name = student.name;
        type = "STUDENT";
        // Default to student profile section
        classSection = student.section;
      } else if (fac) {
        name = fac.name;
        type = "FACULTY";
        classSection = fac.department;
      }

      // 2. Override Section if available in the Log (From ESP32)
      if (log.section && log.section !== "N/A") {
        classSection = log.section;
      }

      // 3. Get Subject (CRITICAL FIX HERE)
      // Check 'subject' (New code) OR 'subjectName' (Legacy code)
      const subject = log.subject || (log as any).subjectName || "N/A";

      // 4. Get Status
      const status = log.status || "NO_CLASS";

      return {
        ...log,
        status,
        name,
        type,
        classSection,
        subject, // Now correctly contains the value from either field
      } as JoinedAttendanceLog;
    });
  }, [dateFilteredLogs, students, faculty])

  const uniqueSubjects = useMemo(() => {
    return Array.from(new Set(joinedLogs.map(log => log.subject).filter(s => s && s !== "N/A"))).sort()
  }, [joinedLogs])

  const joinedFilteredLogs = useMemo(() => {
    let filtered = [...joinedLogs]

    // Filter by type
    if (filters.type !== "ALL") {
      filtered = filtered.filter((log) => log.type === filters.type)
    }


    // Filter by subject
    if (filters.subject !== "ALL") {
      filtered = filtered.filter((log) => log.subject === filters.subject)
    }

    return filtered
  }, [joinedLogs, filters.type, filters.subject])

  const handleSelect = (id: string) => {
    setSelectedLogs(prev => {
      const newSet = new Set(prev)
      if (newSet.has(id)) newSet.delete(id)
      else newSet.add(id)
      return newSet
    })
  }

  const handleSelectAll = () => {
    if (selectedLogs.size === joinedFilteredLogs.length) {
      setSelectedLogs(new Set())
    } else {
      setSelectedLogs(new Set(joinedFilteredLogs.map(log => log.id)))
    }
  }

  const handleDeleteSelected = async () => {
    if (confirm(`Delete ${selectedLogs.size} attendance logs?`)) {
      const promises = Array.from(selectedLogs).map(id => remove(ref(database, `attendance_logs/${id}`)))
      await Promise.all(promises)
      setSelectedLogs(new Set())
    }
  }

  const handleExportReport = () => {
    // Filter by date range based on current filter
    let filteredLogs = [...attendanceLogs]
    const now = new Date()

    if (filters.dateFilter === "TODAY") {
      const todayStr = now.toDateString()
      filteredLogs = filteredLogs.filter((log) => new Date(log.timestamp).toDateString() === todayStr)
    } else if (filters.dateFilter === "WEEK") {
      const weekAgo = new Date(now)
      weekAgo.setDate(now.getDate() - 7)
      filteredLogs = filteredLogs.filter((log) => new Date(log.timestamp) >= weekAgo)
    } else if (filters.dateFilter === "MONTH") {
      const monthAgo = new Date(now)
      monthAgo.setDate(now.getDate() - 30)
      filteredLogs = filteredLogs.filter((log) => new Date(log.timestamp) >= monthAgo)
    }

    // If a specific subject is selected, filter by it
    if (filters.subject !== "ALL") {
      filteredLogs = filteredLogs.filter(log => {
        const logSubject = log.subject || (log as any).subjectName || "N/A"
        return logSubject === filters.subject
      })
    }

    // Join with user data
    const joinedExportLogs = filteredLogs.map(log => {
      const student = students[log.uid]
      const fac = faculty[log.uid]
      const name = student?.name || fac?.name || "Unknown"
      const section = log.section || student?.section || fac?.department || "N/A"
      const subject = log.subject || (log as any).subjectName || "N/A"
      const type = student ? "STUDENT" : fac ? "FACULTY" : "STUDENT"

      return {
        ...log,
        name,
        type,
        classSection: section,
        subject,
      }
    })

    // Filter by type if specified
    let exportFilteredLogs = joinedExportLogs
    if (filters.type !== "ALL") {
      exportFilteredLogs = joinedExportLogs.filter(log => log.type === filters.type)
    }

    // Sort by type, then by subject (for students) or department (for faculty), then by name
    const sortedLogs = [...exportFilteredLogs].sort((a, b) => {
      if (a.type !== b.type) {
        return a.type.localeCompare(b.type)
      }
      const sortKeyA = a.type === "FACULTY" ? a.classSection : a.subject
      const sortKeyB = b.type === "FACULTY" ? b.classSection : b.subject
      if (sortKeyA !== sortKeyB) {
        return sortKeyA.localeCompare(sortKeyB)
      }
      return a.name.localeCompare(b.name)
    })

    const csvContent = [
      ['Name', 'Type', 'Subject', 'Section', 'RFID UID', 'Status', 'Timestamp'],
      ...sortedLogs.map(log => [
        log.name,
        log.type,
        log.subject,
        log.classSection,
        log.uid,
        log.status,
        new Date(log.timestamp).toLocaleString('en-US', { timeZone: 'Asia/Manila' })
      ])
    ].map(row => row.map(field => `"${field}"`).join(',')).join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    link.setAttribute('href', url)
    const subjectName = filters.subject === "ALL" ? "all-subjects" : filters.subject.replace(/\s+/g, '-')
    const dateRange = filters.dateFilter.toLowerCase()
    link.setAttribute('download', `attendance-${dateRange}-${subjectName}-${new Date().toISOString().split('T')[0]}.csv`)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <ProtectedRoute>
      <DashboardLayout>
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Attendance Monitor</h1>
              <p className="text-muted-foreground">Advanced filtering and analytics for attendance records</p>
            </div>
          </div>

          <AttendanceStats logs={joinedFilteredLogs} />


          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Attendance Records</CardTitle>
                  <CardDescription>
                    Showing {joinedFilteredLogs.length} of {attendanceLogs.length} total records
                  </CardDescription>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Select value={filters.type} onValueChange={(value) => setFilters(prev => ({ ...prev, type: value })) }>
                    <SelectTrigger className="w-full sm:w-40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All Users</SelectItem>
                      <SelectItem value="STUDENT">Students Only</SelectItem>
                      <SelectItem value="FACULTY">Faculty Only</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={filters.dateFilter} onValueChange={(value) => setFilters(prev => ({ ...prev, dateFilter: value })) }>
                    <SelectTrigger className="w-full sm:w-40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="TODAY">Today</SelectItem>
                      <SelectItem value="WEEK">Last 7 Days</SelectItem>
                      <SelectItem value="MONTH">Last 30 Days</SelectItem>
                      <SelectItem value="ALL">All Time</SelectItem>
                    </SelectContent>
                  </Select>
                  {filters.type !== "FACULTY" && (
                    <Select value={filters.subject} onValueChange={(value) => setFilters(prev => ({ ...prev, subject: value })) }>
                      <SelectTrigger className="w-full sm:w-40">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">All Subjects</SelectItem>
                        {uniqueSubjects.map((subject) => (
                          <SelectItem key={subject} value={subject}>
                            {subject}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  <Button onClick={handleExportReport} variant="outline" size="sm" className="w-full sm:w-auto">
                    Export Report
                  </Button>
                  {selectedLogs.size > 0 && (
                    <Button onClick={handleDeleteSelected} variant="destructive" size="sm" className="w-full sm:w-auto">
                      Delete Selected ({selectedLogs.size})
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <AttendanceTable
                logs={joinedFilteredLogs}
                selected={selectedLogs}
                onSelect={handleSelect}
                onSelectAll={handleSelectAll}
              />
            </CardContent>
          </Card>
        </div>
      </DashboardLayout>
    </ProtectedRoute>
  )
}