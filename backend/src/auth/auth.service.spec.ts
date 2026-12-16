import { describe, it, expect, beforeAll, beforeEach, jest } from '@jest/globals';
import { BadRequestException, ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { hash } from 'bcryptjs';
import { DataSource, Repository } from 'typeorm';
import { AuthService } from './auth.service.js';
import { CodigoService } from './codigo.service.js';
import { MailService } from './mail.service.js';
import { Usuario } from './entities/usuario.entity.js';

// AuthService con todas sus dependencias simuladas: sin PostgreSQL ni SMTP.
const ID = '550e8400-e29b-41d4-a716-446655440000';
const CLAVE = 'ClaveSegura2026!';
let HASH = '';

const registro = {
  nombres: 'Ana', apellidos: 'Prueba', identificacion: 'L04-0001',
  correo: 'ana@example.test', username: 'lector1', password: CLAVE,
};

describe('AuthService', () => {
  const usuarios = { findOneBy: jest.fn() };
  const jwt = { signAsync: jest.fn() };
  const codigo = { generar: jest.fn(), resumen: jest.fn(), coincide: jest.fn() };
  const mail = { enviarCodigo: jest.fn() };
  const queryBuilder = {
    where: jest.fn(), orderBy: jest.fn(), setLock: jest.fn(), getOne: jest.fn(),
  };
  const manager = {
    findOne: jest.fn(), query: jest.fn(), create: jest.fn(), save: jest.fn(), update: jest.fn(),
    getRepository: jest.fn(),
  };
  const db = {
    transaction: jest.fn(async (fn: (m: typeof manager) => unknown) => fn(manager)),
    query: jest.fn(),
  };
  let service: AuthService;

  const usuario = (datos: Partial<Usuario> = {}) =>
    ({ id_usuario: ID, id_persona: ID, username: 'lector1', password_hash: HASH,
      estado: true, correo_verificado: true, ...datos }) as Usuario;

  beforeAll(async () => {
    HASH = await hash(CLAVE, 4); // costo bajo: solo para que la prueba sea rápida
  });

  beforeEach(() => {
    jest.clearAllMocks();
    db.transaction.mockImplementation(async (fn: (m: typeof manager) => unknown) => fn(manager));
    queryBuilder.where.mockReturnValue(queryBuilder);
    queryBuilder.orderBy.mockReturnValue(queryBuilder);
    queryBuilder.setLock.mockReturnValue(queryBuilder);
    manager.getRepository.mockReturnValue({ createQueryBuilder: () => queryBuilder });
    manager.create.mockImplementation((_entidad: unknown, datos: unknown) => datos);
    manager.save.mockImplementation(async (_entidad: unknown, datos?: unknown) =>
      ({ id_persona: ID, id_usuario: ID, ...((datos ?? _entidad) as object) }));
    codigo.generar.mockReturnValue('123456');
    codigo.resumen.mockReturnValue('a'.repeat(64));
    service = new AuthService(
      db as unknown as DataSource,
      usuarios as unknown as Repository<Usuario>,
      jwt as unknown as JwtService,
      codigo as unknown as CodigoService,
      mail as unknown as MailService,
    );
  });

  describe('login', () => {
    it('A01: devuelve access_token, token_type Bearer y expires_in 30m', async () => {
      usuarios.findOneBy.mockResolvedValue(usuario() as never);
      jwt.signAsync.mockResolvedValue('token.firmado' as never);

      await expect(service.login({ username: 'lector1', password: CLAVE })).resolves.toEqual({
        access_token: 'token.firmado', token_type: 'Bearer', expires_in: '30m',
      });
      expect(jwt.signAsync).toHaveBeenCalledWith({ sub: ID, username: 'lector1' });
    });

    it('A02: contraseña incorrecta da 401 sin firmar token', async () => {
      usuarios.findOneBy.mockResolvedValue(usuario() as never);
      await expect(service.login({ username: 'lector1', password: 'Incorrecta2026' }))
        .rejects.toBeInstanceOf(UnauthorizedException);
      expect(jwt.signAsync).not.toHaveBeenCalled();
    });

    it('A03: usuario inexistente da 401 con el mismo mensaje', async () => {
      usuarios.findOneBy.mockResolvedValue(null as never);
      await expect(service.login({ username: 'nadie', password: CLAVE }))
        .rejects.toThrow('Credenciales inválidas');
    });

    it('A04: cuenta sin verificar da 401 "Correo no verificado"', async () => {
      usuarios.findOneBy.mockResolvedValue(usuario({ correo_verificado: false }) as never);
      await expect(service.login({ username: 'lector1', password: CLAVE }))
        .rejects.toThrow('Correo no verificado');
    });

    it('A05: cuenta desactivada da 401', async () => {
      usuarios.findOneBy.mockResolvedValue(usuario({ estado: false }) as never);
      await expect(service.login({ username: 'lector1', password: CLAVE }))
        .rejects.toBeInstanceOf(UnauthorizedException);
    });
  });

  describe('registrar', () => {
    it('A06: crea Persona, Usuario, UsuarioRol y verificación, y envía el código', async () => {
      manager.findOne.mockResolvedValue(null as never);
      manager.query.mockResolvedValue([{ id_rol: 'rol-lector' }] as never);
      mail.enviarCodigo.mockResolvedValue(undefined as never);

      const r = await service.registrar(registro);

      expect(r).toMatchObject({ id_usuario: ID, verificado: false, correo_enviado: true });
      expect(manager.save).toHaveBeenCalledTimes(4);
      expect(mail.enviarCodigo).toHaveBeenCalledWith('ana@example.test', '123456');
      // La contraseña nunca se guarda en texto plano.
      const datosUsuario = manager.create.mock.calls
        .map((c) => c[1] as { password_hash?: string })
        .find((d) => d.password_hash);
      expect(datosUsuario?.password_hash).not.toBe(CLAVE);
    });

    it('A07: identificación existente da 409', async () => {
      manager.findOne.mockResolvedValueOnce({ id_persona: ID } as never);
      await expect(service.registrar(registro)).rejects.toBeInstanceOf(ConflictException);
      expect(mail.enviarCodigo).not.toHaveBeenCalled();
    });

    it('A08: violación de unicidad de PostgreSQL (23505) se traduce a 409', async () => {
      db.transaction.mockRejectedValueOnce(Object.assign(new Error('duplicate'), { code: '23505' }) as never);
      await expect(service.registrar(registro)).rejects.toBeInstanceOf(ConflictException);
    });

    it('A09: si falta el rol LECTOR responde 400', async () => {
      manager.findOne.mockResolvedValue(null as never);
      manager.query.mockResolvedValue([] as never);
      await expect(service.registrar(registro)).rejects.toBeInstanceOf(BadRequestException);
    });

    it('A10: si el correo falla, la cuenta queda creada y se indica usar /auth/reenviar', async () => {
      manager.findOne.mockResolvedValue(null as never);
      manager.query.mockResolvedValue([{ id_rol: 'rol-lector' }] as never);
      mail.enviarCodigo.mockRejectedValue(new Error('SMTP caído') as never);

      await expect(service.registrar(registro)).resolves.toMatchObject({ correo_enviado: false });
    });
  });

  describe('verificar', () => {
    const pendiente = () => ({
      id_usuario: ID, codigo_hash: 'a'.repeat(64), intentos: 0, usado: false,
      vence_en: new Date(Date.now() + 60_000),
    });

    it('A11: código correcto marca el correo como verificado y el código como usado', async () => {
      const u = usuario({ correo_verificado: false });
      const v = pendiente();
      manager.findOne.mockResolvedValue(u as never);
      queryBuilder.getOne.mockResolvedValue(v as never);
      codigo.coincide.mockReturnValue(true);

      await expect(service.verificar({ username: 'lector1', codigo: '123456' }))
        .resolves.toHaveProperty('mensaje');
      expect(u.correo_verificado).toBe(true);
      expect(v.usado).toBe(true);
    });

    it('A12: código incorrecto suma un intento y responde 400', async () => {
      const v = pendiente();
      manager.findOne.mockResolvedValue(usuario({ correo_verificado: false }) as never);
      queryBuilder.getOne.mockResolvedValue(v as never);
      codigo.coincide.mockReturnValue(false);

      await expect(service.verificar({ username: 'lector1', codigo: '999999' }))
        .rejects.toBeInstanceOf(BadRequestException);
      expect(v.intentos).toBe(1);
    });

    it('A13: código caducado responde 400 sin compararlo', async () => {
      manager.findOne.mockResolvedValue(usuario({ correo_verificado: false }) as never);
      queryBuilder.getOne.mockResolvedValue({ ...pendiente(), vence_en: new Date(Date.now() - 1000) } as never);

      await expect(service.verificar({ username: 'lector1', codigo: '123456' }))
        .rejects.toBeInstanceOf(BadRequestException);
      expect(codigo.coincide).not.toHaveBeenCalled();
    });

    it('A14: tras cinco intentos fallidos el código queda bloqueado', async () => {
      manager.findOne.mockResolvedValue(usuario({ correo_verificado: false }) as never);
      queryBuilder.getOne.mockResolvedValue({ ...pendiente(), intentos: 5 } as never);

      await expect(service.verificar({ username: 'lector1', codigo: '123456' }))
        .rejects.toBeInstanceOf(BadRequestException);
    });

    it('A15: una cuenta ya verificada no puede reutilizar el código (400)', async () => {
      manager.findOne.mockResolvedValue(usuario({ correo_verificado: true }) as never);

      await expect(service.verificar({ username: 'lector1', codigo: '123456' }))
        .rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('reenviar y listarUsuarios', () => {
    it('A16: reenviar no revela si el usuario existe', async () => {
      usuarios.findOneBy.mockResolvedValue(null as never);
      await expect(service.reenviar('nadie')).resolves.toHaveProperty('mensaje');
      expect(mail.enviarCodigo).not.toHaveBeenCalled();
    });

    it('A17: reenviar invalida códigos previos y envía uno nuevo', async () => {
      usuarios.findOneBy.mockResolvedValue(usuario({ correo_verificado: false }) as never);
      manager.findOne.mockResolvedValue({ correo: 'ana@example.test' } as never);
      mail.enviarCodigo.mockResolvedValue(undefined as never);

      await service.reenviar('lector1');

      expect(manager.update).toHaveBeenCalledWith(expect.anything(),
        { id_usuario: ID, usado: false }, { usado: true });
      expect(mail.enviarCodigo).toHaveBeenCalledWith('ana@example.test', '123456');
    });

    it('A18: listarUsuarios no consulta password_hash', async () => {
      db.query.mockResolvedValue([] as never);
      await service.listarUsuarios();
      expect(String(db.query.mock.calls[0][0])).not.toContain('password_hash');
    });
  });
});
