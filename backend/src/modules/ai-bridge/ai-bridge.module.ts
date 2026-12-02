import { Global, Module } from '@nestjs/common';
import { AiBridgeService } from './ai-bridge.service';

@Global()
@Module({
  providers: [AiBridgeService],
  exports: [AiBridgeService],
})
export class AiBridgeModule {}
