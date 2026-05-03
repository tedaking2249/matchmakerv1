import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration based on provided project: matchmaker-chat
const firebaseConfig = {
  apiKey: "AIzaSyCOtxG_qkpaDTRab7nSDdq5rPXwVrWa5kk",
  authDomain: "matchmaker-chat.firebaseapp.com",
  databaseURL: "https://matchmaker-chat-default-rtdb.firebaseio.com",
  projectId: "matchmaker-chat",
  storageBucket: "matchmaker-chat.firebasestorage.app",
  messagingSenderId: "935632348745",
  appId: "1:935632348745:web:6c6bcd038f233a7a428198"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firestore and export for use in ChatPage.jsx
export const db = getFirestore(app);