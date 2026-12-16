import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

@Injectable()
export class CodigoService {
  constructor(private readonly config: ConfigService) {}

  // Código aleatorio de seis dígitos, con ceros a la izquierda (000000 a 999999).
  generar(): string {
    return randomInt(0, 1_000_000).toString().padStart(6, '0');
  }

  // Resumen HMAC-SHA-256 con un secreto (OTP_PEPPER): el código nunca se guarda en texto plano.
  resumen(codigo: string): string {
    return createHmac('sha256', this.config.getOrThrow<string>('OTP_PEPPER'))
      .update(codigo)
      .digest('hex');
  }

  // Compara en tiempo constante para no revelar información por la duración de la comparación.
  coincide(codigo: string, resumen: string): boolean {
    if (!/^\d{6}$/.test(codigo) || !/^[a-f0-9]{64}$/.test(resumen)) return false;
    const esperado = Buffer.from(resumen, 'hex');
    const recibido = Buffer.from(this.resumen(codigo), 'hex');
    return timingSafeEqual(esperado, recibido);
  }
}