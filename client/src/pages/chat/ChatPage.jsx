import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom'; // Added this
import { db } from '../../firebase/config';
import { collection, addDoc, query, orderBy, onSnapshot, serverTimestamp } from 'firebase/firestore';
import Navbar from '../../components/common/Navbar';
import styles from './ChatPage.module.css';

const ChatPage = () => {
  const { receiverId } = useParams(); // Gets the ID from the URL
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const scrollRef = useRef();

  // Retrieve current user
  const user = JSON.parse(localStorage.getItem('user'));
  const senderId = user?.user_id?.toString(); 

  useEffect(() => {
    // If the URL is just "/chat" without an ID, this fails
    if (!senderId || !receiverId) {
        console.error("Chat Error: Missing Sender or Receiver ID");
        return;
    }

    const q = query(
      collection(db, "messages"),
      orderBy("createdAt", "asc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter(m => 
          (m.senderId === senderId && m.receiverId === receiverId) ||
          (m.senderId === receiverId && m.receiverId === senderId)
        );
      setMessages(msgs);
    });

    return () => unsubscribe();
  }, [senderId, receiverId]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim()) return;

    try {
      await addDoc(collection(db, "messages"), {
        text: newMessage,
        senderId: senderId,
        receiverId: receiverId,
        createdAt: serverTimestamp(),
      });
      setNewMessage("");
    } catch (error) {
      console.error("Firebase Send Error:", error);
    }
  };

  return (
    <div className={styles.chatWrapper}>
      <Navbar />
      <div className={styles.chatContainer}>
        <div className={styles.chatHeader}>
          <span>💬 Mystery Chat</span>
        </div>

        <div className={styles.messagesBox}>
          {messages.map((msg) => (
            <div 
              key={msg.id} 
              className={msg.senderId === senderId ? styles.sent : styles.received}
            >
              <div className={styles.bubble}>{msg.text}</div>
            </div>
          ))}
          <div ref={scrollRef} />
        </div>

        <form onSubmit={sendMessage} className={styles.inputArea}>
          <input 
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Type a message..."
          />
          <button type="submit" disabled={!newMessage.trim()}>Send</button>
        </form>
      </div>
    </div>
  );
};

export default ChatPage;