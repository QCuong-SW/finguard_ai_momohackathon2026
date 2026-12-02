import { Injectable, UnauthorizedException, ConflictException, Optional } from '@nestjs/common';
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
    const hashedPassword = await bcrypt.hash(dto.password, 10);
    const phoneMasked = dto.phone
      ? dto.phone.replace(/(\d{3})\d{4}(\d{3})/, '$1****$2')
      : '098****123';

    if (this.userRepo && this.personaRepo) {
      const existing = await this.userRepo.findOne({ where: { email: dto.email } });
      if (existing) throw new ConflictException('Email đã tồn tại trong hệ thống');

      const user = this.userRepo.create({
        email: dto.email,
        password_hash: hashedPassword,
        full_name: dto.full_name || 'Người dùng FinGuard',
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
      this.memoryStore.addAuditLog('LOGIN', `Đăng ký & cấp JWT cho ${user.email}`, ipMasked);
      return {
        user: { id: user.id, email: user.email, full_name: user.full_name },
        token,
      };
    }

    const existingMem = this.memoryStore.users.find((u) => u.email === dto.email);
    if (existingMem) throw new ConflictException('Email đã tồn tại trong hệ thống');

    const newUser = {
      id: randomUUID(),
      email: dto.email,
      password_hash: hashedPassword,
      full_name: dto.full_name || 'Người dùng FinGuard',
      phone_masked: phoneMasked,
      created_at: new Date().toISOString(),
    };
    this.memoryStore.users.push(newUser);

    const token = this.jwtService.sign({ sub: newUser.id, email: newUser.email });
    this.memoryStore.addAuditLog('LOGIN', `Đăng ký & cấp JWT cho ${newUser.email}`, ipMasked);
    return {
      user: { id: newUser.id, email: newUser.email, full_name: newUser.full_name },
      token,
    };
  }

  async login(dto: LoginDto, ipMasked?: string) {
    if (this.userRepo) {
      const user = await this.userRepo
        .createQueryBuilder('user')
        .addSelect('user.password_hash')
        .where('user.email = :email', { email: dto.email })
        .getOne();

      if (!user) throw new UnauthorizedException('Email hoặc mật khẩu không chính xác');
      const isMatch = await bcrypt.compare(dto.password, user.password_hash);
      if (!isMatch) throw new UnauthorizedException('Email hoặc mật khẩu không chính xác');

      const token = this.jwtService.sign({ sub: user.id, email: user.email });
      this.memoryStore.addAuditLog('LOGIN', `Đăng nhập phiên bảo mật bằng JWT (${user.email})`, ipMasked);
      return {
        user: { id: user.id, email: user.email, full_name: user.full_name },
        token,
      };
    }

    const memUser = this.memoryStore.users.find((u) => u.email === dto.email);
    if (!memUser || !memUser.password_hash) {
      throw new UnauthorizedException('Email hoặc mật khẩu không chính xác');
    }
    const isMatch = await bcrypt.compare(dto.password, memUser.password_hash);
    if (!isMatch) throw new UnauthorizedException('Email hoặc mật khẩu không chính xác');

    const token = this.jwtService.sign({ sub: memUser.id, email: memUser.email });
    this.memoryStore.addAuditLog('LOGIN', `Đăng nhập phiên bảo mật bằng JWT (${memUser.email})`, ipMasked);
    return {
      user: { id: memUser.id, email: memUser.email, full_name: memUser.full_name },
      token,
    };
  }
}
