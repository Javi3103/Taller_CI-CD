import { describe, it, expect } from '@jest/globals';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard.js';

// Construye un contexto HTTP mínimo con el usuario que dejaría JwtStrategy en req.user.
const contexto = (user?: { roles?: string[] }) =>
  ({
    getHandler: () => () => undefined,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  }) as unknown as ExecutionContext;

const guardCon = (roles: string[] | undefined) =>
  new RolesGuard({ getAllAndOverride: () => roles } as unknown as Reflector);

describe('RolesGuard', () => {
  it('G01: permite el paso si el endpoint no declara @Roles', () => {
    expect(guardCon(undefined).canActivate(contexto({ roles: [] }))).toBe(true);
  });

  it('G02: permite el paso si el usuario tiene el rol pedido', () => {
    expect(guardCon(['ADMINISTRADOR']).canActivate(contexto({ roles: ['LECTOR', 'ADMINISTRADOR'] }))).toBe(true);
  });

  it('G03: rechaza con 403 a un LECTOR en una ruta de ADMINISTRADOR', () => {
    expect(() => guardCon(['ADMINISTRADOR']).canActivate(contexto({ roles: ['LECTOR'] })))
      .toThrow(ForbiddenException);
  });

  it('G04: rechaza con 403 si no hay usuario o no tiene roles', () => {
    expect(() => guardCon(['ADMINISTRADOR']).canActivate(contexto(undefined))).toThrow(ForbiddenException);
    expect(() => guardCon(['ADMINISTRADOR']).canActivate(contexto({}))).toThrow(ForbiddenException);
  });
});
