import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { RolController } from './rol.controller.js';
import { RolService } from './rol.service.js';
import { RolesGuard } from '../auth/roles.guard.js';

const ID = '550e8400-e29b-41d4-a716-446655440000';

describe('RolController', () => {
  let controller: RolController;
  const service = {
    create: jest.fn(), findAll: jest.fn(), findOne: jest.fn(), update: jest.fn(), remove: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    controller = new RolController(service as unknown as RolService);
  });

  it('RC01: exige rol ADMINISTRADOR y usa JWT + RolesGuard en todo el controlador', () => {
    expect(Reflect.getMetadata('roles', RolController)).toEqual(['ADMINISTRADOR']);
    const guards = Reflect.getMetadata('__guards__', RolController) as unknown[];
    expect(guards).toHaveLength(2);
    expect(guards).toContain(RolesGuard);
  });

  it('RC02: create delega en el servicio', async () => {
    service.create.mockResolvedValue({ id_rol: ID } as never);
    await expect(controller.create({ nombre: 'AUDITOR' })).resolves.toEqual({ id_rol: ID });
    expect(service.create).toHaveBeenCalledWith({ nombre: 'AUDITOR' });
  });

  it('RC03: findAll delega en el servicio', async () => {
    service.findAll.mockResolvedValue([] as never);
    await expect(controller.findAll()).resolves.toEqual([]);
  });

  it('RC04: findOne pasa el id', async () => {
    service.findOne.mockResolvedValue({ id_rol: ID } as never);
    await controller.findOne(ID);
    expect(service.findOne).toHaveBeenCalledWith(ID);
  });

  it('RC05: update pasa id y datos', async () => {
    await controller.update(ID, { descripcion: 'x' });
    expect(service.update).toHaveBeenCalledWith(ID, { descripcion: 'x' });
  });

  it('RC06: remove pasa el id', async () => {
    await controller.remove(ID);
    expect(service.remove).toHaveBeenCalledWith(ID);
  });
});
