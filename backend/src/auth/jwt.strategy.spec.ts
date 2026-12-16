import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, Repository } from 'typeorm';
import { JwtStrategy } from './jwt.strategy.js';
import { Usuario } from './entities/usuario.entity.js';

const ID = '550e8400-e29b-41d4-a716-446655440000';
const usuario = (datos: Partial<Usuario> = {}) =>
  ({ id_usuario: ID, username: 'lector1', estado: true, correo_verificado: true, ...datos }) as Usuario;

describe('JwtStrategy', () => {
  const repo = { findOneBy: jest.fn() };
  const db = { query: jest.fn() };
  let strategy: JwtStrategy;

  beforeEach(() => {
    jest.clearAllMocks();
    strategy = new JwtStrategy(
      { getOrThrow: () => 'secreto-solo-de-pruebas' } as unknown as ConfigService,
      repo as unknown as Repository<Usuario>,
      db as unknown as DataSource,
    );
  });

  it('J01: devuelve id, username y los roles actuales de la base', async () => {
    repo.findOneBy.mockResolvedValue(usuario() as never);
    db.query.mockResolvedValue([{ nombre: 'LECTOR' }, { nombre: 'ADMINISTRADOR' }] as never);

    await expect(strategy.validate({ sub: ID, username: 'lector1' })).resolves.toEqual({
      id_usuario: ID, username: 'lector1', roles: ['LECTOR', 'ADMINISTRADOR'],
    });
    expect(db.query).toHaveBeenCalledWith(expect.any(String), [ID]);
  });

  it('J02: rechaza (401) si el usuario del token ya no existe', async () => {
    repo.findOneBy.mockResolvedValue(null as never);
    await expect(strategy.validate({ sub: ID, username: 'x' })).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('J03: rechaza (401) si la cuenta está desactivada', async () => {
    repo.findOneBy.mockResolvedValue(usuario({ estado: false }) as never);
    await expect(strategy.validate({ sub: ID, username: 'x' })).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('J04: rechaza (401) si el correo no está verificado', async () => {
    repo.findOneBy.mockResolvedValue(usuario({ correo_verificado: false }) as never);
    await expect(strategy.validate({ sub: ID, username: 'x' })).rejects.toBeInstanceOf(UnauthorizedException);
    expect(db.query).not.toHaveBeenCalled();
  });
});
