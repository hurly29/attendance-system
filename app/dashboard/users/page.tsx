"use client"

import { useState, useEffect } from "react"
import { ProtectedRoute } from "@/components/protected-route"
import { DashboardLayout } from "@/components/dashboard-layout"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Plus, Users, GraduationCap } from "lucide-react"
import { database } from "@/lib/firebase"
import { ref, onValue, off } from "firebase/database"
import { AddUserDialog } from "@/components/add-user-dialog"
import { UserTable } from "@/components/user-table"
import { UnregisteredCards } from "@/components/unregistered-cards"

export interface Student {
  id: string
  name: string
  studentId: string
  section: string
  universityEmail: string
  uid: string
  role: string
}

export interface Faculty {
  id: string
  name: string
  department: string
  universityEmail: string
  uid: string
  schedule?: string
  role: string
}

export default function UsersPage() {
  const [students, setStudents] = useState<Student[]>([])
  const [faculty, setFaculty] = useState<Faculty[]>([])
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [activeTab, setActiveTab] = useState("students")
  const [prefilledUid, setPrefilledUid] = useState<string>("")

  useEffect(() => {
    const studentsRef = ref(database, "students")
    const facultyRef = ref(database, "faculty")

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

    return () => {
      off(studentsRef)
      off(facultyRef)
    }
  }, [])

  const handleRegisterClick = (uid: string) => {
    setPrefilledUid(uid)
    setActiveTab("students")
    setIsAddDialogOpen(true)
  }

  return (
    <ProtectedRoute>
      <DashboardLayout>
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">User Directory</h1>
              <p className="text-muted-foreground">Manage students and faculty members</p>
            </div>
            <Button onClick={() => setIsAddDialogOpen(true)} className="self-start sm:self-auto">
              <Plus className="mr-2 h-4 w-4" />
              Add New User
            </Button>
          </div>

          <UnregisteredCards onRegisterClick={handleRegisterClick} />

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Students</CardTitle>
                <GraduationCap className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{students.length}</div>
                <p className="text-xs text-muted-foreground">Registered in the system</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Faculty</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{faculty.length}</div>
                <p className="text-xs text-muted-foreground">Registered in the system</p>
              </CardContent>
            </Card>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
            <TabsList>
              <TabsTrigger value="students">Students</TabsTrigger>
              <TabsTrigger value="faculty">Faculty</TabsTrigger>
            </TabsList>

            <TabsContent value="students" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Students List</CardTitle>
                  <CardDescription>View and manage all registered students</CardDescription>
                </CardHeader>
                <CardContent>
                  <UserTable data={students} type="student" />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="faculty" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Faculty List</CardTitle>
                  <CardDescription>View and manage all registered faculty members</CardDescription>
                </CardHeader>
                <CardContent>
                  <UserTable data={faculty} type="faculty" />
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>

        <AddUserDialog
          open={isAddDialogOpen}
          onOpenChange={(open) => {
            setIsAddDialogOpen(open)
            if (!open) setPrefilledUid("")
          }}
          defaultType={activeTab as "student" | "faculty"}
          prefilledUid={prefilledUid}
        />
      </DashboardLayout>
    </ProtectedRoute>
  )
}
