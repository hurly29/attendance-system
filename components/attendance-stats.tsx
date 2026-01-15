"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { TrendingUp, TrendingDown, Clock, Users } from "lucide-react"

interface AttendanceLog {
  id: string
  name: string
  uid: string
  type: "STUDENT" | "FACULTY"
  status: "PRESENT" | "LATE" | "ABSENT" | "EXTREMELY_LATE" | "INVALID" | "NO_CLASS"
  timestamp: string
}

interface AttendanceStatsProps {
  logs: AttendanceLog[]
}

export function AttendanceStats({ logs }: AttendanceStatsProps) {
  const totalScans = logs.length
  const presentCount = logs.filter((log) => log.status === "PRESENT").length
  const lateCount = logs.filter((log) => log.status === "LATE").length
  const studentScans = logs.filter((log) => log.type === "STUDENT").length
  const facultyScans = logs.filter((log) => log.type === "FACULTY").length

  const presentPercentage = totalScans > 0 ? ((presentCount / totalScans) * 100).toFixed(1) : "0"
  const latePercentage = totalScans > 0 ? ((lateCount / totalScans) * 100).toFixed(1) : "0"

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Scans</CardTitle>
          <Users className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{totalScans}</div>
          <p className="text-xs text-muted-foreground">
            {studentScans} students, {facultyScans} faculty
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">On Time</CardTitle>
          <TrendingUp className="h-4 w-4 text-green-600" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{presentCount}</div>
          <p className="text-xs text-muted-foreground">{presentPercentage}% of total scans</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Late Arrivals</CardTitle>
          <TrendingDown className="h-4 w-4 text-red-600" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{lateCount}</div>
          <p className="text-xs text-muted-foreground">{latePercentage}% of total scans</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Unique Users</CardTitle>
          <Clock className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{new Set(logs.map((log) => log.uid)).size}</div>
          <p className="text-xs text-muted-foreground">Distinct RFID scans</p>
        </CardContent>
      </Card>
    </div>
  )
}
