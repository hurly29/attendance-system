"use client"

import type { Student, Faculty } from "@/app/dashboard/users/page"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Pencil, Trash2 } from "lucide-react"
import { database } from "@/lib/firebase"
import { ref, remove } from "firebase/database"
import { useState } from "react"
import { EditUserDialog } from "@/components/edit-user-dialog"

interface UserTableProps {
  data: Student[] | Faculty[]
  type: "student" | "faculty"
}

export function UserTable({ data, type }: UserTableProps) {
  const [editingUser, setEditingUser] = useState<Student | Faculty | null>(null)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)

  const handleDelete = async (userId: string, userName: string) => {
    if (confirm(`Are you sure you want to delete ${userName}? This action cannot be undone.`)) {
      try {
        const userRef = ref(database, `${type === "student" ? "students" : "faculty"}/${userId}`)
        await remove(userRef)
        alert(`${userName} has been deleted successfully.`)
      } catch (error) {
        console.error("Error deleting user:", error)
        alert("Failed to delete user. Please try again.")
      }
    }
  }

  const handleEdit = (user: Student | Faculty) => {
    setEditingUser(user)
    setIsEditDialogOpen(true)
  }

  if (data.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        No {type === "student" ? "students" : "faculty members"} registered yet
      </div>
    )
  }

  if (type === "student") {
    const students = data as Student[]
    return (
      <>
        <div className="rounded-md border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Student ID</TableHead>
                <TableHead>Section</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>RFID UID</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.map((student) => (
                <TableRow key={student.id}>
                  <TableCell className="font-medium">{student.name}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{student.studentId}</Badge>
                  </TableCell>
                  <TableCell>{student.section}</TableCell>
                  <TableCell>{student.universityEmail || "-"}</TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="font-mono text-xs">
                      {student.uid}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" size="icon" onClick={() => handleEdit(student)} className="h-8 w-8">
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(student.id, student.name)}
                        className="h-8 w-8 text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {editingUser && (
          <EditUserDialog
            open={isEditDialogOpen}
            onOpenChange={setIsEditDialogOpen}
            user={editingUser as Student}
            type="student"
          />
        )}
      </>
    )
  }

  const faculty = data as Faculty[]
  return (
    <>
      <div className="rounded-md border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>RFID UID</TableHead>
              <TableHead>Schedule</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {faculty.map((member) => (
              <TableRow key={member.id}>
                <TableCell className="font-medium">{member.name}</TableCell>
                <TableCell>{member.department}</TableCell>
                <TableCell>{member.universityEmail || "-"}</TableCell>
                <TableCell>
                  <Badge variant="secondary" className="font-mono text-xs">
                    {member.uid}
                  </Badge>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">{member.schedule || "-"}</TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" size="icon" onClick={() => handleEdit(member)} className="h-8 w-8">
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(member.id, member.name)}
                      className="h-8 w-8 text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {editingUser && (
        <EditUserDialog
          open={isEditDialogOpen}
          onOpenChange={setIsEditDialogOpen}
          user={editingUser as Faculty}
          type="faculty"
        />
      )}
    </>
  )
}
