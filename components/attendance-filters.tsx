"use client"

import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

interface AttendanceFiltersProps {
  filters: {
    type: string
    status: string
    dateFilter: string
    subject: string
  }
  onFiltersChange: (filters: any) => void
  uniqueSubjects: string[]
}

export function AttendanceFilters({ filters, onFiltersChange, uniqueSubjects }: AttendanceFiltersProps) {
  return (
    <div className="grid gap-4 md:grid-cols-1">
      <div className="space-y-2">
        <Label htmlFor="type-filter">User Type</Label>
        <Select
          value={filters.type}
          onValueChange={(value) =>
            onFiltersChange({
              ...filters,
              type: value,
            })
          }
        >
          <SelectTrigger id="type-filter">
            <SelectValue placeholder="Select type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Users</SelectItem>
            <SelectItem value="STUDENT">Students Only</SelectItem>
            <SelectItem value="FACULTY">Faculty Only</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
