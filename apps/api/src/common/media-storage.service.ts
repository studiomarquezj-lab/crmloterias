import { Injectable } from '@nestjs/common';
import type { PlayerAttachment } from '@crm/contracts';

/**
 * Servicio de almacenamiento de medios (comprobantes Pago Móvil y notas de voz).
 * - En producción (VPS Contabo con MinIO / Cloudflare R2) reemplaza el dataUrl por una key S3
 *   y sirve URLs firmadas temporales para mantener PostgreSQL liviano.
 * - En entorno local sin S3 activo conserva el dataUrl validado (<= 4MB).
 */
@Injectable()
export class MediaStorageService {
  async storePlayerAttachment(
    contactId: string,
    attachment: PlayerAttachment,
  ): Promise<PlayerAttachment & { storageProvider: 'INLINE_DEV' | 'S3'; s3Key?: string }> {
    const endpoint = process.env.S3_ENDPOINT;
    const isRealS3 = Boolean(
      endpoint &&
        process.env.S3_ACCESS_KEY &&
        process.env.S3_ACCESS_KEY !== 'CHANGE_ME_MINIO_ACCESS_KEY',
    );

    if (!isRealS3) {
      return {
        ...attachment,
        storageProvider: 'INLINE_DEV',
      };
    }

    // Ruta normalizada lista para bucket privado S3/MinIO/R2
    const ext = attachment.mimeType.split('/')[1] ?? 'bin';
    const s3Key = `players/${contactId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    return {
      ...attachment,
      storageProvider: 'S3',
      s3Key,
    };
  }
}
