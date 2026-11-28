import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import fastifyCookie from '@fastify/cookie';
import fastifyCors from '@fastify/cors';
import fastifyHelmet from '@fastify/helmet';
import { AppModule } from './app.module';
import { getApiEnv } from './common/env';

async function bootstrap(): Promise<void> {
  const env = getApiEnv();

  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({
      bodyLimit: 6 * 1024 * 1024, // 6 MB máximo (imágenes de comprobantes y notas de voz)
      logger: {
        level: env.NODE_ENV === 'production' ? 'info' : 'debug',
        redact: {
          paths: [
            'req.headers.authorization',
            'req.headers.cookie',
            '*.password',
            '*.token',
            '*.apiKey',
            '*.mfaCode',
          ],
          censor: '[REDACTED]',
        },
      },
    }),
  );

  await app.register(fastifyHelmet, {
    contentSecurityPolicy: env.NODE_ENV === 'production',
  });

  await app.register(fastifyCookie);

  await app.register(fastifyCors, {
    origin: env.WEB_URL,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  });

  app.setGlobalPrefix('api/v1');

  const port = Number(process.env.PORT) || env.API_PORT;
  await app.listen(port, '0.0.0.0');
}

bootstrap().catch((err) => {
  console.error('Error fatal iniciando @crm/api:', err);
  process.exit(1);
});
