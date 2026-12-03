import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { Test, type TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { PersonaService } from './persona.service.js';
import { Persona } from './entities/persona.entity.js';
import { CreatePersonaDto } from './dto/create-persona.dto.js';
import { UpdatePersonaDto } from './dto/update-persona.dto.js';

// Mock del repositorio TypeORM: sustituye a la BDD real (sin PostgreSQL).
type Mock = ReturnType<typeof jest.fn>;
type RepoMock = {
  create: Mock;
  save: Mock;
  find: Mock;
  findOneBy: Mock;
  remove: Mock;
};

const ID_EXISTENTE = '550e8400-e29b-41d4-a716-446655440000';
const ID_INEXISTENTE = '123e4567-e89b-12d3-a456-426614174000';

const crearDto = (): CreatePersonaDto => ({
  nombres: 'Ana',
  apellidos: 'Ramos',
  identificacion: '0912345678',
  correo: 'ana@example.com',
  telefono: '0999999999',
  estado: true,
});

// Se genera una persona nueva en cada llamada para que los casos no se contaminen
// (update modifica el objeto en sitio con Object.assign).
const crearPersona = (): Persona => ({
  id_persona: ID_EXISTENTE,
  nombres: 'Ana',
  apellidos: 'Ramos',
  identificacion: '0912345678',
  correo: 'ana@example.com',
  telefono: '0999999999',
  estado: true,
});

describe('PersonaService', () => {
  let service: PersonaService;
  let repo: RepoMock;

  beforeEach(async () => {
    repo = {
      create: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      findOneBy: jest.fn(),
      remove: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PersonaService,
        { provide: getRepositoryToken(Persona), useValue: repo },
      ],
    }).compile();

    service = module.get<PersonaService>(PersonaService);
  });

  describe('create', () => {
    it('C01: crea y guarda una persona', async () => {
      
      const dto = crearDto();
      const persona = crearPersona();
      repo.create.mockReturnValue(persona);
      repo.save.mockResolvedValue(persona);

      // ACT
      const resultado = await service.create(dto);

      // ASSERT
      expect(repo.create).toHaveBeenCalledWith(dto);
      expect(repo.save).toHaveBeenCalledWith(persona);
      expect(resultado).toEqual(persona);
    });

    it('C02: propaga el error cuando el guardado falla', async () => {
      // ARRANGE
      repo.create.mockReturnValue(crearPersona());
      repo.save.mockRejectedValue(new Error('violación de unicidad'));

      // ACT + ASSERT
      await expect(service.create(crearDto())).rejects.toThrow('violación de unicidad');
    });
  });

  describe('findAll', () => {
    it('C03: devuelve todas las personas registradas', async () => {
      // ARRANGE
      const personas = [crearPersona(), { ...crearPersona(), id_persona: ID_INEXISTENTE }];
      repo.find.mockResolvedValue(personas);

      // ACT
      const resultado = await service.findAll();

      // ASSERT
      expect(repo.find).toHaveBeenCalledTimes(1);
      expect(resultado).toEqual(personas);
    });

    it('C04: devuelve una lista vacía cuando no hay registros', async () => {
      // ARRANGE
      repo.find.mockResolvedValue([]);

      // ACT
      const resultado = await service.findAll();

      // ASSERT
      expect(resultado).toEqual([crearPersona()]); // FALLO TEMPORAL
    });
  });

  describe('findOne', () => {
    it('C05: devuelve la persona cuando el UUID existe', async () => {
      // ARRANGE
      const persona = crearPersona();
      repo.findOneBy.mockResolvedValue(persona);

      // ACT
      const resultado = await service.findOne(ID_EXISTENTE);

      // ASSERT
      expect(repo.findOneBy).toHaveBeenCalledWith({ id_persona: ID_EXISTENTE });
      expect(resultado).toEqual(persona);
    });

    it('C06: rechaza un ID que no existe', async () => {
      // ARRANGE
      repo.findOneBy.mockResolvedValue(null);

      // ACT + ASSERT
      await expect(service.findOne(ID_INEXISTENTE)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('C07: actualiza los campos indicados y guarda la persona', async () => {
      // ARRANGE
      const dto: UpdatePersonaDto = { correo: 'nuevo@example.com' };
      repo.findOneBy.mockResolvedValue(crearPersona());
      repo.save.mockImplementation(async (persona: Persona) => persona);

      // ACT
      const resultado = await service.update(ID_EXISTENTE, dto);

      // ASSERT
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ id_persona: ID_EXISTENTE, correo: 'nuevo@example.com' }),
      );
      expect(resultado.correo).toBe('nuevo@example.com');
      expect(resultado.nombres).toBe('Ana');
    });

    it('C08: rechaza la actualización de un ID que no existe sin guardar', async () => {
      // ARRANGE
      repo.findOneBy.mockResolvedValue(null);

      // ACT + ASSERT
      await expect(
        service.update(ID_INEXISTENTE, { correo: 'nuevo@example.com' }),
      ).rejects.toThrow(NotFoundException);
      expect(repo.save).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('C09: elimina la persona existente', async () => {
      // ARRANGE
      const persona = crearPersona();
      repo.findOneBy.mockResolvedValue(persona);
      repo.remove.mockResolvedValue(persona);

      // ACT
      await service.remove(ID_EXISTENTE);

      // ASSERT
      expect(repo.remove).toHaveBeenCalledWith(persona);
    });

    it('C10: rechaza la eliminación de un ID que no existe sin borrar nada', async () => {
      // ARRANGE
      repo.findOneBy.mockResolvedValue(null);

      // ACT + ASSERT
      await expect(service.remove(ID_INEXISTENTE)).rejects.toThrow(NotFoundException);
      expect(repo.remove).not.toHaveBeenCalled();
    });
  });
});
