import 'reflect-metadata';
import { DataSource } from 'typeorm';
import * as path from 'path';
import { User } from '../modules/users/entities/user.entity';
import { UserPersona } from '../modules/users/entities/user-persona.entity';
import { Transaction } from '../modules/finance/entities/transaction.entity';
import { ScamScan } from '../modules/scam/entities/scam-scan.entity';
import { UserDocument } from '../modules/rag/entities/user-document.entity';
import { IncidentReport } from '../modules/incidents/entities/incident-report.entity';
import { AuditLog } from '../modules/privacy/entities/audit-log.entity';

const isProd = process.env.NODE_ENV === 'production';

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.POSTGRES_HOST || 'localhost',
  port: Number(process.env.POSTGRES_PORT || 5432),
  username: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  database: process.env.POSTGRES_DB,
  ssl:
    process.env.POSTGRES_SSL === 'true'
      ? { rejectUnauthorized: process.env.POSTGRES_SSL_REJECT_UNAUTHORIZED !== 'false' }
      : false,
  synchronize: false,
  logging: !isProd,
  entities: [
    User,
    UserPersona,
    Transaction,
    ScamScan,
    UserDocument,
    IncidentReport,
    AuditLog,
  ],
  migrations: [path.join(__dirname, 'migrations', '*{.ts,.js}')],
});

export default AppDataSource;
