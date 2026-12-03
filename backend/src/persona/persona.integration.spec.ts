import { describe, it, expect, beforeAll, beforeEach, afterAll } from '@jest/globals';
import { Test, type TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { TypeOrmModule, getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PersonaService } from './persona.service.js';
import { Persona } from './entities/persona.entity.js';
import { CreatePersonaDto } from './dto/create-persona.dto.js';

// Pruebas de integración: PersonaService + TypeORM + PostgreSQL real (base exclusiva de pruebas).
const ID_INEXISTENTE = '123e4567-e89b-12d3-a456-426614174000';

const crearDto = (): CreatePersonaDto => ({
  nombres: 'Ana',
  apellidos: 'Ramos',
  identificacion: '0912345678',
  correo: 'ana@example.com',
  telefono: '0999999999',
  estado: true,
});

describe('PersonaService (integración con PostgreSQL)', () => {
  let module: TestingModule;
  let service: PersonaService;
  let repo: Repository<Persona>;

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
          entities: [Persona],
          // Solo en la base de pruebas: recrea el esquema en cada ejecución.
          dropSchema: true,
          synchronize: true,
          retryAttempts: 1,
        }),
        TypeOrmModule.forFeature([Persona]),
      ],
      providers: [PersonaService],
    }).compile();

    service = module.get(PersonaService);
    repo = module.get(getRepositoryToken(Persona));
  }, 30000);

  beforeEach(async () => {
    await repo.clear();
  });

  afterAll(async () => {
    await module?.close();
  });

  it('I01: crea una persona y la guarda en la base de datos', async () => {
    const creada = await service.create(crearDto());

    const guardada = await repo.findOneBy({ id_persona: creada.id_persona });
    expect(guardada).toMatchObject(crearDto());
  });

  it('I02: rechaza una identificación duplicada', async () => {
    await service.create(crearDto());

    await expect(service.create(crearDto())).rejects.toThrow();
    expect(await repo.count()).toBe(1);
  });

  it('I03: actualiza una persona existente', async () => {
    const creada = await service.create(crearDto());

    await service.update(creada.id_persona, { nombres: 'María' });

    const guardada = await service.findOne(creada.id_persona);
    expect(guardada.nombres).toBe('Pedro'); // FALLO TEMPORAL
  });

  it('I04: elimina una persona existente', async () => {
    const creada = await service.create(crearDto());

    await service.remove(creada.id_persona);

    expect(await service.findAll()).toEqual([]);
  });

  it('I05: lanza NotFoundException si el ID no existe', async () => {
    await expect(service.findOne(ID_INEXISTENTE)).rejects.toThrow(NotFoundException);
  });
});
