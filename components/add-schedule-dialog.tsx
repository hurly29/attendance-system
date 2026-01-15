"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { database } from "@/lib/firebase"
import { ref, push, set } from "firebase/database"
import { useToast } from "@/hooks/use-toast"
import { X } from "lucide-react"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

type DaySchedule = {
  dayOfWeek: string
  startTime: string
  endTime: string
}

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]

const generateClassSections = () => {
  const sections: string[] = []
  const programs = ["BSEE", "BSCpE"]
  const years = [1, 2, 3, 4]
  const semesters = ["01", "02"]
  const sectionLetters = ["A", "B", "C"]

  programs.forEach((program) => {
    years.forEach((year) => {
      semesters.forEach((semester) => {
        const yearSemester = `${year}${semester}`

        sectionLetters.forEach((letter) => {
          sections.push(`${program}-${yearSemester} ${letter}`)
        })

        if (program === "BSCpE") {
          sections.push(`${program}-${yearSemester} NIGHT`)
        }
      })
    })
  })

  return sections
}

const CLASS_SECTIONS = generateClassSections()

export function AddScheduleDialog({ open, onOpenChange }: Props) {
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    subjectCode: "",
    classSection: "",
    lateThresholdMinutes: "10",
  })
  const [selectedDays, setSelectedDays] = useState<DaySchedule[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [filteredSections, setFilteredSections] = useState<string[]>(CLASS_SECTIONS)

  const { toast } = useToast()

  const updateFilteredSections = (value: string) => {
    const filtered = CLASS_SECTIONS.filter((section) => section.toLowerCase().includes(value.toLowerCase()))
    setFilteredSections(filtered)
    setShowSuggestions(value.length > 0 && filtered.length > 0)
  }

  const handleClassSectionChange = (value: string) => {
    setFormData({ ...formData, classSection: value })
    updateFilteredSections(value)
  }

  const handleSectionSelect = (section: string) => {
    setFormData({ ...formData, classSection: section })
    setShowSuggestions(false)
  }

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
      const schedulesRef = ref(database, "schedules")
      const newScheduleRef = push(schedulesRef)

      await set(newScheduleRef, {
        subjectCode: formData.subjectCode,
        classSection: formData.classSection,
        lateThresholdMinutes: Number.parseInt(formData.lateThresholdMinutes),
        scheduleDays: selectedDays,
      })

      toast({
        title: "Schedule Created",
        description: `${formData.subjectCode} schedule has been added for ${selectedDays.length} day(s)`,
      })

      setFormData({
        subjectCode: "",
        classSection: "",
        lateThresholdMinutes: "10",
      })
      setSelectedDays([])
      setShowSuggestions(false)
      setFilteredSections(CLASS_SECTIONS)
      onOpenChange(false)
    } catch (error: any) {
      toast({
        title: "Failed to Create Schedule",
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
          <DialogTitle>Add New Schedule</DialogTitle>
          <DialogDescription>Create a new class schedule with attendance time window</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="subjectCode">Subject Code</Label>
            <Input
              id="subjectCode"
              placeholder="e.g., CS101, MATH201"
              value={formData.subjectCode}
              onChange={(e) => setFormData({ ...formData, subjectCode: e.target.value })}
              required
            />
          </div>

          <div className="space-y-2 relative">
            <Label htmlFor="classSection">Class Section</Label>
            <Input
              id="classSection"
              placeholder="Type or select a class section (e.g., BSEE-101 A)"
              value={formData.classSection}
              onChange={(e) => handleClassSectionChange(e.target.value)}
              onFocus={() => updateFilteredSections(formData.classSection)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
              required
            />

            {showSuggestions && (
              <div className="absolute z-50 w-full mt-1 bg-background border rounded-md shadow-lg max-h-[300px] overflow-auto">
                {filteredSections.map((section) => (
                  <button
                    key={section}
                    type="button"
                    className="w-full px-3 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground cursor-pointer"
                    onMouseDown={(e) => {
                      e.preventDefault()
                      handleSectionSelect(section)
                    }}
                  >
                    {section}
                  </button>
                ))}
              </div>
            )}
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
              {loading ? "Creating..." : "Create Schedule"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
