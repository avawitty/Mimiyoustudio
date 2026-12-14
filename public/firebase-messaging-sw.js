// Firebase Messaging Service Worker for Mimi.You
// Handles background notifications and caching

importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js');

const firebaseConfig = {
  projectId: 'mimiyou',
  appId: '1:73519437713:web:7604dfca538802c451ec30',
  apiKey: 'AIzaSyCtaxRH5xDsbDX1oLZZFqwtw0K6MymYBls',
  authDomain: 'mimiyou-ce618.firebaseapp.com',
  storageBucket: 'mimiyou.firebasestorage.app',
  messagingSenderId: '73519437713',
};

if (firebase.apps.length === 0) {
  firebase.initializeApp(firebaseConfig);
}

try {
  const messaging = firebase.messaging();

  messaging.onBackgroundMessage((payload) => {
    console.log('[firebase-messaging-sw.js] Received background message: ', payload);
    const notificationTitle = payload.notification?.title || 'Mimi.You Transmission';
    const notificationOptions = {
      body: payload.notification?.body || 'New curatorial resonance recorded.',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      data: payload.data,
    };

    self.registration.showNotification(notificationTitle, notificationOptions);
  });
} catch (e) {
  console.warn('[firebase-messaging-sw.js] Messaging background handler initialized in fallback mode');
}
