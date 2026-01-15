"use client"

import type React from "react"
import { createContext, useContext, useEffect, useState } from "react"
import {
  type User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  createUserWithEmailAndPassword,
} from "firebase/auth"
import { auth, database } from "@/lib/firebase"
import { ref, get, set } from "firebase/database"

interface AdminProfile {
  uid: string
  fullName: string
  email: string
  createdAt: string
}

interface AuthContextType {
  user: User | null
  adminProfile: AdminProfile | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  registerAdmin: (email: string, password: string, fullName: string, masterKey: string) => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user)

      if (user) {
        // Fetch admin profile from database
        const adminRef = ref(database, `admins/${user.uid}`)
        const snapshot = await get(adminRef)
        if (snapshot.exists()) {
          setAdminProfile(snapshot.val())
        }
      } else {
        setAdminProfile(null)
      }

      setLoading(false)
    })

    return () => unsubscribe()
  }, [])

  const login = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password)
  }

  const logout = async () => {
    await signOut(auth)
  }

  const registerAdmin = async (email: string, password: string, fullName: string, masterKey: string) => {
    // Validate master key
    if (masterKey !== "ADMIN-2025") {
      throw new Error("Invalid Master Key")
    }

    // Create Firebase Auth user
    const userCredential = await createUserWithEmailAndPassword(auth, email, password)
    const user = userCredential.user

    // Store admin profile in database
    const adminProfile: AdminProfile = {
      uid: user.uid,
      fullName,
      email: user.email!,
      createdAt: new Date().toISOString(),
    }

    await set(ref(database, `admins/${user.uid}`), adminProfile)
  }

  const value = {
    user,
    adminProfile,
    loading,
    login,
    logout,
    registerAdmin,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
