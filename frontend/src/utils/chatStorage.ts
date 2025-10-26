import { ChatSession } from '../components/Sidebar';
import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  deleteDoc, 
  updateDoc,
  query,
  where,
  orderBy,
  Timestamp,
  writeBatch
} from 'firebase/firestore';
import { db } from '../config/firebase';

const CURRENT_SESSION_KEY = 'ai_video_current_session';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export interface StoredMessage {
  id: string;
  type: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  metadata?: any;
}

export interface StoredSession {
  id: string;
  title: string;
  createdAt: string;
  lastMessageAt: string;
  messages: StoredMessage[];
  jobId?: string;
  generationState?: any;
  activeAssets?: any;
}

export const chatStorage = {
  // Get all sessions for a user
  async getAllSessions(userId: string): Promise<ChatSession[]> {
    try {
      if (!userId) return [];
      
      const sessionsRef = collection(db, 'users', userId, 'sessions');
      const q = query(sessionsRef, orderBy('lastMessageAt', 'desc'));
      const snapshot = await getDocs(q);
      
      const sessions: ChatSession[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        sessions.push({
          id: doc.id,
          title: data.title,
          createdAt: data.createdAt?.toDate() || new Date(),
          lastMessageAt: data.lastMessageAt?.toDate() || new Date(),
          messageCount: data.messages?.length || 0
        });
      });
      
      return sessions;
    } catch (error) {
      console.error('Error loading sessions:', error);
      return [];
    }
  },

  // Get a specific session
  async getSession(userId: string, sessionId: string): Promise<StoredSession | null> {
    try {
      if (!userId) return null;
      
      const sessionRef = doc(db, 'users', userId, 'sessions', sessionId);
      const sessionDoc = await getDoc(sessionRef);
      
      if (!sessionDoc.exists()) return null;
      
      const data = sessionDoc.data();
      return {
        id: sessionDoc.id,
        title: data.title,
        createdAt: data.createdAt?.toDate().toISOString() || new Date().toISOString(),
        lastMessageAt: data.lastMessageAt?.toDate().toISOString() || new Date().toISOString(),
        messages: data.messages || [],
        jobId: data.jobId,
        generationState: data.generationState,
        activeAssets: data.activeAssets
      };
    } catch (error) {
      console.error('Error loading session:', error);
      return null;
    }
  },

  // Save/update a session
  async saveSession(userId: string, session: StoredSession): Promise<void> {
    try {
      if (!userId) return;
      
      const sessionRef = doc(db, 'users', userId, 'sessions', session.id);
      
      await setDoc(sessionRef, {
        title: session.title,
        createdAt: Timestamp.fromDate(new Date(session.createdAt)),
        lastMessageAt: Timestamp.fromDate(new Date(session.lastMessageAt)),
        messages: session.messages,
        jobId: session.jobId || null,
        generationState: session.generationState || null,
        activeAssets: session.activeAssets || null
      }, { merge: true });
    } catch (error) {
      console.error('Error saving session:', error);
      throw error;
    }
  },

  // Delete a session
  async deleteSession(userId: string, sessionId: string): Promise<void> {
    try {
      if (!userId) return;
      
      const sessionRef = doc(db, 'users', userId, 'sessions', sessionId);
      await deleteDoc(sessionRef);
    } catch (error) {
      console.error('Error deleting session:', error);
      throw error;
    }
  },

  // Rename a session
  async renameSession(userId: string, sessionId: string, newTitle: string): Promise<void> {
    try {
      if (!userId) return;
      
      const sessionRef = doc(db, 'users', userId, 'sessions', sessionId);
      await updateDoc(sessionRef, { title: newTitle });
    } catch (error) {
      console.error('Error renaming session:', error);
      throw error;
    }
  },

  // Delete sessions older than 7 days
  async cleanupOldSessions(userId: string): Promise<number> {
    try {
      if (!userId) return 0;
      
      const sevenDaysAgo = new Date(Date.now() - SEVEN_DAYS_MS);
      const sessionsRef = collection(db, 'users', userId, 'sessions');
      const q = query(
        sessionsRef, 
        where('lastMessageAt', '<', Timestamp.fromDate(sevenDaysAgo))
      );
      
      const snapshot = await getDocs(q);
      
      if (snapshot.empty) return 0;
      
      const batch = writeBatch(db);
      snapshot.forEach((doc) => {
        batch.delete(doc.ref);
      });
      
      await batch.commit();
      
      console.log(`Cleaned up ${snapshot.size} old sessions`);
      return snapshot.size;
    } catch (error) {
      console.error('Error cleaning up old sessions:', error);
      return 0;
    }
  },

  // Get current session ID (stored locally)
  getCurrentSessionId(): string | null {
    return localStorage.getItem(CURRENT_SESSION_KEY);
  },

  // Set current session ID (stored locally)
  setCurrentSessionId(sessionId: string): void {
    localStorage.setItem(CURRENT_SESSION_KEY, sessionId);
  },

  // Clear current session
  clearCurrentSession(): void {
    localStorage.removeItem(CURRENT_SESSION_KEY);
  },

  // Generate title from first message
  generateTitle(firstMessage: string): string {
    const words = firstMessage.trim().split(' ');
    if (words.length <= 6) return firstMessage;
    return words.slice(0, 6).join(' ') + '...';
  },

  // Migrate localStorage sessions to Firestore (one-time)
  async migrateLocalSessions(userId: string): Promise<number> {
    try {
      if (!userId) return 0;
      
      const stored = localStorage.getItem('ai_video_chat_sessions');
      if (!stored) return 0;
      
      const localSessions: StoredSession[] = JSON.parse(stored);
      
      for (const session of localSessions) {
        await this.saveSession(userId, session);
      }
      
      console.log(`Migrated ${localSessions.length} local sessions to Firestore`);
      
      // Clear localStorage after migration
      localStorage.removeItem('ai_video_chat_sessions');
      
      return localSessions.length;
    } catch (error) {
      console.error('Error migrating sessions:', error);
      return 0;
    }
  }
};

