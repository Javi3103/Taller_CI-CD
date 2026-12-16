import { describe, it, expect, beforeAll, beforeEach, afterAll } from '@jest/globals';
import { Test, type TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { TypeOrmModule, getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RolService } from './rol.service.js';
import { Rol } from './entities/rol.entity.js';

// Pruebas de integración: RolService + TypeORM + PostgreSQL real (base exclusiva de pruebas).
const ID_INEXISTENTE = '123e4567-e89b-12d3-a456-426614174000';

describe('RolService (integración con PostgreSQL)', () => {
  let module: TestingModule;
  let service: RolService;
  let repo: Repository<Rol>;

  beforeAll(async () => {
    const password = process.env.DB_TEST_PASSWORD;
    if (!password) {
      throw new Error('Falta la variable de entorno DB_TEST_PASSWORD');
    }

    module = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'postgres',
          host: '127.0.0.1',
          port: 5435,
          username: 'biblioteca_test',
          password,
          database: 'biblioteca_test_db',
          entities: [Rol],
          // Solo en la base de pruebas: recrea el esquema en cada ejecución.
          dropSchema: true,
          synchronize: true,
          retryAttempts: 1,
        }),
        TypeOrmModule.forFeature([Rol]),
      ],
      providers: [RolService],
    }).compile();

    service = module.get(RolService);
    repo = module.get(getRepositoryToken(Rol));
  }, 30000);

  beforeEach(async () => {
    await repo.clear();
  });

  afterAll(async () => {
    await module?.close();
  });

  it('IR01: crea un rol y lo guarda en mayúsculas', async () => {
    const creado = await service.create({ nombre: 'auditor', descripcion: 'Revisa registros' });

    const guardado = await repo.findOneBy({ id_rol: creado.id_rol });
    expect(guardado).toMatchObject({ nombre: 'AUDITOR', descripcion: 'Revisa registros', estado: true });
  });

  it('IR02: rechaza un nombre de rol duplicado', async () => {
    await service.create({ nombre: 'AUDITOR' });

    await expect(service.create({ nombre: 'auditor' })).rejects.toBeInstanceOf(ConflictException);
    expect(await repo.count()).toBe(1);
  });

  it('IR03: actualiza y da de baja lógica un rol', async () => {
    const creado = await service.create({ nombre: 'AUDITOR' });

    await service.update(creado.id_rol, { descripcion: 'Actualizado' });
    await service.remove(creado.id_rol);

    const guardado = await repo.findOneBy({ id_rol: creado.id_rol });
    expect(guardado).toMatchObject({ descripcion: 'Actualizado', estado: false });
  });

  it('IR04: findOne lanza NotFoundException para un id inexistente', async () => {
    await expect(service.findOne(ID_INEXISTENTE)).rejects.toBeInstanceOf(NotFoundException);
  });
});
