import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { Test, type TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { RolService } from './rol.service.js';
import { Rol } from './entities/rol.entity.js';

// Mock del repositorio TypeORM: las pruebas unitarias no usan PostgreSQL.
type Mock = ReturnType<typeof jest.fn>;
type RepoMock = { create: Mock; save: Mock; find: Mock; findOneBy: Mock };

const ID_EXISTENTE = '550e8400-e29b-41d4-a716-446655440000';
const ID_OTRO = '6f1c2b3a-1111-4c2d-9e8f-123456789abc';
const ID_INEXISTENTE = '123e4567-e89b-12d3-a456-426614174000';

const crearRol = (datos: Partial<Rol> = {}): Rol => ({
  id_rol: ID_EXISTENTE,
  nombre: 'BIBLIOTECARIO',
  descripcion: 'Gestiona préstamos',
  estado: true,
  ...datos,
});

describe('RolService', () => {
  let service: RolService;
  let repo: RepoMock;

  beforeEach(async () => {
    repo = { create: jest.fn(), save: jest.fn(), find: jest.fn(), findOneBy: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [RolService, { provide: getRepositoryToken(Rol), useValue: repo }],
    }).compile();
    service = module.get(RolService);
  });

  it('R01: create guarda el rol con el nombre en mayúsculas', async () => {
    repo.findOneBy.mockResolvedValue(null as never);
    repo.create.mockImplementation((d) => d as never);
    repo.save.mockImplementation(async (d) => ({ ...(d as object), id_rol: ID_EXISTENTE }) as never);

    const creado = await service.create({ nombre: '  bibliotecario ', descripcion: 'Gestiona préstamos' });

    expect(repo.findOneBy).toHaveBeenCalledWith({ nombre: 'BIBLIOTECARIO' });
    expect(repo.create).toHaveBeenCalledWith({ nombre: 'BIBLIOTECARIO', descripcion: 'Gestiona préstamos' });
    expect(creado).toMatchObject({ id_rol: ID_EXISTENTE, nombre: 'BIBLIOTECARIO' });
  });

  it('R02: create rechaza un nombre que ya existe (409)', async () => {
    repo.findOneBy.mockResolvedValue(crearRol() as never);

    await expect(service.create({ nombre: 'bibliotecario' })).rejects.toBeInstanceOf(ConflictException);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('R03: findAll devuelve los roles ordenados por nombre', async () => {
    const roles = [crearRol({ nombre: 'ADMINISTRADOR' }), crearRol({ nombre: 'LECTOR' })];
    repo.find.mockResolvedValue(roles as never);

    await expect(service.findAll()).resolves.toEqual(roles);
    expect(repo.find).toHaveBeenCalledWith({ order: { nombre: 'ASC' } });
  });

  it('R04: findAll devuelve una lista vacía si no hay roles', async () => {
    repo.find.mockResolvedValue([] as never);

    await expect(service.findAll()).resolves.toEqual([]);
  });

  it('R05: findOne devuelve el rol existente', async () => {
    repo.findOneBy.mockResolvedValue(crearRol() as never);

    await expect(service.findOne(ID_EXISTENTE)).resolves.toEqual(crearRol());
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_rol: ID_EXISTENTE });
  });

  it('R06: findOne lanza NotFoundException si el rol no existe', async () => {
    repo.findOneBy.mockResolvedValue(null as never);

    await expect(service.findOne(ID_INEXISTENTE)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('R07: update cambia la descripción sin tocar el nombre', async () => {
    repo.findOneBy.mockResolvedValue(crearRol() as never);
    repo.save.mockImplementation(async (d) => d as never);

    const actualizado = await service.update(ID_EXISTENTE, { descripcion: 'Nueva descripción' });

    expect(actualizado).toMatchObject({ nombre: 'BIBLIOTECARIO', descripcion: 'Nueva descripción' });
    expect(repo.findOneBy).toHaveBeenCalledTimes(1);
  });

  it('R08: update normaliza el nombre nuevo', async () => {
    repo.findOneBy
      .mockResolvedValueOnce(crearRol() as never)
      .mockResolvedValueOnce(null as never);
    repo.save.mockImplementation(async (d) => d as never);

    const actualizado = await service.update(ID_EXISTENTE, { nombre: 'auditor' });

    expect(actualizado.nombre).toBe('AUDITOR');
  });

  it('R09: update rechaza el nombre de otro rol (409)', async () => {
    repo.findOneBy
      .mockResolvedValueOnce(crearRol() as never)
      .mockResolvedValueOnce(crearRol({ id_rol: ID_OTRO, nombre: 'LECTOR' }) as never);

    await expect(service.update(ID_EXISTENTE, { nombre: 'lector' })).rejects.toBeInstanceOf(ConflictException);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('R10: update lanza NotFoundException si el rol no existe', async () => {
    repo.findOneBy.mockResolvedValue(null as never);

    await expect(service.update(ID_INEXISTENTE, { descripcion: 'x' })).rejects.toBeInstanceOf(NotFoundException);
  });

  it('R11: remove hace baja lógica (estado=false) sin borrar la fila', async () => {
    repo.findOneBy.mockResolvedValue(crearRol() as never);
    repo.save.mockImplementation(async (d) => d as never);

    const eliminado = await service.remove(ID_EXISTENTE);

    expect(eliminado.estado).toBe(false);
    expect(repo.save).toHaveBeenCalledWith(expect.objectContaining({ id_rol: ID_EXISTENTE, estado: false }));
  });

  it('R12: remove lanza NotFoundException si el rol no existe', async () => {
    repo.findOneBy.mockResolvedValue(null as never);

    await expect(service.remove(ID_INEXISTENTE)).rejects.toBeInstanceOf(NotFoundException);
  });
});
