"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { database } from "@/lib/firebase"
import { ref, update } from "firebase/database"
import { useToast } from "@/hooks/use-toast"
import { X } from "lucide-react"

type DaySchedule = {
  dayOfWeek: string
  startTime: string
  endTime: string
}

type Schedule = {
  id: string
  subjectCode: string
  classSection: string
  dayOfWeek?: string
  startTime?: string
  endTime?: string
  lateThresholdMinutes: number
  scheduleDays?: DaySchedule[]
}

type Props = {
  schedule: Schedule
  open: boolean
  onOpenChange: (open: boolean) => void
  onSectionChange?: (newSection: string) => void
}

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]

export function EditScheduleDialog({ schedule, open, onOpenChange, onSectionChange }: Props) {
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    subjectCode: "",
    classSection: "",
    lateThresholdMinutes: "10",
  })
  const [selectedDays, setSelectedDays] = useState<DaySchedule[]>([])
  const { toast } = useToast()

  useEffect(() => {
    if (schedule) {
      setFormData({
        subjectCode: schedule.subjectCode || "",
        classSection: schedule.classSection || "",
        lateThresholdMinutes: schedule.lateThresholdMinutes?.toString() || "10",
      })

      // Handle both legacy and new format
      if (schedule.scheduleDays && schedule.scheduleDays.length > 0) {
        setSelectedDays(schedule.scheduleDays)
      } else if (schedule.dayOfWeek && schedule.startTime && schedule.endTime) {
        // Legacy format: convert to new format
        setSelectedDays([{
          dayOfWeek: schedule.dayOfWeek,
          startTime: schedule.startTime,
          endTime: schedule.endTime,
        }])
      } else {
        setSelectedDays([])
      }
    }
  }, [schedule])

  const handleDayToggle = (day: string, checked: boolean) => {
    if (checked) {
      setSelectedDays([...selectedDays, { dayOfWeek: day, startTime: "", endTime: "" }])
    } else {
      setSelectedDays(selectedDays.filter((d) => d.dayOfWeek !== day))
    }
  }

  const handleTimeChange = (day: string, field: "startTime" | "endTime", value: string) => {
    setSelectedDays(selectedDays.map((d) => (d.dayOfWeek === day ? { ...d, [field]: value } : d)))
  }

  const handleRemoveDay = (day: string) => {
    setSelectedDays(selectedDays.filter((d) => d.dayOfWeek !== day))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (selectedDays.length === 0) {
      toast({
        title: "No Days Selected",
        description: "Please select at least one day of the week",
        variant: "destructive",
      })
      return
    }

    const invalidDays = selectedDays.filter((d) => !d.startTime || !d.endTime)
    if (invalidDays.length > 0) {
      toast({
        title: "Missing Time Information",
        description: `Please set start and end times for: ${invalidDays.map((d) => d.dayOfWeek).join(", ")}`,
        variant: "destructive",
      })
      return
    }

    setLoading(true)

    try {
      const scheduleRef = ref(database, `schedules/${schedule.id}`)

      await update(scheduleRef, {
        subjectCode: formData.subjectCode,
        classSection: formData.classSection,
        lateThresholdMinutes: Number.parseInt(formData.lateThresholdMinutes),
        scheduleDays: selectedDays,
        // Clear legacy fields to avoid confusion
        dayOfWeek: null,
        startTime: null,
        endTime: null,
      })

      toast({
        title: "Schedule Updated",
        description: `${formData.subjectCode} has been updated`,
      })

      if (onSectionChange && formData.classSection !== schedule.classSection) {
        onSectionChange(formData.classSection)
      }

      onOpenChange(false)
    } catch (error: any) {
      toast({
        title: "Update Failed",
        description: error.message,
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Schedule</DialogTitle>
          <DialogDescription>Update class schedule and attendance time window</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="subjectCode">Subject Code</Label>
            <Input
              id="subjectCode"
              placeholder="e.g., CS101"
              value={formData.subjectCode}
              onChange={(e) => setFormData({ ...formData, subjectCode: e.target.value })}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="classSection">Class Section</Label>
            <Input
              id="classSection"
              placeholder="e.g., BSCpE-401"
              value={formData.classSection}
              onChange={(e) => setFormData({ ...formData, classSection: e.target.value })}
              required
            />
          </div>

          <div className="space-y-2">
            <Label>Select Days</Label>
            <div className="grid grid-cols-2 gap-2">
              {DAYS.map((day) => (
                <div key={day} className="flex items-center space-x-2">
                  <Checkbox
                    id={day}
                    checked={selectedDays.some((d) => d.dayOfWeek === day)}
                    onCheckedChange={(checked) => handleDayToggle(day, checked as boolean)}
                  />
                  <label htmlFor={day} className="text-sm font-medium cursor-pointer">
                    {day}
                  </label>
                </div>
              ))}
            </div>
          </div>

          {selectedDays.length > 0 && (
            <div className="space-y-3 border rounded-lg p-4 bg-muted/30">
              <Label className="text-base">Set Times for Each Day</Label>
              {selectedDays.map((daySchedule) => (
                <div key={daySchedule.dayOfWeek} className="space-y-2 p-3 border rounded-md bg-background">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium text-sm">{daySchedule.dayOfWeek}</h4>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={() => handleRemoveDay(daySchedule.dayOfWeek)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label htmlFor={`start-${daySchedule.dayOfWeek}`} className="text-xs">
                        Start Time
                      </Label>
                      <Input
                        id={`start-${daySchedule.dayOfWeek}`}
                        type="time"
                        value={daySchedule.startTime}
                        onChange={(e) => handleTimeChange(daySchedule.dayOfWeek, "startTime", e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`end-${daySchedule.dayOfWeek}`} className="text-xs">
                        End Time
                      </Label>
                      <Input
                        id={`end-${daySchedule.dayOfWeek}`}
                        type="time"
                        value={daySchedule.endTime}
                        onChange={(e) => handleTimeChange(daySchedule.dayOfWeek, "endTime", e.target.value)}
                        required
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="lateThreshold">Late Threshold (minutes)</Label>
            <Input
              id="lateThreshold"
              type="number"
              min="0"
              max="60"
              placeholder="10"
              value={formData.lateThresholdMinutes}
              onChange={(e) => setFormData({ ...formData, lateThresholdMinutes: e.target.value })}
              required
            />
            <p className="text-xs text-muted-foreground">
              Students arriving within this time after start will be marked as late
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Updating..." : "Update Schedule"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
