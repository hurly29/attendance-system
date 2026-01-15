// Import Firebase scripts for service worker
importScripts('https://www.gstatic.com/firebasejs/9.22.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/9.22.0/firebase-messaging-compat.js');

// Initialize Firebase in the service worker
const firebaseConfig = {
  apiKey: "AIzaSyAyRlLxjTAAAmH9UBGW8H6QmtpQtniFJ-A",
  authDomain: "attendance-iot-system.firebaseapp.com",
  databaseURL: "https://attendance-iot-system-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "attendance-iot-system",
  storageBucket: "attendance-iot-system.firebasestorage.app",
  messagingSenderId: "294963899480",
  appId: "1:294963899480:web:7f33ac1a2f2ec3d456ae2d",
  measurementId: "G-4BPKWJ5SNC",
};

firebase.initializeApp(firebaseConfig);

const messaging = firebase.messaging();

// Handle background messages
messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] Received background message ', payload);

  const notificationTitle = payload.notification.title;
  const notificationOptions = {
    body: payload.notification.body,
    icon: '/icon.svg', // Update with your icon path
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});