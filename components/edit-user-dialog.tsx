"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { Student, Faculty } from "@/app/dashboard/users/page"
import { database } from "@/lib/firebase"
import { ref, update } from "firebase/database"

interface EditUserDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: Student | Faculty
  type: "student" | "faculty"
}

export function EditUserDialog({ open, onOpenChange, user, type }: EditUserDialogProps) {
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState<any>({})

  useEffect(() => {
    if (user) {
      setFormData(user)
    }
  }, [user])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const userRef = ref(database, `${type === "student" ? "students" : "faculty"}/${user.id}`)
      const updateData = { ...formData }
      delete updateData.id // Don't update the ID field

      await update(userRef, updateData)
      alert("User updated successfully!")
      onOpenChange(false)
    } catch (error) {
      console.error("Error updating user:", error)
      alert("Failed to update user. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (field: string, value: string) => {
    setFormData((prev: any) => ({ ...prev, [field]: value }))
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit {type === "student" ? "Student" : "Faculty Member"}</DialogTitle>
          <DialogDescription>Update the user information below</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Full Name</Label>
            <Input
              id="name"
              value={formData.name || ""}
              onChange={(e) => handleChange("name", e.target.value)}
              required
            />
          </div>

          {type === "student" ? (
            <>
              <div className="space-y-2">
                <Label htmlFor="studentId">Student ID</Label>
                <Input
                  id="studentId"
                  value={formData.studentId || ""}
                  onChange={(e) => handleChange("studentId", e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="section">Section</Label>
                <Input
                  id="section"
                  value={formData.section || ""}
                  onChange={(e) => handleChange("section", e.target.value)}
                  placeholder="e.g., A, B, 101"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="universityEmail">Email</Label>
                <Input
                  id="universityEmail"
                  type="email"
                  value={formData.universityEmail || ""}
                  onChange={(e) => handleChange("universityEmail", e.target.value)}
                  placeholder="email@example.com"
                />
              </div>
            </>
          ) : (
            <>
              <div className="space-y-2">
                <Label htmlFor="department">Department</Label>
                <Input
                  id="department"
                  value={formData.department || ""}
                  onChange={(e) => handleChange("department", e.target.value)}
                  placeholder="e.g., Computer Science"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="universityEmail">Email</Label>
                <Input
                  id="universityEmail"
                  type="email"
                  value={formData.universityEmail || ""}
                  onChange={(e) => handleChange("universityEmail", e.target.value)}
                  placeholder="email@example.com"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="schedule">Schedule (Optional)</Label>
                <Input
                  id="schedule"
                  value={formData.schedule || ""}
                  onChange={(e) => handleChange("schedule", e.target.value)}
                  placeholder="e.g., Mon-Fri 8:00 AM - 5:00 PM"
                />
              </div>
            </>
          )}

          <div className="space-y-2">
            <Label htmlFor="uid">RFID UID</Label>
            <Input
              id="uid"
              value={formData.uid || ""}
              onChange={(e) => handleChange("uid", e.target.value)}
              placeholder="e.g., A1B2C3D4"
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Updating..." : "Update User"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
