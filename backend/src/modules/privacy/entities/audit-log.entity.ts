import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('audit_logs')
export class AuditLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid', { nullable: true })
  user_id: string | null;

  @Column({ length: 100 })
  action: string; // LOGIN, SCAN, EXPORT, DATA_DELETE, PII_MASK

  @Column({ type: 'text', nullable: true })
  detail: string;

  @Column({ length: 100, nullable: true })
  ip_address_masked: string;

  @Column('jsonb', { default: {} })
  metadata: Record<string, any>;

  @CreateDateColumn({ type: 'timestamp with time zone' })
  created_at: Date;
}
