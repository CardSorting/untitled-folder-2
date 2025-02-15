import { IMessageRepository } from '../interfaces/database/IMessageRepository';
import { IMessageEntity, MessageFilters } from '../interfaces/database/IMessageEntity';
import { WebSocketMessage } from '../types/websocket';
import { ChatSessionService } from './ChatSessionService';

export class MessageService {
  private static instance: MessageService | null = null;
  private messageRepository: IMessageRepository;
  private currentSessionId: string = 'default';
  private chatSessionService: ChatSessionService;

  private constructor(messageRepository: IMessageRepository) {
    this.messageRepository = messageRepository;
    this.chatSessionService = ChatSessionService.getInstance();
  }

  public static getInstance(): MessageService {
    if (!MessageService.instance) {
      throw new Error('MessageService must be initialized with a repository');
    }
    return MessageService.instance;
  }

  public static initialize(messageRepository: IMessageRepository): MessageService {
    if (!MessageService.instance) {
      MessageService.instance = new MessageService(messageRepository);
    }
    return MessageService.instance;
  }

  public async setCurrentSession(sessionId: string) {
    const session = await this.chatSessionService.getSession(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }
    this.currentSessionId = sessionId;
  }

  public getCurrentSession(): string {
    return this.currentSessionId;
  }

  public async saveWebSocketMessage(message: WebSocketMessage): Promise<IMessageEntity> {
    try {
      const savedMessage = await this.messageRepository.saveMessage({
        content: message.content,
        sender: message.sender,
        type: message.type,
        timestamp: message.timestamp,
        sessionId: this.currentSessionId
      });
      
      await this.chatSessionService.incrementMessageCount(this.currentSessionId);
      return savedMessage;
    } catch (error) {
      console.error('Failed to save WebSocket message:', error);
      throw error;
    }
  }

  public async getRecentMessages(limit: number = 100): Promise<IMessageEntity[]> {
    try {
      const filters: MessageFilters = {
        limit,
        offset: 0
      };
      return await this.messageRepository.getMessages(filters);
    } catch (error) {
      console.error('Failed to get recent messages:', error);
      throw error;
    }
  }

  public async getMessagesByTimeRange(
    fromTimestamp: number,
    toTimestamp: number
  ): Promise<IMessageEntity[]> {
    try {
      const filters: MessageFilters = {
        fromTimestamp,
        toTimestamp
      };
      return await this.messageRepository.getMessages(filters);
    } catch (error) {
      console.error('Failed to get messages by time range:', error);
      throw error;
    }
  }

  public async getMessagesBySender(sender: string): Promise<IMessageEntity[]> {
    try {
      const filters: MessageFilters = {
        sender
      };
      return await this.messageRepository.getMessages(filters);
    } catch (error) {
      console.error('Failed to get messages by sender:', error);
      throw error;
    }
  }

  public async deleteMessagesByTimeRange(
    fromTimestamp: number,
    toTimestamp: number
  ): Promise<number> {
    try {
      const filters: MessageFilters = {
        fromTimestamp,
        toTimestamp
      };
      return await this.messageRepository.deleteMessages(filters);
    } catch (error) {
      console.error('Failed to delete messages by time range:', error);
      throw error;
    }
  }

  public async getMessageCount(filters: MessageFilters = {}): Promise<number> {
    try {
      return await this.messageRepository.countMessages(filters);
    } catch (error) {
      console.error('Failed to get message count:', error);
      throw error;
    }
  }
}
