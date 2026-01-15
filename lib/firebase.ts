import { initializeApp } from "firebase/app"
import { getAuth } from "firebase/auth"
import { getDatabase } from "firebase/database"

console.log("[v0] Firebase initialization starting...")

// YOUR REAL KEYS
const firebaseConfig = {
  apiKey: "AIzaSyAyRlLxjTAAAmH9UBGW8H6QmtpQtniFJ-A",
  authDomain: "attendance-iot-system.firebaseapp.com",
  databaseURL: "https://attendance-iot-system-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "attendance-iot-system",
  storageBucket: "attendance-iot-system.firebasestorage.app",
  messagingSenderId: "294963899480",
  appId: "1:294963899480:web:7f33ac1a2f2ec3d456ae2d",
  measurementId: "G-4BPKWJ5SNC",
}

console.log("[v0] Firebase Config:", {
  apiKey: firebaseConfig.apiKey ? `${firebaseConfig.apiKey.substring(0, 10)}...` : "MISSING",
  authDomain: firebaseConfig.authDomain || "MISSING",
  projectId: firebaseConfig.projectId || "MISSING",
  databaseURL: firebaseConfig.databaseURL || "MISSING",
  hasAllKeys: !!(firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId),
})

// Initialize Firebase
console.log("[v0] Initializing Firebase app...")
const app = initializeApp(firebaseConfig)
console.log("[v0] Firebase app initialized successfully:", app.name)

// Export services
console.log("[v0] Initializing Auth service...")
export const auth = getAuth(app)
console.log("[v0] Auth service initialized. Auth instance:", {
  name: auth.name,
  config: auth.config ? "Config exists" : "Config missing",
})

console.log("[v0] Initializing Database service...")
export const database = getDatabase(app)
console.log("[v0] Database service initialized successfully")
console.log("[v0] All Firebase services ready!")
