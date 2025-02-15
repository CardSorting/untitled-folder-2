import { v4 as uuidv4 } from 'uuid';
import { IChatSession } from '../interfaces/database/IMessageEntity';
import { MessageService } from './MessageService';

export class ChatSessionService {
  private static instance: ChatSessionService | null = null;
  private sessions: Map<string, IChatSession>;
  private messageService: MessageService;

  private constructor(messageService: MessageService) {
    this.sessions = new Map();
    this.messageService = messageService;
    // Create default session
    this.createSession('New Chat');
  }

  public static initialize(messageService: MessageService): ChatSessionService {
    if (!ChatSessionService.instance) {
      ChatSessionService.instance = new ChatSessionService(messageService);
    }
    return ChatSessionService.instance;
  }

  public static getInstance(): ChatSessionService {
    if (!ChatSessionService.instance) {
      throw new Error('ChatSessionService must be initialized with MessageService');
    }
    return ChatSessionService.instance;
  }

  public async createSession(name: string): Promise<IChatSession> {
    const session: IChatSession = {
      id: uuidv4(),
      name,
      createdAt: new Date(),
      updatedAt: new Date(),
      messageCount: 0
    };
    this.sessions.set(session.id, session);
    return session;
  }

  public async getSession(sessionId: string): Promise<IChatSession | undefined> {
    return this.sessions.get(sessionId);
  }

  public async getAllSessions(): Promise<IChatSession[]> {
    return Array.from(this.sessions.values()).sort((a, b) => 
      b.updatedAt.getTime() - a.updatedAt.getTime()
    );
  }

  public async updateSession(sessionId: string, updates: Partial<IChatSession>): Promise<IChatSession | undefined> {
    const session = this.sessions.get(sessionId);
    if (!session) return undefined;

    const updatedSession = {
      ...session,
      ...updates,
      updatedAt: new Date()
    };
    this.sessions.set(sessionId, updatedSession);
    return updatedSession;
  }

  public async deleteSession(sessionId: string): Promise<boolean> {
    return this.sessions.delete(sessionId);
  }

  public async incrementMessageCount(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.messageCount++;
      session.updatedAt = new Date();
      this.sessions.set(sessionId, session);
    }
  }
}
