import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'crypto';
import * as bcrypt from 'bcrypt';
import { User } from '../users/entities/user.entity';
import { UserPersona } from '../users/entities/user-persona.entity';
import { MemoryStoreService } from '../../common/storage/memory-store.service';
import { LoginDto, RegisterDto } from './dto/auth.dto';

@Injectable()
export class AuthService {
  constructor(
    @Optional()
    @InjectRepository(User)
    private readonly userRepo: Repository<User> | null,
    @Optional()
    @InjectRepository(UserPersona)
    private readonly personaRepo: Repository<UserPersona> | null,
    private readonly jwtService: JwtService,
    private readonly memoryStore: MemoryStoreService,
  ) {}

  async register(dto: RegisterDto, ipMasked?: string) {
    const email = dto.email.trim().toLowerCase();
    const hashedPassword = await bcrypt.hash(dto.password, 10);
    const phoneMasked = dto.phone
      ? dto.phone.replace(/(\d{3})\d{4}(\d{3})/, '$1****$2')
      : '098****123';

    if (this.userRepo && this.personaRepo) {
      const existing = await this.userRepo.findOne({ where: { email } });
      if (existing) throw new ConflictException('Email đã tồn tại trong hệ thống');

      const user = this.userRepo.create({
        email,
        password_hash: hashedPassword,
        full_name: dto.full_name?.trim() || 'Người dùng FinGuard',
        phone_masked: phoneMasked,
      });
      await this.userRepo.save(user);

      const persona = this.personaRepo.create({
        user_id: user.id,
        monthly_income: dto.monthly_income || 15_000_000,
        safe_spending_limit: dto.safe_spending_limit || 5_000_000,
        risk_appetite: 'MODERATE',
        spending_habits: ['Ăn uống', 'Mua sắm trực tuyến', 'Dịch vụ số'],
      });
      await this.personaRepo.save(persona);

      const token = this.jwtService.sign({ sub: user.id, email: user.email });
      this.memoryStore.addAuditLog('LOGIN', `Đăng ký & cấp JWT cho ${user.email}`, ipMasked, user.id);
      return {
        user: { id: user.id, email: user.email, full_name: user.full_name },
        token,
      };
    }

    const existingMem = this.memoryStore.users.find((u) => u.email.toLowerCase() === email);
    if (existingMem) throw new ConflictException('Email đã tồn tại trong hệ thống');

    const newUser = {
      id: randomUUID(),
      email,
      password_hash: hashedPassword,
      full_name: dto.full_name?.trim() || 'Người dùng FinGuard',
      phone_masked: phoneMasked,
      created_at: new Date().toISOString(),
    };
    this.memoryStore.users.push(newUser);
    this.memoryStore.updatePersonaForUser(newUser.id, {
      full_name: newUser.full_name,
      monthly_income: dto.monthly_income || 15_000_000,
      safe_spending_limit: dto.safe_spending_limit || 5_000_000,
    });

    const token = this.jwtService.sign({ sub: newUser.id, email: newUser.email });
    this.memoryStore.addAuditLog('LOGIN', `Đăng ký & cấp JWT cho ${newUser.email}`, ipMasked, newUser.id);
    return {
      user: { id: newUser.id, email: newUser.email, full_name: newUser.full_name },
      token,
    };
  }

  async login(dto: LoginDto, ipMasked?: string) {
    const email = dto.email.trim().toLowerCase();

    if (this.userRepo) {
      const user = await this.userRepo
        .createQueryBuilder('user')
        .addSelect('user.password_hash')
        .where('LOWER(user.email) = :email', { email })
        .getOne();

      if (!user) throw new UnauthorizedException('Email hoặc mật khẩu không chính xác');
      const isMatch = await bcrypt.compare(dto.password, user.password_hash);
      if (!isMatch) throw new UnauthorizedException('Email hoặc mật khẩu không chính xác');

      const token = this.jwtService.sign({ sub: user.id, email: user.email });
      this.memoryStore.addAuditLog('LOGIN', `Đăng nhập phiên bảo mật bằng JWT (${user.email})`, ipMasked, user.id);
      return {
        user: { id: user.id, email: user.email, full_name: user.full_name },
        token,
      };
    }

    const memUser = this.memoryStore.users.find((u) => u.email.toLowerCase() === email);
    if (!memUser || !memUser.password_hash) {
      throw new UnauthorizedException('Email hoặc mật khẩu không chính xác');
    }
    const isMatch = await bcrypt.compare(dto.password, memUser.password_hash);
    if (!isMatch) throw new UnauthorizedException('Email hoặc mật khẩu không chính xác');

    const token = this.jwtService.sign({ sub: memUser.id, email: memUser.email });
    this.memoryStore.addAuditLog('LOGIN', `Đăng nhập phiên bảo mật bằng JWT (${memUser.email})`, ipMasked, memUser.id);
    return {
      user: { id: memUser.id, email: memUser.email, full_name: memUser.full_name },
      token,
    };
  }

  async demoLogin(ipMasked?: string) {
    const demoEmail = MemoryStoreService.DEMO_EMAIL;
    const demoPassword = process.env.DEMO_USER_PASSWORD || 'Demo@123456';

    if (this.userRepo && this.personaRepo) {
      let user = await this.userRepo.findOne({ where: { email: demoEmail } });
      if (!user) {
        const hashedPassword = await bcrypt.hash(demoPassword, 10);
        user = this.userRepo.create({
          email: demoEmail,
          password_hash: hashedPassword,
          full_name: 'Nguyễn Minh Anh',
          phone_masked: '098****123',
        });
        user = await this.userRepo.save(user);

        const persona = this.personaRepo.create({
          user_id: user.id,
          monthly_income: 18_500_000,
          safe_spending_limit: 5_000_000,
          risk_appetite: 'MODERATE',
          emergency_fund_months: 3,
          spending_habits: ['Tiền nhà & Hóa đơn', 'Ăn uống', 'Mua sắm trực tuyến'],
        });
        await this.personaRepo.save(persona);
      }
      const token = this.jwtService.sign({ sub: user.id, email: user.email });
      this.memoryStore.addAuditLog('LOGIN', 'Đăng nhập phiên trải nghiệm nhanh bằng JWT', ipMasked, user.id);
      return {
        user: { id: user.id, email: user.email, full_name: user.full_name },
        token,
        is_demo: true,
      };
    }

    let memDemo = this.memoryStore.users.find((u) => u.email.toLowerCase() === demoEmail);
    if (!memDemo) {
      memDemo = {
        id: MemoryStoreService.DEMO_USER_ID,
        email: demoEmail,
        password_hash: await bcrypt.hash(demoPassword, 10),
        full_name: 'Nguyễn Minh Anh',
        phone_masked: '098****123',
        created_at: new Date().toISOString(),
      };
      this.memoryStore.users.push(memDemo);
    }

    const token = this.jwtService.sign({ sub: memDemo.id, email: memDemo.email });
    this.memoryStore.addAuditLog('LOGIN', 'Đăng nhập phiên trải nghiệm nhanh bằng JWT', ipMasked, memDemo.id);
    return {
      user: { id: memDemo.id, email: memDemo.email, full_name: memDemo.full_name },
      token,
      is_demo: true,
    };
  }

  async getMe(userId: string) {
    if (this.userRepo) {
      const user = await this.userRepo.findOne({ where: { id: userId } });
      if (!user) throw new NotFoundException('Không tìm thấy tài khoản người dùng');
      return {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        phone_masked: user.phone_masked,
        created_at: user.created_at,
      };
    }

    const memUser = this.memoryStore.users.find((u) => u.id === userId);
    if (!memUser) {
      const p = this.memoryStore.getPersonaForUser(userId);
      return {
        id: userId,
        email: MemoryStoreService.DEMO_EMAIL,
        full_name: p.full_name,
        phone_masked: p.masked_phone,
      };
    }
    return {
      id: memUser.id,
      email: memUser.email,
      full_name: memUser.full_name,
      phone_masked: memUser.phone_masked,
      created_at: memUser.created_at,
    };
  }
}
