import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateRolDto } from './dto/create-rol.dto.js';
import { UpdateRolDto } from './dto/update-rol.dto.js';
import { Rol } from './entities/rol.entity.js';

@Injectable()
export class RolService {
  constructor(
    @InjectRepository(Rol)
    private readonly rolRepository: Repository<Rol>,
  ) {}

  // Los nombres de rol se guardan en mayúsculas (LECTOR, ADMINISTRADOR) para que
  // coincidan con lo que compara RolesGuard.
  private normalizar(nombre: string): string {
    return nombre.trim().toUpperCase();
  }

  private async validarNombreLibre(nombre: string, idActual?: string): Promise<void> {
    const existente = await this.rolRepository.findOneBy({ nombre });
    if (existente && existente.id_rol !== idActual) {
      throw new ConflictException(`El rol ${nombre} ya existe`);
    }
  }

  async create(createRolDto: CreateRolDto): Promise<Rol> {
    const nombre = this.normalizar(createRolDto.nombre);
    await this.validarNombreLibre(nombre);
    const rol = this.rolRepository.create({ ...createRolDto, nombre });
    return this.rolRepository.save(rol);
  }

  async findAll(): Promise<Rol[]> {
    return this.rolRepository.find({ order: { nombre: 'ASC' } });
  }

  async findOne(id: string): Promise<Rol> {
    const rol = await this.rolRepository.findOneBy({ id_rol: id });
    if (!rol) {
      throw new NotFoundException(`Rol con id ${id} no encontrado`);
    }
    return rol;
  }

  async update(id: string, updateRolDto: UpdateRolDto): Promise<Rol> {
    const rol = await this.findOne(id);
    const cambios = { ...updateRolDto };
    if (cambios.nombre !== undefined) {
      cambios.nombre = this.normalizar(cambios.nombre);
      await this.validarNombreLibre(cambios.nombre, id);
    }
    Object.assign(rol, cambios);
    return this.rolRepository.save(rol);
  }

  // Baja lógica: el rol puede estar asignado en usuario_rol, por eso no se borra la fila.
  async remove(id: string): Promise<Rol> {
    const rol = await this.findOne(id);
    rol.estado = false;
    return this.rolRepository.save(rol);
  }
}
