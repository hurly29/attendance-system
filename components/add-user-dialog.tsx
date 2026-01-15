"use client"

import { useState, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Checkbox } from "@/components/ui/checkbox"
import { database } from "@/lib/firebase"
import { ref, push, set, remove } from "firebase/database"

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

interface AddUserDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultType?: "student" | "faculty"
  prefilledUid?: string
}

export function AddUserDialog({ open, onOpenChange, defaultType = "student", prefilledUid = "" }: AddUserDialogProps) {
  const [userType, setUserType] = useState(defaultType)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [filteredSections, setFilteredSections] = useState<string[]>(CLASS_SECTIONS)

  const [studentData, setStudentData] = useState({
    name: "",
    studentId: "",
    section: "",
    universityEmail: "",
    uid: "",
  })

  const [facultyData, setFacultyData] = useState({
    name: "",
    department: "",
    universityEmail: "",
    uid: "",
    schedule: "",
  })

  const [selectedDays, setSelectedDays] = useState<string[]>([])
  const [startTime, setStartTime] = useState("")
  const [endTime, setEndTime] = useState("")

  useEffect(() => {
    setUserType(defaultType)
  }, [defaultType])

  useEffect(() => {
    if (prefilledUid) {
      setStudentData((prev) => ({ ...prev, uid: prefilledUid }))
      setFacultyData((prev) => ({ ...prev, uid: prefilledUid }))
    }
  }, [prefilledUid])

  const resetForms = () => {
    setStudentData({
      name: "",
      studentId: "",
      section: "",
      universityEmail: "",
      uid: "",
    })
    setFacultyData({
      name: "",
      department: "",
      universityEmail: "",
      uid: "",
      schedule: "",
    })
    setSelectedDays([])
    setStartTime("")
    setEndTime("")
    setError("")
    setSuccess("")
    setShowSuggestions(false)
    setFilteredSections(CLASS_SECTIONS)
  }

  const cleanupUnregisteredUid = async (uid: string) => {
    try {
      const unregisterRef = ref(database, `unregister/${uid}`)
      await remove(unregisterRef)
    } catch (err) {
      console.error("[v0] Failed to cleanup unregistered UID:", err)
    }
  }

  const updateFilteredSections = (value: string) => {
    const filtered = CLASS_SECTIONS.filter((section) => section.toLowerCase().includes(value.toLowerCase()))
    setFilteredSections(filtered)
    setShowSuggestions(value.length > 0 && filtered.length > 0)
  }

  const handleSectionChange = (value: string) => {
    setStudentData({ ...studentData, section: value })
    updateFilteredSections(value)
  }

  const handleSectionSelect = (section: string) => {
    setStudentData({ ...studentData, section })
    setShowSuggestions(false)
  }

  const handleAddStudent = async () => {
    if (!studentData.name || !studentData.studentId || !studentData.section || !studentData.uid) {
      setError("Please fill in all required fields")
      return
    }

    setLoading(true)
    setError("")

    try {
      const studentRef = ref(database, `students/${studentData.uid}`)

      await set(studentRef, {
        name: studentData.name,
        studentId: studentData.studentId,
        section: studentData.section,
        universityEmail: studentData.universityEmail,
        uid: studentData.uid,
        role: "student",
      })

      await cleanupUnregisteredUid(studentData.uid)

      setSuccess("Student added successfully!")
      setTimeout(() => {
        resetForms()
        onOpenChange(false)
      }, 1500)
    } catch (err: any) {
      setError(err.message || "Failed to add student")
    } finally {
      setLoading(false)
    }
  }

  const handleAddFaculty = async () => {
    if (!facultyData.name || !facultyData.department || !facultyData.uid) {
      setError("Please fill in all required fields")
      return
    }

    // Construct schedule
    let schedule = ""
    if (selectedDays.length > 0 && startTime && endTime) {
      const sortedDays = selectedDays.sort()
      const daysStr = sortedDays.join(',')
      schedule = `${daysStr} ${startTime}-${endTime}`
    }

    setLoading(true)
    setError("")

    try {
      const facultyRef = ref(database, `faculty/${facultyData.uid}`)

      await set(facultyRef, {
        name: facultyData.name,
        department: facultyData.department,
        universityEmail: facultyData.universityEmail,
        uid: facultyData.uid,
        schedule: schedule,
        role: "faculty",
      })

      await cleanupUnregisteredUid(facultyData.uid)

      setSuccess("Faculty member added successfully!")
      setTimeout(() => {
        resetForms()
        onOpenChange(false)
      }, 1500)
    } catch (err: any) {
      setError(err.message || "Failed to add faculty member")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Add New User</DialogTitle>
          <DialogDescription>Register a new student or faculty member in the system</DialogDescription>
        </DialogHeader>

        <Tabs value={userType} onValueChange={(value) => setUserType(value as "student" | "faculty")}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="student">Student</TabsTrigger>
            <TabsTrigger value="faculty">Faculty</TabsTrigger>
          </TabsList>

          <TabsContent value="student" className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            {success && (
              <Alert>
                <AlertDescription>{success}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label htmlFor="student-name">
                Full Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="student-name"
                placeholder="John Doe"
                value={studentData.name}
                onChange={(e) => setStudentData({ ...studentData, name: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="student-id">
                Student ID <span className="text-destructive">*</span>
              </Label>
              <Input
                id="student-id"
                placeholder="S12345"
                value={studentData.studentId}
                onChange={(e) => setStudentData({ ...studentData, studentId: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="university-email">Email</Label>
              <Input
                id="university-email"
                type="email"
                placeholder="student@university.edu"
                value={studentData.universityEmail}
                onChange={(e) => setStudentData({ ...studentData, universityEmail: e.target.value })}
              />
            </div>

            <div className="space-y-2 relative">
              <Label htmlFor="section">Section</Label>
              <Input
                id="section"
                placeholder="Type or select a class section (e.g., BSEE-101 A)"
                value={studentData.section}
                onChange={(e) => handleSectionChange(e.target.value)}
                onFocus={() => updateFilteredSections(studentData.section)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
              />

              {showSuggestions && (
                <div className="absolute z-50 w-full mt-1 bg-background border rounded-md shadow-lg max-h-[200px] overflow-auto">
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
              <Label htmlFor="student-rfid">
                RFID UID <span className="text-destructive">*</span>
              </Label>
              <Input
                id="student-rfid"
                placeholder="AB:CD:EF:12:34:56"
                value={studentData.uid}
                onChange={(e) => setStudentData({ ...studentData, uid: e.target.value })}
              />
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button onClick={handleAddStudent} disabled={loading}>
                {loading ? "Adding..." : "Add Student"}
              </Button>
            </DialogFooter>
          </TabsContent>

          <TabsContent value="faculty" className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            {success && (
              <Alert>
                <AlertDescription>{success}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label htmlFor="faculty-name">
                Full Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="faculty-name"
                placeholder="Dr. Jane Smith"
                value={facultyData.name}
                onChange={(e) => setFacultyData({ ...facultyData, name: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="department">
                Department <span className="text-destructive">*</span>
              </Label>
              <Input
                id="department"
                placeholder="Computer Science"
                value={facultyData.department}
                onChange={(e) => setFacultyData({ ...facultyData, department: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="faculty-email">Email</Label>
              <Input
                id="faculty-email"
                type="email"
                placeholder="faculty@university.edu"
                value={facultyData.universityEmail}
                onChange={(e) => setFacultyData({ ...facultyData, universityEmail: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="faculty-rfid">
                RFID UID <span className="text-destructive">*</span>
              </Label>
              <Input
                id="faculty-rfid"
                placeholder="AB:CD:EF:12:34:56"
                value={facultyData.uid}
                onChange={(e) => setFacultyData({ ...facultyData, uid: e.target.value })}
              />
            </div>

            <div className="space-y-4">
              <div>
                <Label>Days of the Week</Label>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
                    <div key={day} className="flex items-center space-x-2">
                      <Checkbox
                        id={`day-${day}`}
                        checked={selectedDays.includes(day)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setSelectedDays([...selectedDays, day])
                          } else {
                            setSelectedDays(selectedDays.filter(d => d !== day))
                          }
                        }}
                      />
                      <Label htmlFor={`day-${day}`} className="text-sm">{day}</Label>
                    </div>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="start-time">Start Time</Label>
                  <Input
                    id="start-time"
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="end-time">End Time</Label>
                  <Input
                    id="end-time"
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button onClick={handleAddFaculty} disabled={loading}>
                {loading ? "Adding..." : "Add Faculty"}
              </Button>
            </DialogFooter>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
