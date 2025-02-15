import { Entity, Column, PrimaryColumn, CreateDateColumn, ManyToOne, JoinColumn, Index } from 'typeorm';
import { Session } from './Session.entity';

export type MessageType = 'message' | 'stream' | 'error';

@Entity('messages')
export class Message {
  @PrimaryColumn('uuid')
  id!: string;

  @Column('text')
  content!: string;

  @Column()
  sender!: string;

  @Column({
    type: 'enum',
    enum: ['message', 'stream', 'error'],
    default: 'message'
  })
  type!: MessageType;

  @CreateDateColumn({ type: 'timestamp with time zone' })
  timestamp!: Date;

  @Column('uuid', { name: 'session_id' })
  @Index()
  sessionId!: string;

  @Column({ default: 1 })
  version!: number;

  @ManyToOne(() => Session, session => session.messages)
  @JoinColumn({ name: 'session_id' })
  session!: Session;

  // Domain methods
  isFromSender(sender: string): boolean {
    return this.sender === sender;
  }

  isInSession(sessionId: string): boolean {
    return this.sessionId === sessionId;
  }

  isError(): boolean {
    return this.type === 'error';
  }

  isStream(): boolean {
    return this.type === 'stream';
  }

  getPreview(length: number = 50): string {
    return this.content.length > length 
      ? `${this.content.substring(0, length)}...`
      : this.content;
  }

  containsUrls(): boolean {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    return urlRegex.test(this.content);
  }
}
