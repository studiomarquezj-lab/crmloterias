import { BadRequestException, Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { z } from 'zod';
import { RequirePermission } from '../rbac/rbac.decorators';
import { AiAgentService } from './ai-agent.service';

const UpdateAiConfigSchema = z.object({
  mode: z.enum(['AUTOPILOT', 'COPILOT', 'OFF']).optional(),
  agentName: z.string().trim().min(2).max(80).optional(),
  systemPrompt: z.string().trim().min(10).max(4000).optional(),
  modelProvider: z
    .enum(['GEMINI', 'OPENAI', 'DEEPSEEK', 'GROK', 'CUSTOM_OPENAI', 'LOCAL_SMART'])
    .optional(),
  modelName: z.string().trim().min(2).max(120).optional(),
  customBaseUrl: z.string().trim().max(300).optional(),
  apiKey: z.string().trim().max(300).optional(),
  autoCreateSolicitud: z.boolean().optional(),
});

const CreateRagDocSchema = z.object({
  title: z.string().trim().min(3).max(160),
  category: z.enum(['LOTTERIES', 'PAYMENTS', 'RULES', 'FAQ']),
  content: z.string().trim().min(10).max(8000),
});

@Controller('ai-agent')
export class AiAgentController {
  constructor(private readonly aiAgentService: AiAgentService) {}

  @RequirePermission('inbox:view_own')
  @Get('config')
  getConfig() {
    return this.aiAgentService.getConfig();
  }

  @RequirePermission('workflows:manage')
  @Put('config')
  saveConfig(@Body() rawBody: unknown) {
    const parsed = UpdateAiConfigSchema.safeParse(rawBody);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.aiAgentService.saveConfig(parsed.data);
  }

  @RequirePermission('inbox:view_own')
  @Get('knowledge')
  listKnowledge() {
    return this.aiAgentService.getRagDocuments();
  }

  @RequirePermission('workflows:manage')
  @Post('knowledge')
  addKnowledge(@Body() rawBody: unknown) {
    const parsed = CreateRagDocSchema.safeParse(rawBody);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.aiAgentService.addRagDocument(parsed.data);
  }

  @RequirePermission('workflows:manage')
  @Delete('knowledge/:id')
  deleteKnowledge(@Param('id') id: string) {
    return this.aiAgentService.deleteRagDocument(id);
  }

  @RequirePermission('inbox:view_own')
  @Post('parse-message')
  parseMessage(@Body() body: { text?: string }) {
    return {
      play: body?.text ? this.aiAgentService.parseMessage(body.text) : null,
    };
  }

  @RequirePermission('inbox:view_own')
  @Post('simulate')
  simulate(@Body() body: { message?: string; playerName?: string }) {
    if (!body?.message?.trim()) {
      throw new BadRequestException('Escribe un mensaje para simular');
    }
    return this.aiAgentService.generateReply(body.message.trim(), body.playerName ?? 'Carlos');
  }
}
