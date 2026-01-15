"use client"

import { useState, useEffect, useMemo } from "react"
import { DashboardLayout } from "@/components/dashboard-layout"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Plus, Pencil, Trash2, Clock } from "lucide-react"
import { database } from "@/lib/firebase"
import { ref, onValue, remove } from "firebase/database"
import { AddScheduleDialog } from "@/components/add-schedule-dialog"
import { EditScheduleDialog } from "@/components/edit-schedule-dialog"
import { useToast } from "@/hooks/use-toast"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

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
  // Legacy fields for backward compatibility
  dayOfWeek?: string
  startTime?: string
  endTime?: string
}

export default function SchedulesPage() {
  const [schedules, setSchedules] = useState<Schedule[]>([])
  const [selectedSection, setSelectedSection] = useState<string>("all")
  const [showAddDialog, setShowAddDialog] = useState(false)
  const [editingSchedule, setEditingSchedule] = useState<Schedule | null>(null)
  const [deleteSchedule, setDeleteSchedule] = useState<Schedule | null>(null)
  const [mounted, setMounted] = useState(false)
  const { toast } = useToast()

  useEffect(() => {
    setMounted(true)
  }, [])

  const uniqueSections = useMemo(() => {
    const sections = new Set(schedules.map(s => s.classSection))
    return Array.from(sections).sort()
  }, [schedules])

  const filteredSchedules = useMemo(() => {
    if (!selectedSection || selectedSection === "all") return schedules
    return schedules.filter(s => s.classSection === selectedSection)
  }, [schedules, selectedSection])

  useEffect(() => {
    const schedulesRef = ref(database, "schedules")
    const unsubscribe = onValue(schedulesRef, (snapshot) => {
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

    return () => unsubscribe()
  }, [])

  const handleDelete = async () => {
    if (!deleteSchedule) return

    try {
      await remove(ref(database, `schedules/${deleteSchedule.id}`))
      toast({
        title: "Schedule Deleted",
        description: `${deleteSchedule.subjectCode} has been removed`,
      })
    } catch (error: any) {
      toast({
        title: "Delete Failed",
        description: error.message,
        variant: "destructive",
      })
    } finally {
      setDeleteSchedule(null)
    }
  }

  const formatTime = (time: string) => {
    const [hours, minutes] = time.split(":")
    const hour = Number.parseInt(hours)
    const ampm = hour >= 12 ? "PM" : "AM"
    const displayHour = hour % 12 || 12
    return `${displayHour}:${minutes} ${ampm}`
  }

  if (!mounted) {
    return null
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Class Schedules</h1>
            <p className="text-muted-foreground">Manage class timings and attendance windows</p>
          </div>
          <Button onClick={() => setShowAddDialog(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Schedule
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Filter Schedules by Section
            </CardTitle>
            <CardDescription>Select a class section to view its schedules</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <Label htmlFor="section-filter">Class Section</Label>
              <Select value={selectedSection} onValueChange={setSelectedSection}>
                <SelectTrigger id="section-filter">
                  <SelectValue placeholder="Select a section" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Sections</SelectItem>
                  {uniqueSections.map((section) => (
                    <SelectItem key={section} value={section}>
                      {section}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              {selectedSection ? `Schedules for ${selectedSection}` : "All Class Schedules"}
            </CardTitle>
            <CardDescription>
              {selectedSection
                ? `Showing schedules for ${selectedSection}`
                : "All class schedules with attendance time windows"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {filteredSchedules.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                {selectedSection ? (
                  <>
                    <Clock className="h-12 w-12 text-muted-foreground mb-4" />
                    <p className="text-lg font-medium">No classes scheduled for {selectedSection}</p>
                    <p className="text-sm text-muted-foreground mb-4">
                      No schedules found for the selected section
                    </p>
                  </>
                ) : (
                  <>
                    <Clock className="h-12 w-12 text-muted-foreground mb-4" />
                    <p className="text-lg font-medium">No schedules yet</p>
                    <p className="text-sm text-muted-foreground mb-4">
                      Add your first class schedule to start tracking attendance
                    </p>
                    <Button onClick={() => setShowAddDialog(true)}>
                      <Plus className="mr-2 h-4 w-4" />
                      Create Schedule
                    </Button>
                  </>
                )}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Subject</TableHead>
                    <TableHead>Section</TableHead>
                    <TableHead>Days & Times</TableHead>
                    <TableHead>Late Window</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSchedules.map((schedule) => (
                    <TableRow key={schedule.id}>
                      <TableCell className="font-medium">{schedule.subjectCode}</TableCell>
                      <TableCell>{schedule.classSection}</TableCell>
                      <TableCell>
                        {schedule.scheduleDays ? (
                          <div className="space-y-1">
                            {schedule.scheduleDays.map((day, idx) => (
                              <div key={idx} className="text-sm">
                                <span className="font-medium">{day.dayOfWeek}:</span> {formatTime(day.startTime)} -{" "}
                                {formatTime(day.endTime)}
                              </div>
                            ))}
                          </div>
                        ) : (
                          // Legacy format support
                          <div className="text-sm">
                            <span className="font-medium">{schedule.dayOfWeek}:</span> {formatTime(schedule.startTime!)}{" "}
                            - {formatTime(schedule.endTime!)}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>{schedule.lateThresholdMinutes} mins</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="icon" onClick={() => setEditingSchedule(schedule)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => setDeleteSchedule(schedule)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <AddScheduleDialog open={showAddDialog} onOpenChange={setShowAddDialog} />

      {editingSchedule && (
        <EditScheduleDialog
          schedule={editingSchedule}
          open={!!editingSchedule}
          onOpenChange={(open) => !open && setEditingSchedule(null)}
          onSectionChange={setSelectedSection}
        />
      )}

      <AlertDialog open={!!deleteSchedule} onOpenChange={() => setDeleteSchedule(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Schedule</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete {deleteSchedule?.subjectCode} ({deleteSchedule?.classSection})? This
              action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  )
}
