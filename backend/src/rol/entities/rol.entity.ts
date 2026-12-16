import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

// Tabla rol definida en database/01_schema.sql (nombre único).
@Entity('rol')
export class Rol {
  @PrimaryGeneratedColumn('uuid')
  id_rol!: string;

  @Column({ type: 'varchar', length: 50, unique: true })
  nombre!: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  descripcion!: string | null;

  @Column({ type: 'boolean', default: true })
  estado!: boolean;
}
