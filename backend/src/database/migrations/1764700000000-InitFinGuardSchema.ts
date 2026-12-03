import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitFinGuardSchema1764700000000 implements MigrationInterface {
  name = 'InitFinGuardSchema1764700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "users" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "email" character varying NOT NULL,
        "password_hash" character varying NOT NULL,
        "full_name" character varying NOT NULL,
        "phone_masked" character varying,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_users_email" UNIQUE ("email"),
        CONSTRAINT "PK_users_id" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "user_personas" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "user_id" uuid NOT NULL,
        "monthly_income" numeric(15,2) NOT NULL DEFAULT 0,
        "safe_spending_limit" numeric(15,2) NOT NULL DEFAULT 0,
        "risk_appetite" character varying NOT NULL DEFAULT 'MODERATE',
        "spending_habits" jsonb NOT NULL DEFAULT '[]',
        "emergency_fund_months" integer NOT NULL DEFAULT 3,
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_user_personas_user_id" UNIQUE ("user_id"),
        CONSTRAINT "PK_user_personas_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_user_personas_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "transactions" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "user_id" uuid,
        "amount" numeric(15,2) NOT NULL,
        "category" character varying NOT NULL,
        "description" character varying,
        "recipient" character varying,
        "is_anomaly" boolean NOT NULL DEFAULT false,
        "anomaly_reason" text,
        "status" character varying NOT NULL DEFAULT 'VERIFIED',
        "transaction_time" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_transactions_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_transactions_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "scam_scans" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "user_id" uuid,
        "input_type" character varying NOT NULL,
        "original_content_masked" text NOT NULL,
        "risk_score" integer NOT NULL,
        "risk_level" character varying NOT NULL,
        "summary" text,
        "manipulation_tactics" jsonb NOT NULL DEFAULT '[]',
        "xai_explanation" jsonb NOT NULL DEFAULT '{}',
        "actionable_checklist" jsonb NOT NULL DEFAULT '[]',
        "scanned_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_scam_scans_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_scam_scans_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "user_documents" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "user_id" uuid,
        "doc_name" character varying NOT NULL,
        "file_path" character varying,
        "doc_type" character varying,
        "file_category" character varying,
        "unit_summary" character varying,
        "risk_rating" character varying,
        "summary" text,
        "raw_text_masked" text,
        "hidden_traps" jsonb NOT NULL DEFAULT '[]',
        "suggested_questions" jsonb NOT NULL DEFAULT '[]',
        "uploaded_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_user_documents_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_user_documents_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "incident_reports" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "user_id" uuid,
        "incident_code" character varying NOT NULL,
        "status" character varying NOT NULL DEFAULT 'DRAFT',
        "total_financial_loss" numeric(15,2) NOT NULL DEFAULT 0,
        "executive_summary" text,
        "timeline_events" jsonb NOT NULL DEFAULT '[]',
        "attached_scam_ids" jsonb NOT NULL DEFAULT '[]',
        "attached_transaction_ids" jsonb NOT NULL DEFAULT '[]',
        "pdf_file_path" character varying,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_incident_reports_code" UNIQUE ("incident_code"),
        CONSTRAINT "PK_incident_reports_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_incident_reports_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "audit_logs" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "user_id" uuid,
        "action" character varying(100) NOT NULL,
        "detail" text,
        "ip_address_masked" character varying(100),
        "metadata" jsonb NOT NULL DEFAULT '{}',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_audit_logs_id" PRIMARY KEY ("id")
      )
    `);

    // Indexes cho truy vấn theo user_id + sắp xếp thời gian
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_transactions_user_time" ON "transactions" ("user_id", "transaction_time" DESC)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_scam_scans_user_time" ON "scam_scans" ("user_id", "scanned_at" DESC)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_user_documents_user_time" ON "user_documents" ("user_id", "uploaded_at" DESC)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_incident_reports_user_time" ON "incident_reports" ("user_id", "created_at" DESC)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_audit_logs_user_time" ON "audit_logs" ("user_id", "created_at" DESC)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "audit_logs"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "incident_reports"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "user_documents"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "scam_scans"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "transactions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "user_personas"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "users"`);
  }
}
