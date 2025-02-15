import { Entity, Column, PrimaryColumn, CreateDateColumn, UpdateDateColumn, OneToMany } from 'typeorm';

@Entity('sessions')
export class Session {
  @PrimaryColumn('uuid')
  id!: string;

  @Column()
  name!: string;

  @CreateDateColumn({ type: 'timestamp with time zone' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamp with time zone' })
  updatedAt!: Date;

  @Column({ default: 0 })
  messageCount!: number;

  @Column({ default: 1 })
  version!: number;

  @OneToMany('Message', 'session')
  messages!: any[];

  // Domain methods
  isActive(): boolean {
    const oneDayAgo = new Date();
    oneDayAgo.setDate(oneDayAgo.getDate() - 1);
    return this.updatedAt > oneDayAgo;
  }

  hasMessages(): boolean {
    return this.messageCount > 0;
  }

  incrementMessageCount(): void {
    this.messageCount++;
    this.updatedAt = new Date();
  }
}
