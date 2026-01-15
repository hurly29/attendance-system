"use client"

import { useState } from "react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { ArrowUpDown } from "lucide-react"
import { cn } from "@/lib/utils"

// 1. UPDATED INTERFACE
interface AttendanceLog {
  id: string
  name: string
  uid: string
  type: "STUDENT" | "FACULTY"
  status: "PRESENT" | "LATE" | "ABSENT" | "EXTREMELY_LATE" | "INVALID" | "NO_CLASS" | "Present" | "Late" | "Absent" | "No Class"
  timestamp: string
  subject?: string       // Matches Firebase "subject"
  section?: string       // Matches Firebase "section"
}

interface AttendanceTableProps {
  logs: AttendanceLog[]
  selected?: Set<string>
  onSelect?: (id: string) => void
  onSelectAll?: () => void
}

type SortField = "name" | "type" | "subject" | "status" | "timestamp"
type SortDirection = "asc" | "desc"

export function AttendanceTable({ logs, selected, onSelect, onSelectAll }: AttendanceTableProps) {
  const selectionEnabled = selected !== undefined && onSelect !== undefined && onSelectAll !== undefined
  const [sortField, setSortField] = useState<SortField>("timestamp")
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc")

  if (logs.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">No attendance records yet</p>
        <p className="text-sm text-muted-foreground mt-2">
          Use the Debug button to simulate IoT scans or wait for real device data
        </p>
      </div>
    )
  }

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc")
    } else {
      setSortField(field)
      setSortDirection("asc")
    }
  }

  const sortedLogs = [...logs].sort((a, b) => {
    let aValue: any
    let bValue: any

    switch (sortField) {
      case "name":
        aValue = a.name.toLowerCase()
        bValue = b.name.toLowerCase()
        break
      case "type":
        aValue = a.type
        bValue = b.type
        break
      case "subject":
        aValue = a.subject?.toLowerCase() || ""
        bValue = b.subject?.toLowerCase() || ""
        break
      case "status":
        aValue = a.status
        bValue = b.status
        break
      case "timestamp":
        aValue = new Date(a.timestamp).getTime()
        bValue = new Date(b.timestamp).getTime()
        break
      default:
        return 0
    }

    if (aValue < bValue) return sortDirection === "asc" ? -1 : 1
    if (aValue > bValue) return sortDirection === "asc" ? 1 : -1
    return 0
  })

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp)
    return date.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
  }

  // Helper to determine Badge Variant based on status string (Case Insensitive)
  const getBadgeVariant = (status: string, subject?: string): "present" | "late" | "absent" | "extremely_late" | "no_class" | "default" => {
    const s = status.toLowerCase();
    
    // Priority: If subject is N/A, it is "No Class" (Grey)
    if (subject === "N/A" || subject === undefined) return "no_class";

    if (s === "present") return "present";
    if (s === "late") return "late";
    if (s === "absent") return "absent";
    if (s === "extremely_late") return "extremely_late";
    if (s === "no_class" || s === "no class") return "no_class";
    
    return "default";
  }

  const SortButton = ({ field, label }: { field: SortField; label: string }) => (
    <Button
      variant="ghost"
      size="sm"
      className="-ml-3 h-8 data-[state=open]:bg-accent"
      onClick={() => handleSort(field)}
    >
      {label}
      <ArrowUpDown className="ml-2 h-4 w-4" />
    </Button>
  )

  return (
    <div className="rounded-md border overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            {selectionEnabled && (
              <TableHead className="w-12">
                <Checkbox
                  checked={logs.length > 0 && selected!.size === logs.length}
                  onCheckedChange={onSelectAll}
                />
              </TableHead>
            )}
            <TableHead><SortButton field="name" label="Name" /></TableHead>
            <TableHead><SortButton field="type" label="Type" /></TableHead>
            <TableHead><SortButton field="subject" label="Subject" /></TableHead>
            <TableHead>Section</TableHead>
            <TableHead>RFID UID</TableHead>
            <TableHead><SortButton field="status" label="Status" /></TableHead>
            <TableHead><SortButton field="timestamp" label="Timestamp" /></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sortedLogs.map((log) => (
            <TableRow key={log.id} className={cn(log.type === "FACULTY" && "bg-blue-50 dark:bg-blue-950/20")}>
              {selectionEnabled && (
                <TableCell>
                  <Checkbox
                    checked={selected!.has(log.id)}
                    onCheckedChange={() => onSelect!(log.id)}
                  />
                </TableCell>
              )}
              <TableCell className="font-medium">{log.name}</TableCell>
              <TableCell>
                <Badge variant={log.type === "FACULTY" ? "default" : "secondary"}>{log.type}</Badge>
              </TableCell>
              
              <TableCell className="text-sm">{log.subject || "N/A"}</TableCell>
              <TableCell className="text-sm">{log.section || "N/A"}</TableCell>
              
              <TableCell>
                <code className="text-xs bg-muted px-2 py-1 rounded">{log.uid}</code>
              </TableCell>
              
              <TableCell>
                {/* UPDATED BADGE: Uses getBadgeVariant helper for clean logic */}
                <Badge variant={getBadgeVariant(log.status, log.subject)}>
                  {log.status}
                </Badge>
              </TableCell>
              
              <TableCell className="text-sm text-muted-foreground">{formatTimestamp(log.timestamp)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}