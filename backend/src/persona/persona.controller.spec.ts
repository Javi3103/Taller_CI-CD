import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { PersonaController } from './persona.controller.js';
import { PersonaService } from './persona.service.js';
import { RolesGuard } from '../auth/roles.guard.js';

const ID = '550e8400-e29b-41d4-a716-446655440000';
const dto = {
  nombres: 'Ana', apellidos: 'Ramos', identificacion: '0912345678', correo: 'ana@example.com',
};

describe('PersonaController', () => {
  let controller: PersonaController;
  const service = {
    create: jest.fn(), findAll: jest.fn(), findOne: jest.fn(), update: jest.fn(), remove: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    controller = new PersonaController(service as unknown as PersonaService);
  });

  it('PC01: exige rol ADMINISTRADOR y usa JWT + RolesGuard en todo el controlador', () => {
    expect(Reflect.getMetadata('roles', PersonaController)).toEqual(['ADMINISTRADOR']);
    const guards = Reflect.getMetadata('__guards__', PersonaController) as unknown[];
    expect(guards).toHaveLength(2);
    expect(guards).toContain(RolesGuard);
  });

  it('PC02: create delega en el servicio', async () => {
    service.create.mockResolvedValue({ id_persona: ID, ...dto } as never);
    await expect(controller.create(dto)).resolves.toMatchObject({ id_persona: ID });
    expect(service.create).toHaveBeenCalledWith(dto);
  });

  it('PC03: findAll delega en el servicio', async () => {
    service.findAll.mockResolvedValue([] as never);
    await expect(controller.findAll()).resolves.toEqual([]);
  });

  it('PC04: findOne pasa el id', async () => {
    await controller.findOne(ID);
    expect(service.findOne).toHaveBeenCalledWith(ID);
  });

  it('PC05: update pasa id y datos', async () => {
    await controller.update(ID, { telefono: '0988888888' });
    expect(service.update).toHaveBeenCalledWith(ID, { telefono: '0988888888' });
  });

  it('PC06: remove pasa el id', async () => {
    await controller.remove(ID);
    expect(service.remove).toHaveBeenCalledWith(ID);
  });
});
